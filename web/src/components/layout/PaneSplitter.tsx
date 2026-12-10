import { useLingui } from '@lingui/react/macro'
import { useEffect, useRef, useState } from 'react'

import { cn } from '@/lib/utils'

/**
 * One Arrow key press, in rendered pixels. Sixteen is a nudge you can see landing without
 * crossing a pane floor in a single press.
 */
const NUDGE_PX = 16

/**
 * The boundary between two panes, as something to grab: a rule with five design pixels of
 * hit area on either side so a pointer does not have to land on a single pixel.
 *
 * Works in both orientations:
 * - `vertical`: divides left and right columns (`cursor-col-resize`, Left/Right keys).
 * - `horizontal`: divides top and bottom rows (`cursor-row-resize`, Up/Down keys).
 *
 * Knows nothing about what it separates: a drag reports pointer travel since pointer-down
 * (positive rightwards for vertical, positive downwards for horizontal) and the owner
 * clamps and persists the resulting size. Double-clicking resets to the default layout.
 */
export function PaneSplitter({
  orientation = 'vertical',
  label,
  onResizeStart,
  onResize,
  onResizeEnd,
  onReset,
  className,
}: {
  orientation?: 'vertical' | 'horizontal'
  /** What a screen reader calls it — the pane boundary it moves. */
  label: string
  /** A drag or key nudge begins: the owner snapshots the size the deltas offset. */
  onResizeStart: () => void
  /** Pointer travel since `onResizeStart`, in rendered pixels (right/down positive). */
  onResize: (deltaPx: number) => void
  /** The drag is over — where the owner persists what it settled on. */
  onResizeEnd: () => void
  /** Double-click: back to the default size. */
  onReset: () => void
  className?: string
}) {
  const { t } = useLingui()
  const vertical = orientation === 'vertical'
  /** Where the pointer went down along the active axis. Null between drags. */
  const origin = useRef<number | null>(null)
  const [dragging, setDragging] = useState(false)

  useEffect(
    () => () => {
      if (origin.current !== null) document.body.style.userSelect = ''
    },
    [],
  )

  const stop = () => {
    if (origin.current === null) return
    origin.current = null
    setDragging(false)
    document.body.style.userSelect = ''
    onResizeEnd()
  }

  return (
    <div
      role="separator"
      aria-orientation={orientation}
      aria-label={label}
      title={t`Drag to resize · double-click to reset`}
      tabIndex={0}
      data-dragging={dragging ? '' : undefined}
      className={cn(
        'group flex flex-none touch-none select-none',
        vertical
          ? 'cursor-col-resize justify-center px-[0.3125rem]'
          : 'cursor-row-resize items-center py-[0.3125rem]',
        className,
      )}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture?.(event.pointerId)
        origin.current = vertical ? event.clientX : event.clientY
        setDragging(true)
        document.body.style.userSelect = 'none'
        onResizeStart()
      }}
      onPointerMove={(event) => {
        if (origin.current === null) return
        const coord = vertical ? event.clientX : event.clientY
        onResize(coord - origin.current)
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onDoubleClick={onReset}
      onKeyDown={(event) => {
        const step = vertical
          ? event.key === 'ArrowLeft'
            ? -NUDGE_PX
            : event.key === 'ArrowRight'
              ? NUDGE_PX
              : 0
          : event.key === 'ArrowUp'
            ? -NUDGE_PX
            : event.key === 'ArrowDown'
              ? NUDGE_PX
              : 0
        if (step === 0) return
        event.preventDefault()
        // The board's own arrow keys are bound on `window` and would step the game under
        // the press; with focus on the separator the arrows mean the separator.
        event.stopPropagation()
        onResizeStart()
        onResize(step)
        onResizeEnd()
      }}
    >
      <span
        className={cn(
          'relative flex-none bg-edge-strong transition-colors group-hover:bg-edge-hover',
          vertical ? 'w-px' : 'h-px w-full',
        )}
      >
        <span
          data-testid="splitter-grip"
          aria-hidden
          className={cn(
            'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-edge-strong transition-colors group-hover:bg-accent-teal group-focus-visible:bg-accent-teal group-data-[dragging]:bg-accent-teal',
            vertical ? 'h-8 w-[0.1875rem]' : 'h-[0.1875rem] w-8',
          )}
        />
      </span>
    </div>
  )
}
