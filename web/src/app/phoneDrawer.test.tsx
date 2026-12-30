// @vitest-environment happy-dom
// The sidebar drawer (OpenSpec changes phone-v2 D7, calm-mobile): on a touch tablet the rail's
// menu opens the sidebar over the page: More, Favourites, Projects, Labels and Filters as 48 px
// rows in one scroller, with the account footer pinned; choosing a destination closes it.
// A phone has no drawer (4084fd4ca): its Browse tab holds the destinations.
import 'fake-indexeddb/auto'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../lib/db'
import { setMethodMode } from '../lib/method/mode'
import { createProject, resetDeviceId } from '../lib/ops'
import type { User } from '../lib/types'
import { click, key, render, minWidthPx, waitFor } from '../ui/test-utils'
import { resetPanel } from './panel'
import { navigate } from './router'
import { Shell } from './Shell'
import { Sidebar } from './Sidebar'
import { sidebarFind } from './signals'


const user = { id: 'u1', email: 'a@example.com', name: 'Ada', role: 'owner', created_at: 0 } as unknown as User
const original = window.matchMedia
let width = 820

beforeEach(async () => {
  width = 820
  await db.delete()
  await db.open()
  resetDeviceId()
  resetPanel()
  localStorage.clear()
  window.matchMedia = ((q: string) => ({
    matches: /pointer:\s*fine/.test(q) ? false : /pointer:\s*coarse/.test(q) ? true
      : q.includes('min-height') ? minWidthPx(q.replace('height', 'width')) <= 820 : minWidthPx(q) <= width,
    media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
  })) as typeof window.matchMedia
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })))
})
afterEach(() => { window.matchMedia = original; vi.unstubAllGlobals() })

// The menu button of the tablet's rail.
const menuButton = () => document.querySelector<HTMLButtonElement>('[data-tablet-rail] button[aria-label="Open menu"]')
const primary = () => [...document.querySelectorAll('nav[data-sidebar-primary] [data-sidebar-item]')].map((b) => b.querySelector('.truncate')?.textContent ?? '')

describe('the tablet drawer at 820 px', () => {
  // Multi-platform parity keeps the same primary destinations in the drawer as on desktop.
  it('keeps the full primary navigation in the drawer across modes', async () => {
    for (const mode of ['companion', 'first'] as const) {
      await setMethodMode(mode)
      const r = await render(<Sidebar route={{ view: 'inbox' }} user={user} />)
      await waitFor(() => primary().length >= 6)
      expect(primary()).toEqual(['Inbox', 'Today', 'Upcoming', 'Filters & Labels', 'Reporting', 'Notes'])
      await r.unmount()
    }
  })

  it('Reordered destinations (sidebar-polish 3.2): the drawer lists the primary destinations in the stored order', async () => {
    const { applyOps } = await import('../lib/ops')
    await applyOps([{ id: 'o1', entity: 'user_prefs', entityId: 'me', field: 'sidebar_order', value: 'today,inbox,views,upcoming,calendar', ts: Date.now() + 1000, device: 'laptop' }] as never)
    const r = await render(<Sidebar route={{ view: 'inbox' }} user={user} />)
    await waitFor(() => primary().length >= 6 && primary()[0] === 'Today')
    expect(primary()).toEqual(['Today', 'Inbox', 'Upcoming', 'Filters & Labels', 'Reporting', 'Notes'])
    await r.unmount()
  })

  it('forty projects scroll inside the drawer while the footer stays put', async () => {
    for (let i = 0; i < 40; i++) await createProject({ name: `Project ${i}` })
    const r = await render(<Sidebar route={{ view: 'inbox' }} user={user} />)
    await waitFor(() => document.querySelectorAll('[data-sidebar-scroll] [data-project-id], [data-sidebar-scroll] [data-sidebar-item]').length >= 40)
    const scroller = document.querySelector('[data-sidebar-scroll]')!
    expect(scroller.className).toContain('overflow-y-auto')
    const footer = document.querySelector('[data-sidebar-footer]')!
    expect(scroller.contains(footer)).toBe(false)
    expect(footer.className).toContain('shrink-0')
    await r.unmount()
  })
})

