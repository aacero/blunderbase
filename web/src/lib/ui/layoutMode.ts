/**
 * Whether multi-pane workspaces lay out wide (landscape, side by side) or narrow (portrait,
 * stacked vertically), in this browser.
 *
 * The app's CSS breakpoints (`md`, `xl`) look only at viewport width — so a tall portrait
 * monitor (1080×1920) or a half-screen vertical window still crosses `md` and gets the
 * landscape side-by-side split, squeezing every pane horizontally while leaving half the
 * screen's height unused.
 *
 * `Auto` (the default) follows the window's aspect ratio (`innerWidth < innerHeight` →
 * narrow portrait; otherwise wide landscape) and updates live on window resize. Readers
 * can also lock either `Wide` or `Narrow` explicitly.
 *
 * Stored per browser like the theme and `engineVisibility`, and read through
 * `useSyncExternalStore` so every screen and every open tab stay in step.
 */
import { useSyncExternalStore } from 'react'

export const LAYOUT_MODE_KEY = 'blunderbase.layoutMode'

/** Resolved orientation consumed by multi-pane workspaces. */
export type LayoutMode = 'wide' | 'narrow'
/** User preference stored in the browser (`auto` follows the window aspect ratio). */
export type LayoutPreference = 'auto' | LayoutMode

const DEFAULT_PREFERENCE: LayoutPreference = 'auto'

function storage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    // Storage disabled: the layout preference still holds for this session.
    return null
  }
}

function readPreference(): LayoutPreference {
  try {
    const raw = storage()?.getItem(LAYOUT_MODE_KEY)
    if (raw === 'wide' || raw === 'narrow' || raw === 'auto') return raw
    return DEFAULT_PREFERENCE
  } catch {
    return DEFAULT_PREFERENCE
  }
}

function viewportOrientation(): LayoutMode {
  if (typeof window === 'undefined') return 'wide'
  const w = window.innerWidth
  const h = window.innerHeight
  return w > 0 && h > 0 && w < h ? 'narrow' : 'wide'
}

export function resolveLayoutMode(preference: LayoutPreference): LayoutMode {
  return preference === 'auto' ? viewportOrientation() : preference
}

let prefCache: LayoutPreference | null = null
let effectiveCache: LayoutMode | null = null
const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of listeners) listener()
}

function preferenceSnapshot(): LayoutPreference {
  if (prefCache === null) prefCache = readPreference()
  return prefCache
}

function effectiveSnapshot(): LayoutMode {
  const next = resolveLayoutMode(preferenceSnapshot())
  if (effectiveCache !== next) effectiveCache = next
  return effectiveCache
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== LAYOUT_MODE_KEY) return
    prefCache = readPreference()
    effectiveCache = resolveLayoutMode(prefCache)
    emit()
  }
  const onResize = () => {
    if (preferenceSnapshot() !== 'auto') return
    const next = viewportOrientation()
    if (next === effectiveCache) return
    effectiveCache = next
    emit()
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener('resize', onResize)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
    window.removeEventListener('resize', onResize)
  }
}

export function setLayoutMode(mode: LayoutPreference): void {
  prefCache = mode
  effectiveCache = resolveLayoutMode(mode)
  try {
    storage()?.setItem(LAYOUT_MODE_KEY, mode)
  } catch {
    // Quota or a private window: the mode still holds for this session.
  }
  emit()
}

/** Flip to the opposite of the current effective orientation, returning the new mode for the toast. */
export function toggleLayoutMode(): LayoutMode {
  const next: LayoutMode = effectiveSnapshot() === 'wide' ? 'narrow' : 'wide'
  setLayoutMode(next)
  return next
}

/** Test seam: forget the cached value so the next read hits storage and viewport size again. */
export function resetLayoutMode(): void {
  prefCache = null
  effectiveCache = null
  emit()
}

/** The chosen workspace layout preference (`auto`, `wide`, or `narrow`). */
export function useLayoutPreference(): LayoutPreference {
  return useSyncExternalStore(subscribe, preferenceSnapshot, () => DEFAULT_PREFERENCE)
}

/** The resolved workspace orientation (`wide` landscape or `narrow` portrait). */
export function useLayoutMode(): LayoutMode {
  return useSyncExternalStore(subscribe, effectiveSnapshot, () => 'wide')
}
