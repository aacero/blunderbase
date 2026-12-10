import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { PaneSplitter } from './PaneSplitter'

describe('PaneSplitter', () => {
  it('supports horizontal orientation: drags along clientY and nudges with Up/Down arrows', () => {
    const onResizeStart = vi.fn()
    const onResize = vi.fn()
    const onResizeEnd = vi.fn()
    const onReset = vi.fn()

    render(
      <PaneSplitter
        orientation="horizontal"
        label="Board pane height"
        onResizeStart={onResizeStart}
        onResize={onResize}
        onResizeEnd={onResizeEnd}
        onReset={onReset}
      />,
    )

    const separator = screen.getByRole('separator', { name: 'Board pane height' })
    expect(separator).toHaveAttribute('aria-orientation', 'horizontal')
    expect(separator).toHaveClass('cursor-row-resize')

    fireEvent.pointerDown(separator, { button: 0, pointerId: 1, clientY: 300 })
    fireEvent.pointerMove(separator, { pointerId: 1, clientY: 364 })
    fireEvent.pointerUp(separator, { pointerId: 1, clientY: 364 })

    expect(onResizeStart).toHaveBeenCalledTimes(1)
    expect(onResize).toHaveBeenLastCalledWith(64)
    expect(onResizeEnd).toHaveBeenCalledTimes(1)

    fireEvent.keyDown(separator, { key: 'ArrowUp' })
    expect(onResize).toHaveBeenLastCalledWith(-16)
    fireEvent.keyDown(separator, { key: 'ArrowDown' })
    expect(onResize).toHaveBeenLastCalledWith(16)

    fireEvent.doubleClick(separator)
    expect(onReset).toHaveBeenCalledTimes(1)
  })
})
