import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { PaneDragGroup, PaneDragHandle, PaneSlot } from './DraggablePane'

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
})
