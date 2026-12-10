/**
 * Shared persistence and state hooks for resizable splitters and reorderable panes.
 *
 * Every pane size (in `rem` or a `0..1` fraction of its container) and every pane order
 * lives in `localStorage` under a `blunderbase.pane.` prefix (plus the legacy
 * `blunderbase.gameMovesWidth` key so existing readers keep their Game column width).
 *
 * A tiny module-level version counter lets a single "Reset pane layout" action in the
 * titlebar clear every custom size and order across the app and immediately wake every
 * mounted screen, without threading context through every route.
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

export const PANE_STORAGE_PREFIX = 'blunderbase.pane.'
export const LEGACY_MOVES_WIDTH_KEY = 'blunderbase.gameMovesWidth'

function storage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/** The rendered size of one `rem` — `index.css` scales the root, so it is not 16px. */
export function rootPx(): number {
  const size = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
  return Number.isFinite(size) && size > 0 ? size : 16
}

// --- global reset & customization tracking ----------------------------------

const layoutListeners = new Set<() => void>()

function emitLayoutChange(): void {
  for (const listener of layoutListeners) listener()
}

function subscribeLayout(listener: () => void): () => void {
  layoutListeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (
      event.key !== null &&
      event.key !== LEGACY_MOVES_WIDTH_KEY &&
      !event.key.startsWith(PANE_STORAGE_PREFIX)
    ) {
      return
    }
    for (const each of layoutListeners) each()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    layoutListeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

function hasAnyCustomKey(): boolean {
  const store = storage()
  if (!store) return false
  try {
    if (store.getItem(LEGACY_MOVES_WIDTH_KEY) !== null) return true
    for (let i = 0; i < store.length; i += 1) {
      const key = store.key(i)
      if (key && key.startsWith(PANE_STORAGE_PREFIX)) return true
    }
  } catch {
    return false
  }
  return false
}

/** Whether any pane size or pane order has been customized in this browser. */
export function useHasCustomPaneLayout(): boolean {
  return useSyncExternalStore(subscribeLayout, hasAnyCustomKey, () => false)
}

/** Notify subscribers that a legacy pane key (e.g. `gameMovesWidth`) was written or cleared. */
export function notifyPaneLayoutChange(): void {
  emitLayoutChange()
}

const resetListeners = new Set<() => void>()

/** Subscribe a component to global layout resets (when the user clicks "Reset pane layout"). */
export function useOnPaneLayoutReset(callback: () => void): void {
  const ref = useRef(callback)
  useEffect(() => {
    ref.current = callback
  })
  useEffect(() => {
    const handler = () => ref.current()
    resetListeners.add(handler)
    return () => {
      resetListeners.delete(handler)
    }
  }, [])
}

/** Clear every stored pane size and pane order and restore every screen to its defaults. */
export function resetAllPaneLayouts(): void {
  const store = storage()
  if (store) {
    try {
      const doomed: string[] = []
      if (store.getItem(LEGACY_MOVES_WIDTH_KEY) !== null) doomed.push(LEGACY_MOVES_WIDTH_KEY)
      for (let i = 0; i < store.length; i += 1) {
        const key = store.key(i)
        if (key && key.startsWith(PANE_STORAGE_PREFIX)) doomed.push(key)
      }
      for (const key of doomed) store.removeItem(key)
    } catch {
      // Storage unavailable — still reset in-memory state below.
    }
  }
  for (const listener of resetListeners) listener()
  emitLayoutChange()
}

// --- persisted pane sizes ---------------------------------------------------

function readNumber(key: string): number | null {
  const store = storage()
  if (!store) return null
  try {
    const raw = store.getItem(key)
    if (!raw) return null
    const parsed = Number(raw)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null
  } catch {
    return null
  }
}

function writeNumber(key: string, value: number | null): void {
  const store = storage()
  try {
    if (value === null) store?.removeItem(key)
    else store?.setItem(key, String(value))
  } catch {
    // Private window or quota: the size still holds for this session.
  }
  emitLayoutChange()
}

/**
 * Persisted size of a resizable pane in `rem`.
 *
 * Returns `null` when untouched so CSS defaults rule until the user drags a splitter.
 * Starting a drag measures the element's actual drawn size so the boundary never jumps on
 * the first pointer move; deltas are applied relative to that snapshot and clamped between
 * `min` and `max`.
 */
export function usePaneSize({
  storageKey,
  min,
  max,
  fallback,
  direction = 1,
}: {
  storageKey: string
  /** Minimum allowed size in `rem`. */
  min: number
  /** Maximum allowed size in `rem`, or a function returning it from the current viewport/container. */
  max: number | (() => number)
  /** Used only when dragging in an environment that cannot measure layout (jsdom). */
  fallback: number
  /**
   * `+1` when dragging right/down grows this pane (e.g. left or top pane);
   * `-1` when dragging right/down shrinks this pane (e.g. right or bottom pane).
   */
  direction?: 1 | -1
}) {
  const readClamped = (key: string): number | null => {
    const stored = readNumber(key)
    if (stored === null) return null
    const upper = typeof max === 'function' ? max() : max
    return Math.min(Math.max(stored, min), Math.max(min, upper))
  }

  const [entry, setEntry] = useState<{ key: string; value: number | null }>(() => ({
    key: storageKey,
    value: readClamped(storageKey),
  }))

  const size = entry.key === storageKey ? entry.value : readClamped(storageKey)
  const sizeRef = useRef<number | null>(size)
  const dragBase = useRef<number>(fallback)
  const maxRef = useRef(max)

  useEffect(() => {
    sizeRef.current = size
    maxRef.current = max
  })

  useOnPaneLayoutReset(() => {
    sizeRef.current = null
    setEntry({ key: storageKey, value: null })
  })

  const clamp = useCallback(
    (value: number) => {
      const upper = typeof maxRef.current === 'function' ? maxRef.current() : maxRef.current
      const ceiling = Math.max(min, upper)
      const clamped = Math.min(Math.max(value, min), ceiling)
      return Math.round(clamped * 1000) / 1000
    },
    [min],
  )

  const startDrag = useCallback(
    (measuredPx?: number) => {
      const px = measuredPx ?? 0
      const from = px > 0 ? px / rootPx() : (sizeRef.current ?? fallback)
      dragBase.current = clamp(from)
    },
    [clamp, fallback],
  )

  const onDrag = useCallback(
    (deltaPx: number) => {
      const next = clamp(dragBase.current + (direction * deltaPx) / rootPx())
      sizeRef.current = next
      setEntry({ key: storageKey, value: next })
    },
    [clamp, direction, storageKey],
  )

  const endDrag = useCallback(() => {
    writeNumber(storageKey, sizeRef.current)
  }, [storageKey])

  const reset = useCallback(() => {
    sizeRef.current = null
    setEntry({ key: storageKey, value: null })
    writeNumber(storageKey, null)
  }, [storageKey])

  return { size, startDrag, onDrag, endDrag, reset }
}

/**
 * Persisted share (`0..1`, e.g. `0.45` = 45%) of a split container.
 *
 * Fractions beat `rem` whenever a split divides a container proportionally (such as the
 * board over the panes in portrait mode, or Maia beside Stockfish), because the ratio stays
 * sensible if the window is resized later.
 */
export function usePaneRatio({
  storageKey,
  min = 0.15,
  max = 0.85,
  fallback = 0.5,
  direction = 1,
}: {
  storageKey: string
  min?: number
  max?: number
  fallback?: number
  direction?: 1 | -1
}) {
  const readClamped = (key: string): number | null => {
    const stored = readNumber(key)
    if (stored === null) return null
    return Math.min(Math.max(stored, min), max)
  }

  const [entry, setEntry] = useState<{ key: string; value: number | null }>(() => ({
    key: storageKey,
    value: readClamped(storageKey),
  }))

  const ratio = entry.key === storageKey ? entry.value : readClamped(storageKey)
  const ratioRef = useRef<number | null>(ratio)
  const dragBase = useRef<number>(fallback)
  const containerSize = useRef<number>(0)

  useEffect(() => {
    ratioRef.current = ratio
  })

  useOnPaneLayoutReset(() => {
    ratioRef.current = null
    setEntry({ key: storageKey, value: null })
  })

  const clamp = useCallback(
    (value: number) => Math.round(Math.min(Math.max(value, min), max) * 1000) / 1000,
    [min, max],
  )

  const startDrag = useCallback(
    (measuredPanePx: number, measuredContainerPx: number) => {
      containerSize.current = measuredContainerPx
      const from =
        measuredPanePx > 0 && measuredContainerPx > 0
          ? measuredPanePx / measuredContainerPx
          : (ratioRef.current ?? fallback)
      dragBase.current = clamp(from)
    },
    [clamp, fallback],
  )

  const onDrag = useCallback(
    (deltaPx: number) => {
      const span = containerSize.current > 0 ? containerSize.current : 1000
      const next = clamp(dragBase.current + (direction * deltaPx) / span)
      ratioRef.current = next
      setEntry({ key: storageKey, value: next })
    },
    [clamp, direction, storageKey],
  )

  const endDrag = useCallback(() => {
    writeNumber(storageKey, ratioRef.current)
  }, [storageKey])

  const reset = useCallback(() => {
    ratioRef.current = null
    setEntry({ key: storageKey, value: null })
    writeNumber(storageKey, null)
  }, [storageKey])

  return { ratio, startDrag, onDrag, endDrag, reset }
}

// --- persisted pane order ---------------------------------------------------

function readOrder<T extends string>(key: string, defaults: readonly T[]): T[] {
  const store = storage()
  if (!store) return [...defaults]
  try {
    const raw = store.getItem(key)
    if (!raw) return [...defaults]
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return [...defaults]
    const allowed = new Set<string>(defaults)
    const seen = new Set<string>()
    const clean: T[] = []
    for (const item of parsed) {
      if (typeof item === 'string' && allowed.has(item) && !seen.has(item)) {
        seen.add(item)
        clean.push(item as T)
      }
    }
    for (const item of defaults) {
      if (!seen.has(item)) clean.push(item)
    }
    return clean
  } catch {
    return [...defaults]
  }
}

function sameOrder<T extends string>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index])
}

