/**
 * Drag-and-drop rearrangement for workspace panes, built on `@dnd-kit/core`.
 *
 * Uses `@dnd-kit/core` rather than native HTML5 drag-and-drop for the same reasons
 * `ColumnsMenu` does: clean styled drag previews (a compact title pill rather than a huge
 * blurred board screenshot), predictable WebKit/desktop-app behaviour, and keyboard
 * accessibility.
 *
 * Supports both simple pane swaps (`swap`) and 3-zone vertical docking (`dock`):
 * - Hovering the top third of a target pane highlights its top edge and inserts above it.
 * - Hovering the bottom third highlights its bottom edge and inserts below it (for example,
 *   dragging the Evaluation graph or Engine pane underneath the Board).
 * - Hovering the middle third highlights the whole frame and swaps the two panes.
 *
 * `PaneDragHandle` reads its drag props from context, so existing pane components
 * (`MoveList`, `NotesTrack`, `EvalGraph`, `MaiaPanel`, `BoardPanel`, etc.) can include it
 * without extra prop drilling — and when rendered outside a `PaneSlot` (on a phone or in
 * isolated unit tests) it renders nothing at all.
 */
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragMoveEvent,
  type DragOverEvent,
  type DragStartEvent,
  type DraggableAttributes,
} from '@dnd-kit/core'
import type { SyntheticListenerMap } from '@dnd-kit/core/dist/hooks/utilities'
import { useLingui } from '@lingui/react/macro'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, GripVertical } from 'lucide-react'
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'

import { Button } from '@/components/ui/button'
import type { DropZone } from '@/lib/ui/paneLayout'
import { cn } from '@/lib/utils'

interface ActiveDrag {
  id: string
  label: string
  width: number | null
}

interface HoverTarget {
  id: string
  label: string
  zone: DropZone
}

interface PaneDragMeta {
  id: string
  label: string
  attributes: DraggableAttributes
  listeners: SyntheticListenerMap | undefined
  isDragging: boolean
  collapsed: boolean
  collapseAxis: 'vertical' | 'horizontal'
  onToggleCollapse?: () => void
}

const PaneDragMetaContext = createContext<PaneDragMeta | null>(null)
const PaneDragActivatorContext = createContext<((element: HTMLElement | null) => void) | null>(null)
const PaneHoverTargetContext = createContext<HoverTarget | null>(null)

/**
 * Prefer the droppable directly under the pointer, falling back to rectangle intersection
 * so keyboard drags and edge drops still land reliably.
 */
const paneCollision: CollisionDetection = (args) => {
  const hit = pointerWithin(args)
  if (hit.length > 0) return hit
  return rectIntersection(args)
}

/**
 * Decide whether the pointer is in the top, middle, or bottom third of the hovered pane.
 * Uses the pointer's current Y (`activatorEvent.clientY + delta.y`) when available, falling
 * back to the dragged overlay's vertical center for keyboard drags.
 */
function resolveDropZone(
  event: DragOverEvent | DragMoveEvent,
  mode: 'swap' | 'dock',
): DropZone {
  if (mode === 'swap' || !event.over) return 'center'
  const rect = event.over.rect
  if (!rect || rect.height <= 0) return 'center'

  let pointerY: number | null = null
  const activator = event.activatorEvent
  if (activator && 'clientY' in activator && typeof activator.clientY === 'number') {
    pointerY = activator.clientY + event.delta.y
  } else if (event.active.rect.current.translated) {
    const box = event.active.rect.current.translated
    pointerY = box.top + box.height / 2
  }
  if (pointerY === null) return 'center'

  const fraction = (pointerY - rect.top) / rect.height
  if (fraction < 0.34) return 'top'
  if (fraction > 0.66) return 'bottom'
  return 'center'
}

