/**
 * Whether multi-pane workspaces lay out wide (landscape, side by side) or narrow (portrait,
 * stacked vertically), in this browser.
 *
 * The app's CSS breakpoints (`md`, `xl`) look only at viewport width — so a tall portrait
 * monitor (1080×1920) or a half-screen vertical window still crosses `md` and gets the
 * landscape side-by-side split, squeezing every pane horizontally while leaving half the
 * screen's height unused. This switch lets the reader choose the orientation that matches
 * their window rather than the breakpoint guessing wrong.
 *
 * Stored per browser like the theme and `engineVisibility`, and read through
 * `useSyncExternalStore` so every screen and every open tab stay in step.
 */
import { useSyncExternalStore } from 'react'

export const LAYOUT_MODE_KEY = 'blunderbase.layoutMode'

export type LayoutMode = 'wide' | 'narrow'

const DEFAULT_MODE: LayoutMode = 'wide'

function storage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    // Storage disabled: the layout mode still holds for this session.
    return null
  }
}

function readMode(): LayoutMode {
  try {
    return storage()?.getItem(LAYOUT_MODE_KEY) === 'narrow' ? 'narrow' : DEFAULT_MODE
  } catch {
    return DEFAULT_MODE
  }
}

let cache: LayoutMode | null = null
const listeners = new Set<() => void>()

function snapshot(): LayoutMode {
  if (cache === null) cache = readMode()
  return cache
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== LAYOUT_MODE_KEY) return
    cache = readMode()
    for (const each of listeners) each()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export function setLayoutMode(mode: LayoutMode): void {
  cache = mode
  try {
    storage()?.setItem(LAYOUT_MODE_KEY, mode)
  } catch {
    // Quota or a private window: the mode still holds for this session.
  }
  for (const listener of listeners) listener()
}

/** Flip between wide and narrow, returning the new mode for the shortcut's toast. */
export function toggleLayoutMode(): LayoutMode {
  const next: LayoutMode = snapshot() === 'wide' ? 'narrow' : 'wide'
  setLayoutMode(next)
  return next
}

/** Test seam: forget the cached value so the next read hits storage again. */
export function resetLayoutMode(): void {
  cache = null
  for (const listener of listeners) listener()
}

/** The chosen workspace orientation (`wide` landscape or `narrow` portrait). */
export function useLayoutMode(): LayoutMode {
  return useSyncExternalStore(subscribe, snapshot, () => DEFAULT_MODE)
}
