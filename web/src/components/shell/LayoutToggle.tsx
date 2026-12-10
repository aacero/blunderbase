/**
 * ⇧L: wide (landscape) or narrow (portrait) workspace layout.
 *
 * Lives in the titlebar beside the Hide engine switch because orientation is a property of
 * the window the reader is working in, not of any one screen — somebody on a vertical
 * monitor or a tall half-screen window wants the Game studio, the Explorer, the Board, the
 * Repertoire, Correspondence and the Dashboard to stack vertically without having to flip a
 * switch on each route.
 *
 * Uses the app's `Segmented` control (neutral raised thumb on a sunken track: a setting's
 * value, not a selection of data). Below `lg` the labels hide behind icons so the bar keeps
 * its breathing room; below `md` the control hides completely because phones already use
 * their dedicated single-column layouts.
 *
 * When any pane has been resized or reordered in this browser, a quiet reset icon sits
 * beside the toggle so the reader can return every pane to its default size and position in
 * one click. Untouched, the button is absent so the bar stays uncluttered.
 */
import { useLingui } from '@lingui/react/macro'
import { Columns2, MonitorSmartphone, RotateCcw, Rows2 } from 'lucide-react'
import { useEffect } from 'react'

import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { toast } from '@/lib/toast'
import {
  setLayoutMode,
  toggleLayoutMode,
  useLayoutMode,
  useLayoutPreference,
  type LayoutPreference,
} from '@/lib/ui/layoutMode'
import { resetAllPaneLayouts, useHasCustomPaneLayout } from '@/lib/ui/paneLayout'
import { isTyping } from '@/lib/ui/shortcuts'
import { cn } from '@/lib/utils'

/** Shift+L, folding Caps Lock the same way `EngineToggle` folds Shift+E. */
function isLayoutChord(event: KeyboardEvent): boolean {
  if (!event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return false
  return event.key.toLowerCase() === 'l'
}

export function LayoutToggle({ className }: { className?: string }) {
  const preference = useLayoutPreference()
  const effective = useLayoutMode()
  const hasCustomLayout = useHasCustomPaneLayout()
  const { t } = useLingui()

  const wideSaid = t`Wide (landscape) layout — panes side by side.`
  const narrowSaid = t`Narrow (portrait) layout — panes stacked vertically.`
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isLayoutChord(event)) return
      if (isTyping(event.target)) return
      event.preventDefault()
      toast.info(toggleLayoutMode() === 'narrow' ? narrowSaid : wideSaid)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [wideSaid, narrowSaid])

  return (
    <div className={cn('flex flex-none items-center gap-1 max-md:hidden', className)}>
      <Segmented<LayoutPreference>
        label={t`Workspace layout`}
        value={preference}
        onChange={setLayoutMode}
        size="sm"
        labelClassName="max-lg:sr-only"
        options={[
          {
            value: 'auto',
            label: t`Auto`,
            icon: MonitorSmartphone,
            title:
              effective === 'narrow'
                ? t`Auto layout — follows window shape (currently Narrow)`
                : t`Auto layout — follows window shape (currently Wide)`,
          },
          {
            value: 'wide',
            label: t`Wide`,
            icon: Columns2,
            title: t`Wide (landscape) layout — panes side by side (⇧L)`,
          },
          {
            value: 'narrow',
            label: t`Narrow`,
            icon: Rows2,
            title: t`Narrow (portrait) layout — panes stacked vertically (⇧L)`,
          },
        ]}
      />
      {hasCustomLayout ? (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => {
            resetAllPaneLayouts()
            toast.info(t`Pane sizes, order and collapsed state reset to defaults.`)
          }}
          aria-label={t`Reset pane layout`}
          title={t`Reset pane sizes, order and collapsed state to defaults`}
        >
          <RotateCcw className="size-3.5" aria-hidden />
        </Button>
      ) : null}
    </div>
  )
}
