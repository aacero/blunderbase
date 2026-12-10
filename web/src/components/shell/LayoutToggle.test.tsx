import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { resetLayoutMode, useLayoutMode } from '@/lib/ui/layoutMode'
import { notifyPaneLayoutChange, PANE_STORAGE_PREFIX, resetAllPaneLayouts } from '@/lib/ui/paneLayout'

import { LayoutToggle } from './LayoutToggle'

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

function Harness() {
  const mode = useLayoutMode()
  return (
    <div>
      <LayoutToggle />
      <span data-testid="mode">{mode}</span>
      <input aria-label="Search box" />
    </div>
  )
}

describe('LayoutToggle', () => {
  let storage: Storage

  beforeEach(() => {
    storage = memoryStorage()
    vi.stubGlobal('localStorage', storage)
    resetLayoutMode()
    resetAllPaneLayouts()
  })

  afterEach(() => {
    resetLayoutMode()
    resetAllPaneLayouts()
    vi.unstubAllGlobals()
  })

  it('switches between auto, wide and narrow modes on click', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    expect(screen.getByTestId('mode')).toHaveTextContent('wide')
    expect(screen.getByRole('radio', { name: 'Auto' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: 'Wide' })).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByRole('radio', { name: 'Narrow' })).toHaveAttribute('aria-checked', 'false')

    await user.click(screen.getByRole('radio', { name: 'Narrow' }))
    expect(screen.getByTestId('mode')).toHaveTextContent('narrow')
    expect(screen.getByRole('radio', { name: 'Narrow' })).toHaveAttribute('aria-checked', 'true')

    await user.click(screen.getByRole('radio', { name: 'Wide' }))
    expect(screen.getByTestId('mode')).toHaveTextContent('wide')
    expect(screen.getByRole('radio', { name: 'Wide' })).toHaveAttribute('aria-checked', 'true')

    await user.click(screen.getByRole('radio', { name: 'Auto' }))
    expect(screen.getByRole('radio', { name: 'Auto' })).toHaveAttribute('aria-checked', 'true')
  })

  it('toggles via Shift+L outside text inputs, and ignores it while typing', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.keyboard('{Shift>}L{/Shift}')
    expect(screen.getByTestId('mode')).toHaveTextContent('narrow')

    const input = screen.getByLabelText('Search box')
    await user.click(input)
    await user.keyboard('{Shift>}L{/Shift}')
    expect(screen.getByTestId('mode')).toHaveTextContent('narrow')
  })

  it('shows the Reset pane layout button only when panes are customized, and clears storage on click', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    expect(screen.queryByRole('button', { name: 'Reset pane layout' })).not.toBeInTheDocument()

    act(() => {
      storage.setItem(`${PANE_STORAGE_PREFIX}game.bands.wide`, JSON.stringify(['eval', 'engine', 'moves-notes']))
      notifyPaneLayoutChange()
    })

    const resetBtn = screen.getByRole('button', { name: 'Reset pane layout' })
    expect(resetBtn).toBeInTheDocument()

    await user.click(resetBtn)
    expect(storage.getItem(`${PANE_STORAGE_PREFIX}game.bands.wide`)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Reset pane layout' })).not.toBeInTheDocument()
  })
})
