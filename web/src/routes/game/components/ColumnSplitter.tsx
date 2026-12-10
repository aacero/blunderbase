import { PaneSplitter } from '@/components/layout/PaneSplitter'

/**
 * Vertical boundary between two columns, kept as a thin alias over `PaneSplitter` so
 * existing imports and tests in `routes/game/` continue unchanged.
 */
export function ColumnSplitter({
  label,
  onResizeStart,
  onResize,
  onResizeEnd,
  onReset,
  className,
}: {
  /** What a screen reader calls it — the column it moves, not the line it draws. */
  label: string
  /** A drag or a key nudge begins: the owner snapshots the width the deltas offset. */
  onResizeStart: () => void
  /** Pointer travel since `onResizeStart`, in rendered pixels; rightwards is positive. */
  onResize: (deltaPx: number) => void
  /** The drag is over — where the owner persists what it settled on. */
  onResizeEnd: () => void
  /** Double-click: back to the default width. */
  onReset: () => void
  className?: string
}) {
  return (
    <PaneSplitter
      orientation="vertical"
      label={label}
      onResizeStart={onResizeStart}
      onResize={onResize}
      onResizeEnd={onResizeEnd}
      onReset={onReset}
      className={className}
    />
  )
}
