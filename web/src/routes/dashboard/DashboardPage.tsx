/**
 * The dashboard.
 *
 * Two columns: the wide one carries the rating graphs and the worst recent moments, the
 * 326-design-pixel operational rail carries the recent-games list, the analysis queue and
 * the trend card. The page prints no heading of its own — the titlebar's crumb is its name,
 * "Dashboard", the same word as the rail row that lit it (it had read "Overview", which is
 * also a Stats report, so the bar and the rail named one place two ways). Its two commands
 * sit right-aligned in that bar (`SetPageChrome`'s `actions`): Import PGN a secondary face
 * with its Download glyph, Sync all the one filled primary, last. The subtitle that used
 * to sit under the heading went with it: the game count is the rail's, and every panel says for itself when it is empty or
 * cannot reach the backend.
 *
 * Every panel fetches its own data and owns its own loading, empty and error state, so one
 * endpoint being down does not take the page with it. None of them draws a card: a panel is
 * a heading over a rule with its contents under it (`components/shell/Section`), which is
 * what makes the page read as one document rather than as five widgets.
 *
 * The rating graphs lead, two to a row so they stay short (`RatingCard`), which leaves the
 * worst moments room below them for boards big enough to read.
 *
 * ⇧E (the engine hidden, `useEngineHidden`) takes the worst moments off the page entirely:
 * every tile is the engine's verdict on a move, and there is nothing left of it without
 * that. Everything else stays — the recent games list quiets its own swing column.
 *
 * Below `md` the rail stops being a rail: the two columns become one, and the panels stack
 * in the order they are written — ratings and worst moments first, because they are what
 * the page is for, then the recent games, the queue and the trends under them.
 */
import { Trans, useLingui } from '@lingui/react/macro'
import { Download } from 'lucide-react'
import { useRef } from 'react'
import { Link } from 'react-router-dom'

import {
  PaneCollapseButton,
  PaneDragGroup,
  PaneDragHandle,
  PaneSlot,
} from '@/components/layout/DraggablePane'
import { PaneSplitter } from '@/components/layout/PaneSplitter'
import { SetPageChrome } from '@/components/shell/PageChrome'
import { PageBody } from '@/components/shell/PageHeader'
import { Button } from '@/components/ui/button'
import { useEngineHidden } from '@/lib/ui/engineVisibility'
import { useLayoutMode } from '@/lib/ui/layoutMode'
import { useIsMobile } from '@/lib/ui/media'
import { rootPx, useCollapsedPanes, usePaneOrder, usePaneSize } from '@/lib/ui/paneLayout'
import { cn } from '@/lib/utils'

import { QueueCard } from './QueueCard'
import { RatingCard } from './RatingCard'
import { RecentGamesList } from './RecentGamesList'
import { SyncAllButton } from './SyncAllButton'
import { TrendsCard } from './TrendsCard'
import { WorstMomentsRow } from './WorstMomentsRow'

export function DashboardPage() {
  const { t } = useLingui()
  const engineHidden = useEngineHidden()
  const mobile = useIsMobile()
  const layoutMode = useLayoutMode()
  const narrow = !mobile && layoutMode === 'narrow'
  const workspaceRef = useRef<HTMLDivElement | null>(null)
  const railRef = useRef<HTMLDivElement | null>(null)

  const paneOrder = usePaneOrder<'main' | 'rail'>(
    `blunderbase.pane.dashboard.order.${layoutMode}`,
    ['main', 'rail'],
  )
  const collapsed = useCollapsedPanes(`blunderbase.pane.dashboard.${layoutMode}.collapsed`)
  const railWidth = usePaneSize({
    storageKey: 'blunderbase.pane.dashboard.wide.railWidth',
    min: 16,
    max: () => {
      const total = workspaceRef.current?.getBoundingClientRect().width ?? 0
      return total > 0 ? Math.max(16, total / rootPx() - 24) : 40
    },
    fallback: 20.375,
  })

  const mainFirst = paneOrder.order[0] === 'main'
  const mainCollapsed = !mobile && collapsed.isCollapsed('main')
  const railCollapsed = !mobile && collapsed.isCollapsed('rail')
  const collapseAxis = narrow ? 'vertical' : 'horizontal'
  const mainPane = (
    <PaneSlot
      key="main"
      id="main"
      label={t`Ratings & moments`}
      disabled={mobile}
      collapsed={mainCollapsed}
      collapseAxis={collapseAxis}
      onToggleCollapse={() => collapsed.toggle('main')}
      className="flex min-w-0 flex-1 flex-col gap-6"
    >
      {mobile ? null : (
        <div className="absolute top-0 right-0 z-10 flex items-center gap-0.5">
          <PaneDragHandle />
          <PaneCollapseButton />
        </div>
      )}
      <RatingCard />
      {engineHidden ? null : <WorstMomentsRow />}
    </PaneSlot>
  )

  const railPane = (
    <PaneSlot
      key="rail"
      id="rail"
      label={t`Activity`}
      disabled={mobile}
      collapsed={railCollapsed}
      collapseAxis={collapseAxis}
      onToggleCollapse={() => collapsed.toggle('rail')}
      onNodeRef={(node) => {
        railRef.current = node
      }}
      style={
        !mobile && !narrow && !mainCollapsed && railWidth.size !== null
          ? { flexBasis: `${railWidth.size}rem` }
          : undefined
      }
      className={cn(
        'flex flex-col gap-6',
        mobile || narrow
          ? 'w-full flex-none'
          : mainCollapsed
            ? 'min-w-0 flex-1'
            : cn('flex-none', railWidth.size === null && 'w-[20.375rem]'),
      )}
    >
      {mobile ? null : (
        <div className="absolute top-0 right-0 z-10 flex items-center gap-0.5">
          <PaneDragHandle />
          <PaneCollapseButton />
        </div>
      )}
      <aside className="flex flex-col gap-6">
        <RecentGamesList />
        <QueueCard />
        <TrendsCard />
      </aside>
    </PaneSlot>
  )

  return (
    <PageBody className="gap-[1.1875rem]">
      <SetPageChrome
        breadcrumb={[{ label: t`Dashboard` }]}
        manual="guide/dashboard"
        actions={
          <>
            <Button asChild variant="secondary" size="sm">
              <Link to="/library/import">
                <Download aria-hidden />
                <Trans>Import PGN</Trans>
              </Link>
            </Button>
            <SyncAllButton />
          </>
        }
      />
      <PaneDragGroup
        disabled={mobile}
        onDrop={(from, to) => paneOrder.swap(from as 'main' | 'rail', to as 'main' | 'rail')}
      >
        <div
          ref={workspaceRef}
          data-layout-mode={layoutMode}
          className={cn(
            'flex min-h-0 flex-1',
            mobile || narrow ? 'flex-col gap-5' : 'flex-row gap-3',
          )}
        >
          {mobile || mainFirst ? mainPane : railPane}
          {mobile || narrow || mainCollapsed || railCollapsed ? null : (
            <PaneSplitter
              orientation="vertical"
              label={t`Activity rail width`}
              onResizeStart={() =>
                railWidth.startDrag(railRef.current?.getBoundingClientRect().width)
              }
              onResize={(deltaPx) => railWidth.onDrag(mainFirst ? -deltaPx : deltaPx)}
              onResizeEnd={railWidth.endDrag}
              onReset={railWidth.reset}
            />
          )}
          {mobile || mainFirst ? railPane : mainPane}
        </div>
      </PaneDragGroup>
    </PageBody>
  )
}