describe('the touch tablet drawer', () => {
  beforeEach(() => { width = 1024 })
  it('rows are 48 px in the drawer, at most 20 rem and 85 vw wide; Settings from the footer closes it', async () => {
    navigate({ view: 'inbox' })
    const r = await render(<Shell user={user} onLogout={() => {}} />)
    await waitFor(() => !!document.querySelector('aside[data-sidebar]') && !!menuButton(), 'the shell')
    const aside = document.querySelector('aside[data-sidebar]')!
    expect(aside.className).toContain('w-80')
    expect(aside.className).toContain('max-w-[85vw]')
    expect(aside.className).toContain('[&_[data-sidebar-item]]:min-h-12')
    // The header's menu button opens it.
    await click(menuButton()!)
    expect(aside.className).toContain('translate-x-0')
    await click(document.querySelector<HTMLButtonElement>('[data-account-menu]')!)
    await waitFor(() => !!document.querySelector('[data-settings-button]'))
    await act(async () => { document.querySelector<HTMLElement>('[data-settings-button]')!.click() })
    await waitFor(() => location.pathname.startsWith('/settings'))
    await waitFor(() => aside.className.includes('-translate-x-full'))
    await r.unmount()
  })

  it('a closed drawer is inert and out of the tab order', async () => {
    navigate({ view: 'inbox' })
    const r = await render(<Shell user={user} onLogout={() => {}} />)
    await waitFor(() => !!document.querySelector('aside[data-sidebar]') && !!menuButton(), 'the shell')
    const aside = document.querySelector('aside[data-sidebar]')!
    expect(aside.hasAttribute('inert')).toBe(true)
    expect(aside.getAttribute('aria-hidden')).toBe('true')
    expect(document.querySelector('[data-app-frame]')!.hasAttribute('inert')).toBe(false)
    await click(menuButton()!)
    await waitFor(() => !aside.className.includes('-translate-x-full'), 'the drawer open')
    expect(aside.hasAttribute('inert')).toBe(false)
    await r.unmount()
  })

  it('an open drawer takes focus, holds Tab, hides the page behind it, and Escape gives focus back to the menu button', async () => {
    navigate({ view: 'inbox' })
    const r = await render(<Shell user={user} onLogout={() => {}} />)
    await waitFor(() => !!menuButton() && !!document.querySelector('[data-tablet-rail]'), 'the shell with its rail')
    const aside = document.querySelector('aside[data-sidebar]')!
    const frame = document.querySelector('[data-app-frame]')!
    await act(async () => menuButton()!.focus())
    await click(menuButton()!)
    await waitFor(() => aside.contains(document.activeElement), 'focus in the drawer')
    expect(aside.hasAttribute('inert')).toBe(false)
    expect(frame.hasAttribute('inert')).toBe(true)
    expect(document.querySelector('[data-overlay-root]')).not.toBeNull()
    // Tab does not leave the drawer.
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    await act(async () => { (document.activeElement ?? document.body).dispatchEvent(tab) })
    expect(aside.contains(document.activeElement)).toBe(true)
    await key(document.activeElement ?? document.body, 'Escape')
    await waitFor(() => aside.className.includes('-translate-x-full'), 'Escape closes the drawer')
    expect(aside.hasAttribute('inert')).toBe(true)
    expect(frame.hasAttribute('inert')).toBe(false)
    expect(document.activeElement).toBe(menuButton())
    await r.unmount()
  })

  it('a destination chosen in the drawer leaves Back on the page it was opened from', async () => {
    const id = await createProject({ name: 'Home' })
    navigate({ view: 'today' })
    const r = await render(<Shell user={user} onLogout={() => {}} />)
    const project = () => document.querySelector<HTMLElement>(`[data-project-row="${id}"] [data-sidebar-item]`)
    await waitFor(() => !!project())
    await click(menuButton()!)
    await waitFor(() => (history.state as { overlay?: number } | null)?.overlay === 1, 'the drawer entry')
    await click(project()!)
    await waitFor(() => location.pathname === `/project/${id}` && history.state?.overlay === undefined, 'navigated over the marker')
    await act(async () => history.back())
    await waitFor(() => location.pathname === '/today', 'Back returns to Today')
    await r.unmount()
  })

  it('the menu button\'s Back closes the drawer and keeps the page', async () => {
    navigate({ view: 'today' })
    const r = await render(<Shell user={user} onLogout={() => {}} />)
    const aside = () => document.querySelector<HTMLElement>('aside[data-sidebar]')!
    await waitFor(() => !!menuButton())
    await click(menuButton()!)
    await waitFor(() => (history.state as { overlay?: number } | null)?.overlay === 1, 'the drawer entry')
    await act(async () => history.back())
    await waitFor(() => aside().className.includes('-translate-x-full'), 'the drawer closed')
    expect(location.pathname).toBe('/today')
    await r.unmount()
  })
})