export function PaneDragGroup({
  onDrop,
  getDropMode,
  disabled = false,
  children,
}: {
  /** Called when pane `fromId` is dropped onto a different pane `toId` at `zone`. */
  onDrop: (fromId: string, toId: string, zone: DropZone) => void
  /**
   * Whether hovering `toId` while dragging `fromId` offers 3-zone vertical docking (`top`,
   * `center`, `bottom`) or only a direct `swap`. Defaults to `'swap'`.
   */
  getDropMode?: (fromId: string, toId: string) => 'swap' | 'dock'
  disabled?: boolean
  children: ReactNode
}) {
  const { t } = useLingui()
  const [active, setActive] = useState<ActiveDrag | null>(null)
  const [hover, setHover] = useState<HoverTarget | null>(null)
  const hoverRef = useRef<HoverTarget | null>(null)
  const [a11yHost, setA11yHost] = useState<HTMLDivElement | null>(null)

  // Six pixels of travel before a drag begins so ordinary clicks on title-strip buttons or
  // double-clicks never accidentally start a pane move.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  )

  const updateHover = useCallback(
    (event: DragOverEvent | DragMoveEvent) => {
      if (!event.over) {
        if (hoverRef.current !== null) {
          hoverRef.current = null
          setHover(null)
        }
        return
      }
      const fromId = String(event.active.id)
      const toId = String(event.over.id)
      if (fromId === toId) {
        if (hoverRef.current !== null) {
          hoverRef.current = null
          setHover(null)
        }
        return
      }
      const label =
        typeof event.over.data.current?.label === 'string' ? event.over.data.current.label : toId
      const mode = getDropMode ? getDropMode(fromId, toId) : 'swap'
      const zone = resolveDropZone(event, mode)
      const prev = hoverRef.current
      if (prev && prev.id === toId && prev.zone === zone && prev.label === label) return
      const next: HoverTarget = { id: toId, label, zone }
      hoverRef.current = next
      setHover(next)
    },
    [getDropMode],
  )

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const id = String(event.active.id)
    const label =
      typeof event.active.data.current?.label === 'string' ? event.active.data.current.label : id
    const initialWidth = event.active.rect.current.initial?.width ?? 0
    const escapedId =
      typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(id)
        : id.replace(/"/g, '\\"')
    const measuredWidth =
      initialWidth > 0
        ? initialWidth
        : (document.querySelector(`[data-pane-id="${escapedId}"]`)?.getBoundingClientRect().width ??
          0)
    setActive({ id, label, width: measuredWidth > 0 ? Math.round(measuredWidth) : null })
    hoverRef.current = null
    setHover(null)
  }, [])

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const settled = hoverRef.current
      setActive(null)
      hoverRef.current = null
      setHover(null)
      if (!event.over) return
      const fromId = String(event.active.id)
      const toId = String(event.over.id)
      if (fromId === toId) return
      const mode = getDropMode ? getDropMode(fromId, toId) : 'swap'
      const zone = mode === 'dock' && settled?.id === toId ? settled.zone : 'center'
      onDrop(fromId, toId, zone)
    },
    [getDropMode, onDrop],
  )

  const handleDragCancel = useCallback(() => {
    setActive(null)
    hoverRef.current = null
    setHover(null)
  }, [])

  if (disabled) return <>{children}</>

  const hint =
    active && hover
      ? hover.zone === 'top'
        ? t`above ${hover.label}`
        : hover.zone === 'bottom'
          ? t`below ${hover.label}`
          : t`swap with ${hover.label}`
      : null

  return (
    <>
      <div ref={setA11yHost} aria-hidden={active === null || undefined} className="sr-only" />
      <PaneHoverTargetContext.Provider value={hover}>
        <DndContext
          sensors={sensors}
          collisionDetection={paneCollision}
          accessibility={a11yHost ? { container: a11yHost } : undefined}
          onDragStart={handleDragStart}
          onDragOver={updateHover}
          onDragMove={updateHover}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        >
          {children}
          <DragOverlay dropAnimation={null}>
            {active ? (
              <div
                data-testid="pane-drag-overlay"
                style={active.width ? { width: `${active.width}px` } : undefined}
                className="pointer-events-none flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-md border border-accent-teal/70 bg-panel/90 px-3 py-2 text-data font-medium text-ink shadow-[0_0.75rem_2rem_var(--bb-shadow)] backdrop-blur-sm"
              >
                <GripVertical className="size-3.5 flex-none text-accent-teal" aria-hidden />
                <span className="truncate">{active.label}</span>
                {hint ? (
                  <span className="ml-auto flex-none text-label font-normal text-dim">
                    · {hint}
                  </span>
                ) : null}
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </PaneHoverTargetContext.Provider>
    </>
  )
}

/**
 * One draggable and droppable pane region.
 *
 * Exposes its drag handle binding to any `<PaneDragHandle />` rendered inside it, dims
 * while being dragged, and highlights either its top edge, bottom edge, or full frame when
 * another pane is dragged over it.
 */
export function PaneSlot({
  id,
  label,
  disabled = false,
  collapsed = false,
  collapseAxis = 'vertical',
  onToggleCollapse,
  className,
  style,
  onNodeRef,
  testId,
  children,
}: {
  id: string
  /** Human-readable pane name shown in the floating drag shadow, collapsed strip and ARIA labels. */
  label: string
  disabled?: boolean
  /** When true, folds the pane down to a compact header strip while keeping it draggable. */
  collapsed?: boolean
  /**
   * Direction the pane collapses along: `'vertical'` folds to a slim horizontal strip inside
   * a stacked column, while `'horizontal'` folds to a narrow vertical rail inside a
   * side-by-side row so its sibling takes the full width.
   */
  collapseAxis?: 'vertical' | 'horizontal'
  onToggleCollapse?: () => void
  className?: string
  style?: CSSProperties
  /** Optional callback receiving the rendered element (e.g. for measuring width/height). */
  onNodeRef?: (node: HTMLDivElement | null) => void
  testId?: string
  children: ReactNode
}) {
  const {
    attributes,
    listeners,
    setNodeRef: setDragRef,
    setActivatorNodeRef,
    isDragging,
  } = useDraggable({
    id,
    disabled,
    data: { label },
  })
  const { setNodeRef: setDropRef, isOver, active } = useDroppable({
    id,
    disabled,
    data: { label },
  })
  const hover = useContext(PaneHoverTargetContext)

  const setRefs = useCallback(
    (node: HTMLDivElement | null) => {
      setDragRef(node)
      setDropRef(node)
      onNodeRef?.(node)
    },
    [setDragRef, setDropRef, onNodeRef],
  )

  const meta = useMemo<PaneDragMeta | null>(
    () =>
      disabled
        ? null
        : { id, label, attributes, listeners, isDragging, collapsed, collapseAxis, onToggleCollapse },
    [disabled, id, label, attributes, listeners, isDragging, collapsed, collapseAxis, onToggleCollapse],
  )

  const targetActive = isOver && active !== null && String(active.id) !== id
  const zone: DropZone | null = targetActive
    ? hover?.id === id
      ? hover.zone
      : 'center'
    : null

  const collapsedVertical = collapsed && collapseAxis === 'vertical'
  const collapsedHorizontal = collapsed && collapseAxis === 'horizontal'

  return (
    <PaneDragActivatorContext.Provider value={disabled ? null : setActivatorNodeRef}>
      <PaneDragMetaContext.Provider value={meta}>
        <div
          ref={setRefs}
          data-testid={testId}
          data-pane-id={id}
          data-pane-dragging={isDragging ? '' : undefined}
          data-pane-collapsed={collapsed ? '' : undefined}
          data-pane-over={zone ?? undefined}
          style={collapsed ? undefined : style}
          className={cn(
            'relative',
            isDragging && 'opacity-60',
            zone === 'center' &&
              'after:pointer-events-none after:absolute after:inset-0 after:z-20 after:border-2 after:border-accent-teal after:bg-selected/25',
            zone === 'top' &&
              'after:pointer-events-none after:absolute after:inset-x-0 after:top-0 after:z-20 after:h-1/2 after:border-t-[0.1875rem] after:border-t-accent-teal after:bg-selected/25',
            zone === 'bottom' &&
              'after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:z-20 after:h-1/2 after:border-b-[0.1875rem] after:border-b-accent-teal after:bg-selected/25',
            collapsedVertical
              ? 'flex h-[2.1875rem] min-h-0 w-full flex-none items-center gap-1.5 overflow-hidden border-y border-hairline bg-panel px-2'
              : collapsedHorizontal
                ? 'flex min-h-0 w-9 flex-none flex-col items-center gap-2 overflow-hidden border-x border-hairline bg-panel py-2'
                : className,
          )}
        >
          {collapsed ? (
            collapsedHorizontal ? (
              <>
                <PaneDragHandle />
                <PaneCollapseButton />
                <span className="select-none text-label font-medium text-soft [writing-mode:vertical-rl] rotate-180">
                  {label}
                </span>
              </>
            ) : (
              <>
                <PaneDragHandle />
                <PaneCollapseButton />
                <span className="min-w-0 truncate text-label font-medium text-soft">{label}</span>
              </>
            )
          ) : (
            children
          )}
        </div>
      </PaneDragMetaContext.Provider>
    </PaneDragActivatorContext.Provider>
  )
}

/**
 * The grip button placed inside a pane's title strip or header to drag that pane onto
 * another pane's slot. Renders nothing when outside a `<PaneSlot>` (e.g. on phones or in
 * standalone tests).
 */
export function PaneDragHandle({ className }: { className?: string }) {
  const { t } = useLingui()
  const meta = useContext(PaneDragMetaContext)
  const setActivator = useContext(PaneDragActivatorContext)
  if (!meta) return null

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      ref={setActivator ?? undefined}
      {...meta.attributes}
      {...meta.listeners}
      data-testid={`pane-drag-${meta.id}`}
      aria-label={t`Drag ${meta.label} pane to reorder`}
      title={t`Drag to move ${meta.label} pane`}
      className={cn(
        'size-5 flex-none cursor-grab text-faint hover:text-ink active:cursor-grabbing',
        meta.isDragging && 'text-accent-teal',
        className,
      )}
    >
      <GripVertical className="size-3.5" aria-hidden />
    </Button>
  )
}

/**
 * Quiet chevron placed beside `<PaneDragHandle />` to collapse or expand the enclosing
 * `<PaneSlot>`. Renders nothing unless the slot wired `onToggleCollapse` (so phones and
 * non-collapsible surfaces stay clean).
 */
export function PaneCollapseButton({ className }: { className?: string }) {
  const { t } = useLingui()
  const meta = useContext(PaneDragMetaContext)
  if (!meta?.onToggleCollapse) return null

  const Icon =
    meta.collapseAxis === 'horizontal'
      ? meta.collapsed
        ? ChevronRight
        : ChevronLeft
      : meta.collapsed
        ? ChevronDown
        : ChevronUp

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      onClick={meta.onToggleCollapse}
      data-testid={`pane-collapse-${meta.id}`}
      aria-expanded={!meta.collapsed}
      aria-label={meta.collapsed ? t`Expand ${meta.label} pane` : t`Collapse ${meta.label} pane`}
      title={meta.collapsed ? t`Expand ${meta.label} pane` : t`Collapse ${meta.label} pane`}
      className={cn('size-5 flex-none text-faint hover:text-ink', className)}
    >
      <Icon className="size-3.5" aria-hidden />
    </Button>
  )
}
