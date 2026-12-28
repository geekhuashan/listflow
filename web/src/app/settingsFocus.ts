// Which setting a link asked to open. Apart from settingsIndex.ts so that the sidebar can
// ask without loading every settings text on the first screen (bundle budget).

// The element to scroll to, focus and briefly highlight once the page renders
// (settings search, the palette, in-app links): handed over out of band because
// the address carries only the section and sub-page.
let pending: string | null = null

export function requestSettingsFocus(anchor: string): void {
  pending = anchor
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('listflow:settings-focus', { detail: anchor }))
  }
}

/** The setting a link asked to open, without taking it (a page that opens the part holding it). */
export function peekSettingsFocus(): string | null {
  return pending
}

export function takeSettingsFocus(): string | null {
  const a = pending
  pending = null
  return a
}
