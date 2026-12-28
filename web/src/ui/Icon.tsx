// One line-icon set (OpenSpec change ui-primitives, design D2): Lucide paths
// vendored in icons/lucide.ts, drawn in the current text colour.
import type { CSSProperties } from 'react'
import { ICONS, type IconName as LucideIconName } from './icons/lucide'

/** Custom Todoist-aligned icon names rendered directly in Icon. */
type CustomIconName = 'layout-grid' | 'reporting' | 'browse' | 'browse-active' | 'list-box' | 'board-box' | 'table-box'
export type IconName = LucideIconName | CustomIconName

const CUSTOM_NAMES = new Set<string>(['layout-grid', 'reporting', 'browse', 'browse-active', 'list-box', 'board-box', 'table-box'])

/** True for a name in the bundled set (a stored project icon may come from a newer client). */
export function isIconName(name: string | null | undefined): name is IconName {
  return !!name && (Object.prototype.hasOwnProperty.call(ICONS, name) || CUSTOM_NAMES.has(name))
}

const SIZES = { xs: 12, sm: 16, md: 20, lg: 24 } as const
export type IconSize = keyof typeof SIZES | number

/**
 * Pixel-exact Todoist 24×24 SVG glyphs matched against 10× lossless reference crops:
 * - Uniform 17×17 squircle frame (x=3.5..20.5, y=3.5..20.5, rx=4.2) with 1.5px stroke
 * - Inbox: hollow upper squircle + solid-filled lower tray with smooth concave center notch
 * - Today: smooth squircle (no protruding prongs) + solid-filled top header cap + bold live day numeral
 * - Upcoming: smooth squircle + solid-filled top header cap + 3+2 rounded-square dot matrix
 * - Filters & Labels: four 6.75×6.75 round-cornered squares (rx=2) spanning 3.75..20.25
 * - Reporting: smooth squircle + wall-to-wall ECG pulse connecting left & right borders
 * - Project #: nearly upright 1.6px round-capped hashtag
 */
