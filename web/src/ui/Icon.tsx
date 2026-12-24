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
 * Todoist-style refined 24×24 SVG glyphs: generous optical padding (16×16 live area),
 * crisp 1.35px linework, subtle perspective on Inbox, dynamic day numeral on Today,
 * delicate dot matrix on Upcoming, and balanced 2×2 grid on Filters & Labels.
 */
function customIconMarkup(name: IconName): { html: string; strokeWidth?: number } | null {
  switch (name) {
    case 'inbox':
      return {
        strokeWidth: 1.35,
        html: '<path d="M5.75 5.25h12.5a1.5 1.5 0 0 1 1.46 1.16l1.04 4.59a3 3 0 0 1 .07.66V17a2.25 2.25 0 0 1-2.25 2.25H5.43A2.25 2.25 0 0 1 3.18 17v-5.34c0-.22.02-.44.07-.66l1.04-4.59a1.5 1.5 0 0 1 1.46-1.16Z" /><path d="M3.3 12.25h5.2a.75.75 0 0 1 .7.48 2.95 2.95 0 0 0 5.6 0 .75.75 0 0 1 .7-.48h5.2" />',
      }
    case 'calendar-check': {
      const day = new Date().getDate()
      return {
        strokeWidth: 1.35,
        html: `<rect x="4" y="4.5" width="16" height="15.5" rx="3" /><path d="M4.25 8.75h15.5" /><path d="M8.5 3.25v2" /><path d="M15.5 3.25v2" /><text x="12" y="16.5" text-anchor="middle" font-size="7.4" font-weight="600" letter-spacing="-0.03em" fill="currentColor" stroke="none" font-family="system-ui, -apple-system, BlinkMacSystemFont, sans-serif">${day}</text>`,
      }
    }
    case 'calendar-days':
      return {
        strokeWidth: 1.35,
        html: '<rect x="4" y="4.5" width="16" height="15.5" rx="3" /><path d="M4.25 8.75h15.5" /><path d="M8.5 3.25v2" /><path d="M15.5 3.25v2" /><circle cx="8.5" cy="12.6" r="0.85" fill="currentColor" stroke="none" /><circle cx="12" cy="12.6" r="0.85" fill="currentColor" stroke="none" /><circle cx="15.5" cy="12.6" r="0.85" fill="currentColor" stroke="none" /><circle cx="8.5" cy="16" r="0.85" fill="currentColor" stroke="none" /><circle cx="12" cy="16" r="0.85" fill="currentColor" stroke="none" /><circle cx="15.5" cy="16" r="0.85" fill="currentColor" stroke="none" />',
      }
    case 'layout-grid':
      return {
        strokeWidth: 1.35,
        html: '<rect x="4.5" y="4.5" width="6" height="6" rx="1.6" /><rect x="13.5" y="4.5" width="6" height="6" rx="1.6" /><rect x="4.5" y="13.5" width="6" height="6" rx="1.6" /><rect x="13.5" y="13.5" width="6" height="6" rx="1.6" />',
      }
    case 'reporting':
      return {
        strokeWidth: 1.35,
        html: '<rect x="4" y="4.5" width="16" height="15" rx="3.2" /><path d="M7.25 13.25h1.9l1.35-3.25 2.2 4.75 1.45-2.6h2.6" />',
      }
    case 'browse':
      return {
        strokeWidth: 1.35,
        html: '<rect x="4" y="4.5" width="16" height="15" rx="3.2" /><path d="M8 9.25h8" /><path d="M8 12h8" /><path d="M8 14.75h8" />',
      }
    case 'panel-left-close':
    case 'panel-left-open':
      return {
        strokeWidth: 1.35,
        html: '<rect x="3.75" y="4.75" width="16.5" height="14.5" rx="3" /><path d="M9.25 4.75v14.5" />',
      }
    case 'search':
      return {
        strokeWidth: 1.4,
        html: '<circle cx="11" cy="11" r="6.5" /><path d="m19.25 19.25-3.55-3.55" />',
      }
    case 'hash':
      return {
        strokeWidth: 1.4,
        html: '<path d="M5.5 9.25h13" /><path d="M4.75 14.75h13" /><path d="M10.25 4.75 8.5 19.25" /><path d="M15.5 4.75 13.75 19.25" />',
      }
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
  const custom = customIconMarkup(name)
  const markup = custom ? custom.html : ICONS[name as LucideIconName]
  const strokeWidth = custom?.strokeWidth ?? (px >= 20 ? 1.4 : px >= 16 ? 1.55 : 1.75)
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={px}
      height={px}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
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