/**
 * Persisted order of a set of rearrangeable panes.
 *
 * `swap(a, b)` exchanges two pane IDs (the cleanest gesture for two-pane workspaces and
 * grids where panes keep their slots), while `move(from, to)` reorders a list. Returning to
 * the default order clears the storage key so the reset button hides itself again.
 */
export function usePaneOrder<T extends string>(storageKey: string, defaults: readonly T[]) {
  const defaultsRef = useRef(defaults)
  useEffect(() => {
    defaultsRef.current = defaults
  })

  const [entry, setEntry] = useState<{ key: string; order: T[] }>(() => ({
    key: storageKey,
    order: readOrder(storageKey, defaults),
  }))

  const order = entry.key === storageKey ? entry.order : readOrder(storageKey, defaults)
  const orderRef = useRef<T[]>(order)
  useEffect(() => {
    orderRef.current = order
  })

  useOnPaneLayoutReset(() => {
    setEntry({ key: storageKey, order: [...defaultsRef.current] })
  })

  const persist = useCallback(
    (next: T[]) => {
      setEntry({ key: storageKey, order: next })
      const store = storage()
      try {
        if (sameOrder(next, defaultsRef.current)) store?.removeItem(storageKey)
        else store?.setItem(storageKey, JSON.stringify(next))
      } catch {
        // Private window or quota: the arrangement still holds for this session.
      }
      emitLayoutChange()
    },
    [storageKey],
  )

  const swap = useCallback(
    (first: T, second: T) => {
      if (first === second) return
      const current = orderRef.current
      const i = current.indexOf(first)
      const j = current.indexOf(second)
      if (i === -1 || j === -1) return
      const next = [...current]
      ;[next[i], next[j]] = [next[j]!, next[i]!]
      persist(next)
    },
    [persist],
  )

  const move = useCallback(
    (fromId: T, toId: T) => {
      if (fromId === toId) return
      const current = orderRef.current
      const from = current.indexOf(fromId)
      const to = current.indexOf(toId)
      if (from === -1 || to === -1) return
      const next = [...current]
      const [item] = next.splice(from, 1)
      next.splice(to, 0, item!)
      persist(next)
    },
    [persist],
  )

  const reset = useCallback(() => {
    persist([...defaultsRef.current])
  }, [persist])

  const isCustom = !sameOrder(order, defaults)

  return { order, swap, move, reset, isCustom }
}