function customIconMarkup(name: IconName, px: number): { html: string; strokeWidth?: number } | null {
  switch (name) {
    case 'inbox':
      return {
        strokeWidth: 1.5,
        html: '<rect x="3.5" y="3.5" width="17" height="17" rx="4.2" /><path d="M3.5 13.5h4.85c.65 0 .95 2.15 2.15 2.15h3c1.2 0 1.5-2.15 2.15-2.15h4.85v2.8a4.2 4.2 0 0 1-4.2 4.2H7.7a4.2 4.2 0 0 1-4.2-4.2v-2.8Z" fill="currentColor" stroke="none" />',
      }
    case 'calendar-check': {
      const day = new Date().getDate()
      return {
        strokeWidth: 1.5,
        html: `<rect x="3.5" y="3.5" width="17" height="17" rx="4.2" /><path d="M7.7 3.5h8.6a4.2 4.2 0 0 1 4.2 4.1H3.5a4.2 4.2 0 0 1 4.2-4.1Z" fill="currentColor" stroke="none" /><text x="12" y="17.15" text-anchor="middle" font-size="8.6" font-weight="700" letter-spacing="-0.03em" fill="currentColor" stroke="none" font-family="-apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif">${day}</text>`,
      }
    }
    case 'calendar-days':
      // Inline task row & subtask date badges (12–14px, e.g. "Dec 11" / "Dec 17") use Todoist's
      // minimal round-cornered square with a single lower-left dot; navigation (16px+) uses Upcoming's 3+2 grid.
      if (px <= 14) {
        return {
          strokeWidth: 1.8,
          html: '<rect x="3.5" y="3.5" width="17" height="17" rx="4" /><circle cx="8.2" cy="15.2" r="1.55" fill="currentColor" stroke="none" />',
        }
      }
      return {
        strokeWidth: 1.5,
        html: '<rect x="3.5" y="3.5" width="17" height="17" rx="4.2" /><path d="M7.7 3.5h8.6a4.2 4.2 0 0 1 4.2 4.1H3.5a4.2 4.2 0 0 1 4.2-4.1Z" fill="currentColor" stroke="none" /><rect x="7" y="10.35" width="1.85" height="1.85" rx="0.5" fill="currentColor" stroke="none" /><rect x="11.08" y="10.35" width="1.85" height="1.85" rx="0.5" fill="currentColor" stroke="none" /><rect x="15.15" y="10.35" width="1.85" height="1.85" rx="0.5" fill="currentColor" stroke="none" /><rect x="7" y="14.45" width="1.85" height="1.85" rx="0.5" fill="currentColor" stroke="none" /><rect x="11.08" y="14.45" width="1.85" height="1.85" rx="0.5" fill="currentColor" stroke="none" />',
      }
    case 'layout-grid':
      return {
        strokeWidth: 1.5,
        html: '<rect x="3.75" y="3.75" width="6.75" height="6.75" rx="2" /><rect x="13.5" y="3.75" width="6.75" height="6.75" rx="2" /><rect x="3.75" y="13.5" width="6.75" height="6.75" rx="2" /><rect x="13.5" y="13.5" width="6.75" height="6.75" rx="2" />',
      }
    case 'reporting':
      return {
        strokeWidth: 1.5,
        html: '<rect x="3.5" y="3.5" width="17" height="17" rx="4.2" /><path d="M3.8 13.2h3.7l1.6-2.5 2.3 4.6 2.5-5.7 1.9 3.6h4.4" />',
      }
    case 'browse':
      return {
        strokeWidth: 1.5,
        html: '<rect x="3.5" y="3.5" width="17" height="17" rx="4.2" /><path d="M7.75 8.75h8.5" /><path d="M7.75 12h8.5" /><path d="M7.75 15.25h8.5" />',
      }
    case 'browse-active':
      return {
        strokeWidth: 1.5,
        html: '<rect x="3.5" y="3.5" width="17" height="17" rx="4.2" fill="currentColor" stroke="none" /><path d="M7.75 8.75h8.5" stroke="var(--ot-accent-soft)" stroke-width="1.75" /><path d="M7.75 12h8.5" stroke="var(--ot-accent-soft)" stroke-width="1.75" /><path d="M7.75 15.25h8.5" stroke="var(--ot-accent-soft)" stroke-width="1.75" />',
      }
    case 'notebook-pen':
      return {
        strokeWidth: 1.5,
        html: '<rect x="4" y="3.5" width="16" height="17" rx="3.8" /><path d="M8.25 8.5h7.5" /><path d="M8.25 12h7.5" /><path d="M8.25 15.5h4.75" />',
      }
    case 'list-box':
      return {
        strokeWidth: 1.5,
        html: '<rect x="3.5" y="3.5" width="17" height="17" rx="3.8" /><path d="M7.75 8.75h8.5" /><path d="M7.75 12h8.5" /><path d="M7.75 15.25h5.25" />',
      }
    case 'board-box':
      return {
        strokeWidth: 1.5,
        html: '<rect x="3.5" y="3.5" width="17" height="17" rx="3.8" /><path d="M8.5 7.75v6.5" /><path d="M12 7.75v4.25" /><path d="M15.5 7.75v7.5" />',
      }
    case 'table-box':
      return {
        strokeWidth: 1.5,
        html: '<rect x="3.5" y="3.5" width="17" height="17" rx="3.8" /><path d="M3.5 9.25h17" /><path d="M3.5 14.75h17" /><path d="M9.75 9.25v11.25" />',
      }
    case 'panel-left-close':
    case 'panel-left-open':
      return {
        strokeWidth: 1.5,
        html: '<rect x="3.5" y="4.25" width="17" height="15.5" rx="3.8" /><path d="M9.25 4.25v15.5" />',
      }
    case 'search':
      return {
        strokeWidth: 1.5,
        html: '<circle cx="10.75" cy="10.75" r="6.25" /><path d="m19.5 19.5-4.15-4.15" />',
      }
    case 'hash':
      return {
        strokeWidth: 1.6,
        html: '<path d="M5.25 9.25h13.5" /><path d="M5.25 14.75h13.5" /><path d="M9.8 5.25 9.2 18.75" /><path d="M14.8 5.25 14.2 18.75" />',
      }
    case 'circle-help':
      return {
        strokeWidth: 1.5,
        html: '<circle cx="12" cy="12" r="8.5" /><path d="M9.75 9.6a2.35 2.35 0 0 1 4.55.8c0 1.55-2.3 2.15-2.3 3.35" /><circle cx="12" cy="16.6" r="0.75" fill="currentColor" stroke="none" />',
      }
    case 'bell':
      return {
        strokeWidth: 1.7,
        html: '<path d="M9.9 19.6a2.15 2.15 0 0 0 4.2 0" /><path d="M4.4 16.4h15.2a.85.85 0 0 0 .66-1.38C18.9 13.4 17.85 11.8 17.85 8.55a5.85 5.85 0 0 0-11.7 0c0 3.25-1.05 4.85-2.41 6.47a.85.85 0 0 0 .66 1.38Z" />',
      }
    case 'audio-lines':
      return {
        strokeWidth: 1.85,
        html: '<path d="M4 11v2" /><path d="M8 7v10" /><path d="M12 4.5v15" /><path d="M16 8.5v7" /><path d="M20 10.5v3" />',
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
  const custom = customIconMarkup(name, px)
  const markup = custom ? custom.html : ICONS[name as LucideIconName]
  const strokeWidth = custom?.strokeWidth ? (px >= 22 ? Math.max(custom.strokeWidth, 1.68) : custom.strokeWidth) : 1.75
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