// android-back-opens-sidebar: the Android shell asks the page what Back on its first screen does,
// with the script of the shared fixture `root-back.json` (a cancelable event; cancelled = handled).
describe('Back on the first screen of the Android app', () => {
  const rootBack = () => !window.dispatchEvent(new CustomEvent('opentodo:root-back', { cancelable: true }))
  const androidShell = (capabilities: string[]) => { window.opentodoShell = { bridge: 1, platform: 'android', app: '1.9.0', capabilities } as never }
  afterEach(() => { delete window.opentodoShell })
  beforeEach(() => { width = 1024 })

  it('declines Back at 390 px and keeps Today and Browse responsive', async () => {
    width = 390
    androidShell(['root-back'])
    navigate({ view: 'today' })
    const r = await render(<Shell user={user} onLogout={() => {}} />)
    const tab = (name: string) => document.querySelector<HTMLButtonElement>(`[data-tab="${name}"]`)
    await waitFor(() => !!tab('projects') && !!tab('today'), 'the phone tabs')
    expect(menuButton()).toBeNull()
    await act(async () => { expect(rootBack()).toBe(false) })
    expect(document.querySelector('aside[data-sidebar]')!.hasAttribute('inert')).toBe(true)
    expect(document.querySelector('aside[data-sidebar] [data-sidebar-item]')).toBeNull()
    expect(document.querySelector('[data-app-frame]')!.hasAttribute('inert')).toBe(false)
    await click(tab('projects')!)
    await waitFor(() => location.pathname === '/projects')
    await click(tab('today')!)
    await waitFor(() => location.pathname === '/today')
    await r.unmount()
  })

  it('the first Back opens the drawer without a history entry; Back with that drawer open closes it and lets the app leave', async () => {
    androidShell(['root-back'])
    navigate({ view: 'today' })
    const r = await render(<Shell user={user} onLogout={() => {}} />)
    const aside = () => document.querySelector<HTMLElement>('aside[data-sidebar]')!
    await waitFor(() => !!menuButton())
    let handled = false
    await act(async () => { handled = rootBack() })
    expect(handled).toBe(true)
    await waitFor(() => !aside().className.includes('-translate-x-full'), 'the drawer open')
    // No marker entry: the shell still cannot go back, so the next Back asks the page again.
    expect((history.state as { overlay?: number } | null)?.overlay).toBeUndefined()
    await act(async () => { handled = rootBack() })
    expect(handled).toBe(false)
    await waitFor(() => aside().className.includes('-translate-x-full'), 'the drawer closed behind the app')
    expect(location.pathname).toBe('/today')
    await r.unmount()
  })

  it('the menu button\'s drawer keeps its history entry, so Back closes it as before', async () => {
    androidShell(['root-back'])
    navigate({ view: 'today' })
    const r = await render(<Shell user={user} onLogout={() => {}} />)
    await waitFor(() => !!menuButton())
    await click(menuButton()!)
    await waitFor(() => (history.state as { overlay?: number } | null)?.overlay === 1, 'the drawer entry')
    await act(async () => history.back())
    await waitFor(() => document.querySelector('aside[data-sidebar]')!.className.includes('-translate-x-full'), 'the drawer closed')
    await r.unmount()
  })

  it('a shell without the capability, or a dialog open, keeps today\'s Back: the page does not take it', async () => {
    androidShell([])
    navigate({ view: 'today' })
    const r = await render(<Shell user={user} onLogout={() => {}} />)
    await waitFor(() => !!menuButton())
    let handled = true
    await act(async () => { handled = rootBack() })
    expect(handled).toBe(false)
    await r.unmount()
    androidShell(['root-back'])
    const r2 = await render(<Shell user={user} onLogout={() => {}} />)
    await waitFor(() => !!menuButton())
    const dialog = document.body.appendChild(Object.assign(document.createElement('div'), { role: 'dialog' }))
    dialog.setAttribute('aria-modal', 'true')
    await act(async () => { handled = rootBack() })
    expect(handled).toBe(false)
    expect(document.querySelector('aside[data-sidebar]')!.className).toContain('-translate-x-full')
    dialog.remove()
    await r2.unmount()
  })
})