// --- persisted multi-column pane layout -------------------------------------

export type DropZone = 'top' | 'center' | 'bottom'

function sameColumns<T extends string>(
  a: readonly (readonly T[])[],
  b: readonly (readonly T[])[],
): boolean {
  return (
    a.length === b.length &&
    a.every((col, i) => col.length === b[i]!.length && col.every((item, j) => item === b[i]![j]))
  )
}

function readColumns<T extends string>(
  key: string,
  defaults: readonly (readonly T[])[],
): T[][] {
  const fallback = defaults.map((col) => [...col])
  const store = storage()
  if (!store) return fallback
  try {
    const raw = store.getItem(key)
    if (!raw) return fallback
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length !== defaults.length) return fallback
    const allowed = new Set<string>(defaults.flat())
    const seen = new Set<string>()
    const result: T[][] = parsed.map((col) => {
      if (!Array.isArray(col)) return []
      const clean: T[] = []
      for (const item of col) {
        if (typeof item === 'string' && allowed.has(item) && !seen.has(item)) {
          seen.add(item)
          clean.push(item as T)
        }
      }
      return clean
    })
    // Append any newly added default items back to their default column.
    defaults.forEach((col, colIndex) => {
      for (const item of col) {
        if (!seen.has(item)) result[colIndex]!.push(item)
      }
    })
    // Never load a layout with an empty column.
    if (result.some((col) => col.length === 0)) return fallback
    return result
  } catch {
    return fallback
  }
}

