import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  applyColumnDrop,
  PANE_STORAGE_PREFIX,
  resetAllPaneLayouts,
  useHasCustomPaneLayout,
  usePaneColumns,
  usePaneOrder,
  usePaneRatio,
  usePaneSize,
} from './paneLayout'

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

describe('paneLayout hooks', () => {
  let storage: Storage

  beforeEach(() => {
    storage = memoryStorage()
    vi.stubGlobal('localStorage', storage)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('persists and clamps usePaneSize, and clears on resetAllPaneLayouts', () => {
    const key = `${PANE_STORAGE_PREFIX}test.width`
    const { result } = renderHook(() => ({
      size: usePaneSize({ storageKey: key, min: 10, max: 30, fallback: 20 }),
      custom: useHasCustomPaneLayout(),
    }))

    expect(result.current.size.size).toBeNull()
    expect(result.current.custom).toBe(false)

    act(() => {
      result.current.size.startDrag(320) // 20rem at 16px root
      result.current.size.onDrag(64) // +4rem -> 24rem
      result.current.size.endDrag()
    })
    expect(result.current.size.size).toBe(24)
    expect(storage.getItem(key)).toBe('24')
    expect(result.current.custom).toBe(true)

    act(() => {
      result.current.size.startDrag(384)
      result.current.size.onDrag(500) // clamped to max 30
      result.current.size.endDrag()
    })
    expect(result.current.size.size).toBe(30)

    act(() => resetAllPaneLayouts())
    expect(result.current.size.size).toBeNull()
    expect(storage.getItem(key)).toBeNull()
    expect(result.current.custom).toBe(false)
  })

  it('persists and clamps usePaneRatio', () => {
    const key = `${PANE_STORAGE_PREFIX}test.ratio`
    const { result } = renderHook(() =>
      usePaneRatio({ storageKey: key, min: 0.2, max: 0.8, fallback: 0.5 }),
    )

    expect(result.current.ratio).toBeNull()

    act(() => {
      result.current.startDrag(500, 1000)
      result.current.onDrag(100) // +0.1 -> 0.6
      result.current.endDrag()
    })
    expect(result.current.ratio).toBe(0.6)
    expect(storage.getItem(key)).toBe('0.6')

    act(() => result.current.reset())
    expect(result.current.ratio).toBeNull()
    expect(storage.getItem(key)).toBeNull()
  })

  it('swaps, moves, and forgets storage when returning to default order in usePaneOrder', () => {
    const key = `${PANE_STORAGE_PREFIX}test.order`
    const defaults = ['a', 'b', 'c'] as const
    const { result } = renderHook(() => usePaneOrder(key, defaults))

    expect(result.current.order).toEqual(['a', 'b', 'c'])
    expect(result.current.isCustom).toBe(false)

    act(() => result.current.swap('a', 'c'))
    expect(result.current.order).toEqual(['c', 'b', 'a'])
    expect(result.current.isCustom).toBe(true)
    expect(storage.getItem(key)).toBe(JSON.stringify(['c', 'b', 'a']))

    act(() => result.current.move('a', 'c'))
    expect(result.current.order).toEqual(['a', 'c', 'b'])

    act(() => result.current.swap('b', 'c'))
    expect(result.current.order).toEqual(['a', 'b', 'c'])
    expect(result.current.isCustom).toBe(false)
    expect(storage.getItem(key)).toBeNull()
  })

  it('docks panes above/below across columns and swaps on center without emptying a column', () => {
    const start = [['board'], ['engine', 'moves-notes', 'eval']] as const

    // Drop eval beneath board -> board column gains eval; right column keeps engine & moves-notes.
    const withEvalUnderBoard = applyColumnDrop(start, 'eval', 'board', 'bottom')
    expect(withEvalUnderBoard).toEqual([
      ['board', 'eval'],
      ['engine', 'moves-notes'],
    ])

    // Drop engine above board -> board column becomes [engine, board, eval].
    const withEngineAboveBoard = applyColumnDrop(withEvalUnderBoard, 'engine', 'board', 'top')
    expect(withEngineAboveBoard).toEqual([['engine', 'board', 'eval'], ['moves-notes']])

    // Reorder within the same column: move eval above engine.
    const reorderedSameCol = applyColumnDrop(withEngineAboveBoard, 'eval', 'engine', 'top')
    expect(reorderedSameCol).toEqual([['eval', 'engine', 'board'], ['moves-notes']])

    // Center drop swaps two panes directly across columns.
    const swapped = applyColumnDrop(start, 'board', 'eval', 'center')
    expect(swapped).toEqual([['eval'], ['engine', 'moves-notes', 'board']])

    // Dragging the sole pane of a column onto another column's top/bottom swaps so no column empties.
    const soleMoved = applyColumnDrop(start, 'board', 'engine', 'bottom')
    expect(soleMoved).toEqual([['engine'], ['board', 'moves-notes', 'eval']])
  })

  it('persists usePaneColumns and clears storage on reset', () => {
    const key = `${PANE_STORAGE_PREFIX}test.cols`
    const defaults = [['board'], ['engine', 'eval']] as const
    const { result } = renderHook(() => usePaneColumns(key, defaults))

    expect(result.current.columns).toEqual([['board'], ['engine', 'eval']])
    expect(result.current.isCustom).toBe(false)

    act(() => result.current.drop('eval', 'board', 'bottom'))
    expect(result.current.columns).toEqual([['board', 'eval'], ['engine']])
    expect(result.current.isCustom).toBe(true)
    expect(storage.getItem(key)).toBe(JSON.stringify([['board', 'eval'], ['engine']]))

    act(() => resetAllPaneLayouts())
    expect(result.current.columns).toEqual([['board'], ['engine', 'eval']])
    expect(result.current.isCustom).toBe(false)
    expect(storage.getItem(key)).toBeNull()
  })
})
