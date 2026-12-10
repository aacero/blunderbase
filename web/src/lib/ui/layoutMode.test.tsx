import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  LAYOUT_MODE_KEY,
  resetLayoutMode,
  setLayoutMode,
  toggleLayoutMode,
  useLayoutMode,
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

  it('defaults to wide (landscape) and persists changes to storage', () => {
    const { result } = renderHook(() => useLayoutMode())
    expect(result.current).toBe('wide')

    act(() => setLayoutMode('narrow'))
    expect(result.current).toBe('narrow')
    expect(storage.getItem(LAYOUT_MODE_KEY)).toBe('narrow')

    act(() => {
      expect(toggleLayoutMode()).toBe('wide')
    })
    expect(result.current).toBe('wide')
    expect(storage.getItem(LAYOUT_MODE_KEY)).toBe('wide')
  })

  it('reads a stored narrow preference and falls back to wide for unknown values', () => {
    storage.setItem(LAYOUT_MODE_KEY, 'narrow')
    resetLayoutMode()
    const { result } = renderHook(() => useLayoutMode())
    expect(result.current).toBe('narrow')

    storage.setItem(LAYOUT_MODE_KEY, 'sideways')
    resetLayoutMode()
    const second = renderHook(() => useLayoutMode())
    expect(second.result.current).toBe('wide')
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
