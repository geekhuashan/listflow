// @vitest-environment happy-dom
// Todoist-style mobile Projects screen and its shared create/archive/search routes.
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../lib/db'
import { createProject, resetDeviceId } from '../lib/ops'
import type { User } from '../lib/types'
import { click, minWidthPx, render, waitFor } from '../ui/test-utils'
import { resetPanel } from '../app/panel'
import { navigate } from '../app/router'
import { Shell } from '../app/Shell'

const user = { id: 'u1', email: 'a@example.com', name: 'Ada', role: 'owner', created_at: 0 } as unknown as User
let width = 390
const original = window.matchMedia

beforeEach(async () => {
  await db.delete()
  await db.open()
  await db.meta.put({ key: 'userId', value: 'u1' })
  resetDeviceId()
  resetPanel()
  localStorage.clear()
  width = 390
  window.matchMedia = ((q: string) => ({
    matches: q.includes('min-width') ? minWidthPx(q) <= width : false, media: q, onchange: null,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
  })) as typeof window.matchMedia
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })))
})
afterEach(() => { window.matchMedia = original; vi.unstubAllGlobals() })

const row = (id: string) => document.querySelector<HTMLElement>(`[data-project-row="${id}"]`)

async function open() {
  navigate({ view: 'projects' })
  const r = await render(<Shell user={user} onLogout={() => {}} />)
  await waitFor(() => !!document.querySelector('[data-phone-projects]'), 'the phone Projects screen')
  return r
}

describe('Projects on a phone', () => {
  it('leads Browse with the account, search, labels and reporting', async () => {
    const r = await open()
    const browse = document.querySelector('[data-phone-projects]')!
    expect(browse.querySelector('[data-page-title]')?.textContent).toBe('Ada')
    const rows = [...browse.querySelectorAll<HTMLElement>('[data-browse-destination-row]')]
    expect(rows.slice(0, 3).map(row => row.dataset.browseDestinationRow)).toEqual(['search', 'labels', 'stats'])
    expect(browse.querySelector('[aria-label="Settings"]')).not.toBeNull()
    expect(browse.querySelector('[aria-label="Add project"]')).not.toBeNull()
    await r.unmount()
  })

  it('opened at /projects#archived, as a reload or a link from Settings does, shows archived projects', async () => {
    navigate({ view: 'projects' })
    history.replaceState(null, '', '/projects#archived')
    const r = await render(<Shell user={user} onLogout={() => {}} />)
    await waitFor(() => document.body.textContent!.includes('No archived projects'), 'the archived projects')
    expect(document.querySelector('[data-phone-projects]')).toBeNull()
    history.replaceState(null, '', '/')
    await r.unmount()
  })

  it('shows the complete active project tree with Todoist indentation', async () => {
    const home = await createProject({ name: 'Home' })
    const garden = await createProject({ name: 'Garden', parent_id: home })
    const r = await open()
    await waitFor(() => !!row(home) && !!row(garden), 'the project tree')
    expect(row(home)!.getAttribute('aria-level')).toBe('1')
    expect(row(garden)!.getAttribute('aria-level')).toBe('2')
    expect(document.querySelector('[data-browse-projects] [role=tree]')?.contains(row(garden))).toBe(true)
    await r.unmount()
  })

  it('lists the projects, with Search among the destinations', async () => {
    const home = await createProject({ name: 'Home' })
    await createProject({ name: 'Work' })
    const r = await open()
    await waitFor(() => !!row(home), 'the projects')
    const search = document.querySelector<HTMLElement>('[data-browse-destination-row="search"]')!
    expect(search.textContent).toContain('Search')
    expect(document.body.textContent).toContain('Home')
    expect(document.body.textContent).toContain('Work')
    await click(search)
    await waitFor(() => !!document.querySelector('[role="dialog"] input, [role="combobox"]'), 'search input')
    await r.unmount()
  })

  it('keeps the desktop table from 768 px', async () => {
    width = 1024
    navigate({ view: 'projects' })
    const r = await render(<Shell user={user} onLogout={() => {}} />)
    await waitFor(() => !!document.querySelector('[data-testid="projects-page"]'), 'the desktop Projects page')
    expect(document.querySelector('[data-phone-projects]')).toBeNull()
    await r.unmount()
  })
})