/**
 * Pure update for dropping `fromId` onto `toId` at `zone` (`top`, `center`, or `bottom`)
 * across a fixed number of columns.
 *
 * - `center` swaps the two items in place (within a column or across columns).
 * - `top` / `bottom` moves `fromId` directly above or below `toId` in `toId`'s column.
 *   If moving `fromId` out of its source column would leave that column empty, `toId`
 *   moves into the source column instead so every column stays populated.
 */
export function applyColumnDrop<T extends string>(
  columns: readonly (readonly T[])[],
  fromId: T,
  toId: T,
  zone: DropZone,
): T[][] {
  if (fromId === toId) return columns.map((col) => [...col])

  let fromCol = -1
  let fromIdx = -1
  let toCol = -1
  let toIdx = -1
  for (let c = 0; c < columns.length; c += 1) {
    const col = columns[c]!
    const fi = col.indexOf(fromId)
    if (fi !== -1) {
      fromCol = c
      fromIdx = fi
    }
    const ti = col.indexOf(toId)
    if (ti !== -1) {
      toCol = c
      toIdx = ti
    }
  }
  if (fromCol === -1 || toCol === -1) return columns.map((col) => [...col])

  const next = columns.map((col) => [...col])

  if (zone === 'center') {
    next[fromCol]![fromIdx] = toId
    next[toCol]![toIdx] = fromId
    return next
  }

  if (fromCol === toCol) {
    const col = next[fromCol]!
    col.splice(fromIdx, 1)
    const targetIdx = col.indexOf(toId)
    col.splice(zone === 'top' ? targetIdx : targetIdx + 1, 0, fromId)
    return next
  }

  // Moving across columns: if the source column has only this one pane, swap `toId` into
  // the source column so no column becomes empty.
  if (next[fromCol]!.length <= 1) {
    next[fromCol]![fromIdx] = toId
    next[toCol]![toIdx] = fromId
    return next
  }

  next[fromCol]!.splice(fromIdx, 1)
  next[toCol]!.splice(zone === 'top' ? toIdx : toIdx + 1, 0, fromId)
  return next
}

/**
 * Persisted assignment and vertical order of panes across N columns (e.g. left and right
 * columns on the Game screen, or three columns in Correspondence).
 */
