// @vitest-environment happy-dom
// The owner's welcome note (OpenSpec change welcome-note), now opened only from
// Settings → About: the first-run setup's last step replaced its first opening
// (full-page-setup D5; firstRun.test.tsx covers that).
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The note waits for the device's first sync; here every device has synced unless a test says otherwise.
const syncState = vi.hoisted(() => ({ lastSyncedAt: 1 as number | null }))
vi.mock('../lib/sync', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/sync')>()),
  useSyncStatus: () => ({ state: 'idle', pending: 0, lastSyncedAt: syncState.lastSyncedAt, error: null, live: false, rejected: null }),
}))
import { db } from '../lib/db'
import { setDemo } from '../lib/demo'
import { resetDeviceId } from '../lib/ops'
import type { User } from '../lib/types'
import { mockFetch, render, waitFor } from '../ui/test-utils'
import { AboutSection } from './AboutSection'
import { COFFEE_URL, DISCORD_URL, ISSUES_URL, REPO_URL, SPONSORS_URL } from './WelcomeDialog'
import { WelcomeNote } from './WelcomeNote'
import { newsSeen } from '../lib/whatsNew'
import { lastServerVersion } from '../lib/serverVersion'

const member: User = { id: 'u2', email: 'ada@example.com', name: 'Ada', role: 'member', createdAt: Date.now() - 60_000 }

beforeEach(async () => {
  await db.delete()
  await db.open()
  resetDeviceId()
  setDemo(null)
})
afterEach(() => { setDemo(null) })

const dialog = () => document.querySelector('[data-testid="welcome"]')

describe('welcome note', () => {
  it('has the issue, Discord, star and coffee links, all opening a new tab', async () => {
    const r = await render(<WelcomeNote onClose={() => {}} />)
    await waitFor(() => dialog() !== null)
    expect(dialog()!.textContent).toContain('Thanks for installing Listflow')
    const hrefs = [...dialog()!.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(hrefs).toEqual([ISSUES_URL, DISCORD_URL, REPO_URL, COFFEE_URL, SPONSORS_URL])
    for (const a of dialog()!.querySelectorAll('a')) {
      expect(a.getAttribute('target')).toBe('_blank')
      expect(a.getAttribute('rel')).toContain('noopener')
    }
    await r.unmount()
  })
})

describe('Settings → About', () => {
  beforeEach(() => mockFetch((method, path) => (method === 'GET' && path === '/api/v1/auth/status' ? { version: 'v0.7.2', authenticated: true } : undefined)))
  afterEach(() => vi.unstubAllGlobals())
  const links = () => Object.fromEntries([...document.querySelectorAll<HTMLAnchorElement>('[data-about-link]')].map((a) => [a.dataset.aboutLink, a.getAttribute('href')]))

  it('lists clean personal About actions (Help, Feedback, GitHub) and server version without upstream clutter', async () => {
    const r = await render(<AboutSection user={member} />)
    await waitFor(() => document.querySelectorAll('[data-about-link]').length > 0, 'the links')
    expect(document.querySelector('[data-listflow-about] [data-brand-mark="colour"]')).not.toBeNull()
    expect(document.querySelector('[data-brand-wordmark]')?.textContent).toBe('Listflow')
    expect(document.querySelector('#about-updates button')?.textContent).toBe('Check for updates')
    expect(document.querySelector('#about-updates a')).toBeNull()
    for (const id of ['about-help', 'about-feedback', 'about-source']) {
      expect(document.getElementById(id)?.matches('button, a[href]')).toBe(true)
    }
    expect(links()).toEqual({ source: REPO_URL })
    expect(document.querySelector('[data-about-feedback]')).not.toBeNull()
    for (const a of document.querySelectorAll('[data-about-link]')) expect(a.getAttribute('target')).toBe('_blank')
    expect(document.querySelector('[data-about-help]')).not.toBeNull()
    expect(document.querySelector('[data-about-welcome]')).toBeNull()
    await waitFor(() => document.body.textContent!.includes('Listflow v0.7.2'))
    expect(document.querySelector('#about-server-version [data-setting-status]')?.textContent).toBe('v0.7.2')
    expect(document.querySelector('[data-about-shell-server]')?.textContent).toBe(window.location.origin)
    expect(document.querySelector('#about-shell')).toBeNull()
    await r.unmount()
  })

  // The dot leads to About, whose card of release notes is gone: leaving About still clears it.
  it('records the version on leaving, so the new-version dot goes', async () => {
    newsSeen.set(null)
    const r = await render(<AboutSection user={member} />)
    await waitFor(() => document.body.textContent!.includes('Listflow v0.7.2'))
    expect(newsSeen.get()).toBeNull()
    await r.unmount()
    expect(newsSeen.get()).toBe(lastServerVersion.get())
    expect(newsSeen.get()).not.toBeNull()
  })
})
