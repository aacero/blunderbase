import { render } from '@testing-library/react'
import { useRef } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { useSwipeStep } from './swipeStep'

function Surface({
  onStep,
  onSeek = () => {},
  interactiveBoard = true,
}: {
  onStep?: (delta: number) => void
  onSeek?: (cursor: number) => void
  interactiveBoard?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  useSwipeStep(ref, { cursor: 3, onSeek, onStep, interactiveBoard })
  return (
    <div ref={ref} data-testid="surface">
      <div data-testid="empty" />
      <div data-testid="piece-wrap">
        {/* Chessground draws pieces in custom <piece> elements. */}
        <span data-testid="control">
          <button type="button">Flip</button>
        </span>
      </div>
    </div>
  )
}

function swipe(target: Element, startX: number, startY: number, endX: number, endY: number) {
  const touchStart = new Event('touchstart', { bubbles: true })
  Object.defineProperty(touchStart, 'touches', {
    value: [{ clientX: startX, clientY: startY }],
  })
  target.dispatchEvent(touchStart)

  const touchEnd = new Event('touchend', { bubbles: true })
  Object.defineProperty(touchEnd, 'changedTouches', {
    value: [{ clientX: endX, clientY: endY }],
  })
  target.dispatchEvent(touchEnd)
}

describe('useSwipeStep', () => {
  it('steps forward on a left swipe and backward on a right swipe', () => {
    const onStep = vi.fn()
    const { getByTestId } = render(<Surface onStep={onStep} />)

    swipe(getByTestId('empty'), 200, 100, 120, 105)
    expect(onStep).toHaveBeenCalledWith(1)

    swipe(getByTestId('empty'), 120, 100, 200, 102)
    expect(onStep).toHaveBeenCalledWith(-1)
  })

  it('ignores vertical scrolls and short taps', () => {
    const onStep = vi.fn()
    const { getByTestId } = render(<Surface onStep={onStep} />)

    swipe(getByTestId('empty'), 100, 100, 120, 220)
    swipe(getByTestId('empty'), 100, 100, 120, 100)
    expect(onStep).not.toHaveBeenCalled()
  })

  it('ignores swipes starting on interactive controls or chess pieces', () => {
    const onStep = vi.fn()
    const { getByTestId, getByRole } = render(<Surface onStep={onStep} interactiveBoard />)

    swipe(getByRole('button', { name: 'Flip' }), 200, 100, 100, 100)

    const piece = document.createElement('piece')
    getByTestId('piece-wrap').appendChild(piece)
    swipe(piece, 200, 100, 100, 100)

    expect(onStep).not.toHaveBeenCalled()
  })
})
