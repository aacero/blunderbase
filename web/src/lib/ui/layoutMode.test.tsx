import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  LAYOUT_MODE_KEY,
  resetLayoutMode,
  setLayoutMode,
  toggleLayoutMode,
  useLayoutMode,
  useLayoutPreference,
} from './layoutMode'

function memoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    key: (index: number) => [...map.keys()][index] ?? null,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, String(value)),
    removeItem: (key: string) => void map.delete(key),
    clear: () => map.clear(),
  }
}

describe('layoutMode', () => {
  let storage: Storage

  beforeEach(() => {
    storage = memoryStorage()
    vi.stubGlobal('localStorage', storage)
    resetLayoutMode()
  })

  afterEach(() => {
    resetLayoutMode()
    vi.unstubAllGlobals()
  })

  it('defaults to auto (wide on landscape viewports) and persists explicit changes', () => {
    const { result } = renderHook(() => ({
      pref: useLayoutPreference(),
      mode: useLayoutMode(),
    }))
    expect(result.current.pref).toBe('auto')
    expect(result.current.mode).toBe('wide')

    act(() => setLayoutMode('narrow'))
    expect(result.current.pref).toBe('narrow')
    expect(result.current.mode).toBe('narrow')
    expect(storage.getItem(LAYOUT_MODE_KEY)).toBe('narrow')

    act(() => {
      expect(toggleLayoutMode()).toBe('wide')
    })
    expect(result.current.pref).toBe('wide')
    expect(result.current.mode).toBe('wide')
    expect(storage.getItem(LAYOUT_MODE_KEY)).toBe('wide')

    act(() => setLayoutMode('auto'))
    expect(result.current.pref).toBe('auto')
    expect(storage.getItem(LAYOUT_MODE_KEY)).toBe('auto')
  })

  it('follows window aspect ratio in auto mode on resize', () => {
    const origW = window.innerWidth
    const origH = window.innerHeight
    try {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1200 })
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 })
      resetLayoutMode()
      const { result } = renderHook(() => useLayoutMode())
      expect(result.current).toBe('wide')

      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 800 })
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 1200 })
      act(() => {
        window.dispatchEvent(new Event('resize'))
      })
      expect(result.current).toBe('narrow')

      // Locking wide ignores portrait dimensions.
      act(() => setLayoutMode('wide'))
      expect(result.current).toBe('wide')
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origW })
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: origH })
    }
  })

  it('reads a stored narrow preference and falls back to auto for unknown values', () => {
    storage.setItem(LAYOUT_MODE_KEY, 'narrow')
    resetLayoutMode()
    const { result } = renderHook(() => useLayoutMode())
    expect(result.current).toBe('narrow')

    storage.setItem(LAYOUT_MODE_KEY, 'sideways')
    resetLayoutMode()
    const second = renderHook(() => ({ pref: useLayoutPreference(), mode: useLayoutMode() }))
    expect(second.result.current.pref).toBe('auto')
    expect(second.result.current.mode).toBe('wide')
  })

  it('follows cross-tab storage events', () => {
    const { result } = renderHook(() => useLayoutMode())
    expect(result.current).toBe('wide')

    storage.setItem(LAYOUT_MODE_KEY, 'narrow')
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: LAYOUT_MODE_KEY, newValue: 'narrow' }))
    })
    expect(result.current).toBe('narrow')
  })
})
