// A view's mark, shown by the sidebar, the views pages and the phone's Browse tab.
import { isDashboard } from '../lib/views'
import type { View } from '../lib/types'
import { CatalogueIcon, Icon, type IconName, type IconSize } from '../ui'

/** The default icon of a view's kind, shown while it has no icon of its own. */
export const viewIcon = (v: View): IconName => (isDashboard(v) ? 'table' : 'list')

/**
 * A view's mark (sidebar-polish D4, custom-views "View icon"): its catalogue icon, or
 * the default icon of its kind for none, while the catalogue loads, and for a name
 * this device does not know (written by a newer client, kept unchanged).
 */
export function ViewMark({ view, size = 'sm', className }: { view: Pick<View, 'kind' | 'icon'>; size?: IconSize; className?: string }) {
  const fallback = <Icon name={viewIcon(view as View)} size={size} className={className} />
  return <span className="inline-flex" data-view-mark={view.icon || undefined}>{view.icon ? <CatalogueIcon name={view.icon} size={size} className={className} fallback={fallback} /> : fallback}</span>
}