// A phone has no drawer: what asked for it once left the page inert behind a sidebar nobody could see.
describe('a phone, which has no drawer', () => {
  const page = () => document.querySelector('[data-app-frame]')!
  beforeEach(() => { width = 390 })

  it('declines Back on the first screen, so the app leaves, and the page stays in use', async () => {
    window.opentodoShell = { bridge: 1, platform: 'android', app: '1.9.0', capabilities: ['root-back'] } as never
    navigate({ view: 'today' })
    const r = await render(<Shell user={user} onLogout={() => {}} />)
    await waitFor(() => !!document.querySelector('[data-tab-bar]'), 'the tab bar')
    let handled = true
    await act(async () => { handled = !window.dispatchEvent(new CustomEvent('opentodo:root-back', { cancelable: true })) })
    expect(handled).toBe(false)
    expect(page().hasAttribute('inert')).toBe(false)
    expect(document.querySelector('[data-tab-bar]')).not.toBeNull()
    await r.unmount()
    delete window.opentodoShell
  })

  it('shows Browse when something asks for the sidebar, and the page stays in use', async () => {
    navigate({ view: 'today' })
    const r = await render(<Shell user={user} onLogout={() => {}} />)
    await waitFor(() => !!document.querySelector('[data-tab-bar]'), 'the tab bar')
    await act(async () => { sidebarFind.request('open') })
    await waitFor(() => location.pathname === '/projects', 'Browse')
    expect(page().hasAttribute('inert')).toBe(false)
    expect(document.querySelector('[data-tab-bar]')).not.toBeNull()
    await r.unmount()
  })
})

describe('the sidebar at 1280 px', () => {
  it('stays a persistent column: neither inert nor hidden from assistive technology', async () => {
    window.matchMedia = ((q: string) => ({
      matches: /pointer:\s*fine/.test(q) ? true : /pointer:\s*coarse/.test(q) ? false : minWidthPx(q) <= 1280,
      media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
    })) as typeof window.matchMedia
    navigate({ view: 'inbox' })
    const r = await render(<Shell user={user} onLogout={() => {}} />)
    await waitFor(() => !!document.querySelector('aside[data-sidebar]'), 'the shell')
    const aside = document.querySelector('aside[data-sidebar]')!
    expect(aside.hasAttribute('inert')).toBe(false)
    expect(aside.hasAttribute('aria-hidden')).toBe(false)
    expect(document.querySelector('[data-app-frame]')!.hasAttribute('inert')).toBe(false)
    await r.unmount()
  })
})