export function usePaneColumns<T extends string>(
  storageKey: string,
  defaults: readonly (readonly T[])[],
) {
  const defaultsRef = useRef(defaults)
  useEffect(() => {
    defaultsRef.current = defaults
  })

  const [entry, setEntry] = useState<{ key: string; columns: T[][] }>(() => ({
    key: storageKey,
    columns: readColumns(storageKey, defaults),
  }))

  const columns = entry.key === storageKey ? entry.columns : readColumns(storageKey, defaults)
  const columnsRef = useRef<T[][]>(columns)
  useEffect(() => {
    columnsRef.current = columns
  })

  useOnPaneLayoutReset(() => {
    setEntry({ key: storageKey, columns: defaultsRef.current.map((col) => [...col]) })
  })

  const persist = useCallback(
    (next: T[][]) => {
      setEntry({ key: storageKey, columns: next })
      const store = storage()
      try {
        if (sameColumns(next, defaultsRef.current)) store?.removeItem(storageKey)
        else store?.setItem(storageKey, JSON.stringify(next))
      } catch {
        // Private window or quota: the arrangement still holds for this session.
      }
      emitLayoutChange()
    },
    [storageKey],
  )

  const drop = useCallback(
    (fromId: T, toId: T, zone: DropZone) => {
      const next = applyColumnDrop(columnsRef.current, fromId, toId, zone)
      if (!sameColumns(next, columnsRef.current)) persist(next)
    },
    [persist],
  )

  const reset = useCallback(() => {
    persist(defaultsRef.current.map((col) => [...col]))
  }, [persist])

  const isCustom = !sameColumns(columns, defaults)

  return { columns, drop, reset, isCustom }
}

// --- persisted collapsed panes ----------------------------------------------

function readCollapsed(key: string): string[] {
  const store = storage()
  if (!store) return []
  try {
    const raw = store.getItem(key)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const seen = new Set<string>()
    const clean: string[] = []
    for (const item of parsed) {
      if (typeof item === 'string' && !seen.has(item)) {
        seen.add(item)
        clean.push(item)
      }
    }
    return clean
  } catch {
    return []
  }
}

/**
 * Persisted set of collapsed pane IDs for a workspace screen.
 *
 * Stored under the `blunderbase.pane.` prefix so the titlebar's Reset pane layout button
 * lights up whenever a pane is collapsed and restores every collapsed pane in one click.
 * Expanding the last collapsed pane removes the key so the reset button hides again.
 */
export function useCollapsedPanes(storageKey: string) {
  const [entry, setEntry] = useState<{ key: string; ids: string[] }>(() => ({
    key: storageKey,
    ids: readCollapsed(storageKey),
  }))

  const ids = entry.key === storageKey ? entry.ids : readCollapsed(storageKey)
  const idsRef = useRef<string[]>(ids)
  useEffect(() => {
    idsRef.current = ids
  })

  useOnPaneLayoutReset(() => {
    setEntry({ key: storageKey, ids: [] })
  })

  const persist = useCallback(
    (next: string[]) => {
      setEntry({ key: storageKey, ids: next })
      const store = storage()
      try {
        if (next.length === 0) store?.removeItem(storageKey)
        else store?.setItem(storageKey, JSON.stringify(next))
      } catch {
        // Private window or quota: the collapsed state still holds for this session.
      }
      emitLayoutChange()
    },
    [storageKey],
  )

  const toggle = useCallback(
    (id: string) => {
      const current = idsRef.current
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
      persist(next)
    },
    [persist],
  )

  const setCollapsed = useCallback(
    (id: string, collapsed: boolean) => {
      const current = idsRef.current
      const has = current.includes(id)
      if (collapsed === has) return
      const next = collapsed ? [...current, id] : current.filter((item) => item !== id)
      persist(next)
    },
    [persist],
  )

  const isCollapsed = useCallback((id: string) => ids.includes(id), [ids])

  const reset = useCallback(() => {
    persist([])
  }, [persist])

  return { collapsed: ids, isCollapsed, toggle, setCollapsed, reset }
}
