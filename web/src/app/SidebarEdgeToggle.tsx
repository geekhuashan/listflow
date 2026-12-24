// The sidebar toggle on the sidebar's edge (OpenSpec change sidebar-edge-toggle, D2, D3):
// a small round button centred on the boundary between the sidebar and the page, level
// with the sidebar's header row. With a mouse it shows while the pointer is over the
// sidebar or it has keyboard focus (index.css, `[data-sidebar-edge]`); on touch and while
// the sidebar is the icon rail it always shows. From 1024 px, where the sidebar collapses.
import { Icon, Tooltip } from '../ui'
import { keysOf } from '../lib/shortcuts'
import { t } from '../lib/i18n'

export function SidebarEdgeToggle({ collapsed, onToggle, controls }: {
  /** The sidebar is completely hidden on desktop (Todoist-style clean collapsed canvas). */
  collapsed: boolean
  onToggle: () => void
  /** The id of the sidebar it shows and hides. */
  controls: string
}) {
  if (!collapsed) return null
  const label = t('Show sidebar')
  return (
    <Tooltip label={label} shortcut={keysOf('global.sidebar')} side="right">
      <button type="button" aria-label={label} aria-expanded={false} aria-controls={controls} onClick={onToggle} data-sidebar-edge
        className="fixed top-[max(0.75rem,var(--safe-top))] start-4 z-sticky hidden size-8 items-center justify-center rounded-control text-muted transition-colors hover:bg-hover hover:text-strong focus-visible:outline-2 focus-visible:outline-focus md:flex">
        <Icon name="panel-left-open" size="md" />
      </button>
    </Tooltip>
  )
}
