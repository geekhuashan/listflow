// One line-icon set (OpenSpec change ui-primitives, design D2): Lucide paths
// vendored in icons/lucide.ts, drawn in the current text colour.
import type { CSSProperties } from 'react'
import { ICONS, type IconName as LucideIconName } from './icons/lucide'

/** Custom Todoist-aligned icon names rendered directly in Icon. */
type CustomIconName = 'layout-grid' | 'reporting' | 'browse'
export type IconName = LucideIconName | CustomIconName

/** True for a name in the bundled set (a stored project icon may come from a newer client). */
export function isIconName(name: string | null | undefined): name is IconName {
  return !!name && (Object.prototype.hasOwnProperty.call(ICONS, name) || name === 'layout-grid' || name === 'reporting' || name === 'browse')
}

const SIZES = { xs: 12, sm: 16, md: 20, lg: 24 } as const
export type IconSize = keyof typeof SIZES | number

/**
 * Todoist-style primary navigation glyphs so Inbox, Today (with live day number),
 * Upcoming, Filters & Labels, Reporting, Browse, and the sidebar toggle match
 * Todoist's rounded-square visual family.
 */
function customIconMarkup(name: IconName): string | null {
  switch (name) {
    case 'inbox':
      return '<rect x="3" y="4" width="18" height="16" rx="3.5" /><path d="M3 13h5.1a1 1 0 0 1 .9.55l.55 1.1a1.5 1.5 0 0 0 1.35.85h2.2a1.5 1.5 0 0 0 1.35-.85l.55-1.1a1 1 0 0 1 .9-.55H21" />'
    case 'calendar-check': {
      const day = new Date().getDate()
      return `<rect x="3" y="4" width="18" height="17" rx="3.5" /><path d="M3 9h18" /><text x="12" y="17.3" text-anchor="middle" font-size="8.5" font-weight="600" fill="currentColor" stroke="none" font-family="system-ui, -apple-system, sans-serif">${day}</text>`
    }
    case 'calendar-days':
      return '<rect x="3" y="4" width="18" height="17" rx="3.5" /><path d="M3 9h18" /><circle cx="8" cy="13" r="0.95" fill="currentColor" stroke="none" /><circle cx="12" cy="13" r="0.95" fill="currentColor" stroke="none" /><circle cx="16" cy="13" r="0.95" fill="currentColor" stroke="none" /><circle cx="8" cy="16.8" r="0.95" fill="currentColor" stroke="none" /><circle cx="12" cy="16.8" r="0.95" fill="currentColor" stroke="none" /><circle cx="16" cy="16.8" r="0.95" fill="currentColor" stroke="none" />'
    case 'layout-grid':
      return '<rect x="3.5" y="3.5" width="7" height="7" rx="1.8" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.8" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.8" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.8" />'
    case 'reporting':
      return '<rect x="3" y="4" width="18" height="16" rx="3.5" /><path d="M6.5 13.5h2.2l1.6-4.2 2.5 5.8 1.7-3.1h3" />'
    case 'browse':
      return '<rect x="3" y="4" width="18" height="16" rx="3.5" /><path d="M7.5 9h9" /><path d="M7.5 12h9" /><path d="M7.5 15h9" />'
    case 'panel-left-close':
    case 'panel-left-open':
      return '<rect x="3" y="4" width="18" height="16" rx="3" /><path d="M9.5 4v16" />'
    default:
      return null
  }
}

export interface IconProps {
  name: IconName
  size?: IconSize
  /** Accessible name; without it the icon is decorative and hidden from assistive technology. */
  label?: string
  className?: string
  style?: CSSProperties
}

export function Icon({ name, size = 'sm', label, className, style }: IconProps) {
  const px = typeof size === 'number' ? size : SIZES[size]
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true as const, focusable: 'false' as const }
  const markup = customIconMarkup(name) ?? ICONS[name as LucideIconName]
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={px}
      height={px}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={px >= 18 ? 1.6 : 1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`ui-icon shrink-0${className ? ` ${className}` : ''}`}
      style={style}
      data-icon={name}
      {...a11y}
      // Static, trusted path data generated from lucide-static or custom Todoist-style SVGs.
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  )
}
