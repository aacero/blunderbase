import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { PaneCollapseButton, PaneDragGroup, PaneDragHandle, PaneSlot } from './DraggablePane'

describe('DraggablePane', () => {
  it('renders drag handles inside PaneSlot and omits them outside or when disabled', () => {
    const onDrop = vi.fn()
    render(
      <div>
        <PaneDragHandle />
        <PaneDragGroup onDrop={onDrop}>
          <PaneSlot id="alpha" label="Alpha">
            <PaneDragHandle />
            <span>Alpha body</span>
          </PaneSlot>
          <PaneSlot id="beta" label="Beta" disabled>
            <PaneDragHandle />
            <span>Beta body</span>
          </PaneSlot>
        </PaneDragGroup>
      </div>,
    )

    expect(screen.getByRole('button', { name: 'Drag Alpha pane to reorder' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Drag Beta pane to reorder' })).not.toBeInTheDocument()
    expect(screen.getByText('Alpha body')).toBeInTheDocument()
    expect(screen.getByText('Beta body')).toBeInTheDocument()
  })

  it('hides the dnd-kit live status region while idle so role=status queries are unaffected', () => {
    render(
      <PaneDragGroup onDrop={vi.fn()}>
        <PaneSlot id="one" label="One">
          <PaneDragHandle />
        </PaneSlot>
      </PaneDragGroup>,
    )

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('folds a PaneSlot to a compact header strip when collapsed and restores it on expand', async () => {
    const user = userEvent.setup()
    function Harness() {
      const [collapsed, setCollapsed] = useState(false)
      return (
        <PaneDragGroup onDrop={vi.fn()}>
          <PaneSlot
            id="alpha"
            label="Alpha"
            collapsed={collapsed}
            onToggleCollapse={() => setCollapsed((v) => !v)}
          >
            <PaneDragHandle />
            <PaneCollapseButton />
            <span>Alpha body</span>
          </PaneSlot>
        </PaneDragGroup>
      )
    }

    render(<Harness />)
    expect(screen.getByText('Alpha body')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Collapse Alpha pane' }))
    expect(screen.queryByText('Alpha body')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Drag Alpha pane to reorder' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Expand Alpha pane' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )

    await user.click(screen.getByRole('button', { name: 'Expand Alpha pane' }))
    expect(screen.getByText('Alpha body')).toBeInTheDocument()
  })
})
