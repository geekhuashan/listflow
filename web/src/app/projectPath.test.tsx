// @vitest-environment happy-dom
// A sub-project's header shows the projects above it (OpenSpec change project-ancestors-path,
// GitHub issue 2348): the task path's pattern, each step reachable by keyboard, right to left
// as well, and only the nearest step as a back arrow in a narrow header.
import 'fake-indexeddb/auto'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../lib/db'
import { applyCatalog } from '../lib/i18n/catalog'
import { applyOps, createProject, deleteProject, moveProject, resetDeviceId } from '../lib/ops'
import type { Op } from '../lib/types'
import { click, render, waitFor } from '../ui/test-utils'
import { ProjectHeader } from './ProjectHeader'
import { navigate } from './router'

beforeEach(async () => {
  await db.delete()
  await db.open()
  resetDeviceId()
  localStorage.clear()
  navigate({ view: 'inbox' })
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })))
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.documentElement.removeAttribute('dir')
  applyCatalog('en', 'en', {})
})

/** Work › Clients › Halloween › Client A. */
async function tree() {
  const work = await createProject({ name: 'Work' })
  const clients = await createProject({ name: 'Clients', parent_id: work })
  const halloween = await createProject({ name: 'Halloween', parent_id: clients })
  const clientA = await createProject({ name: 'Client A', parent_id: halloween })
  return { work, clients, halloween, clientA }
}

const row = async (id: string) => (await db.projects.get(id))!
const path = () => document.querySelector<HTMLElement>('[data-page-header] nav[data-page-breadcrumb]')
/** The path as read on screen, then the name under it. */
const reads = () => [...stops().map((e) => e.textContent), document.querySelector('[data-page-header] h1')!.textContent].join(' › ')
const step = (name: string) => stops().find((e) => e.textContent === name)!
/** The path's Tab stops, in order. */
const stops = () => [...path()!.querySelectorAll<HTMLElement>('button, a[href], input')].filter((e) => e.tabIndex >= 0)

// Todoist's path (f43f1bb98): My Projects and every parent in the line above the name, whole at any depth, "/" between.
describe('the path above a sub-project', () => {
  it('three levels: the top-level project and the parent, each opening its project', async () => {
    const s = await tree()
    await moveProject(s.clients, null)
    const r = await render(<ProjectHeader project={await row(s.clientA)} />)
    await waitFor(() => !!path() && reads() === 'My Projects › Clients › Halloween › Client A', 'the path')
    expect(path()!.getAttribute('aria-label')).toBe('Project path')
    // The mark is beside the name, not in the path.
    expect(path()!.querySelector('[data-hue]')).toBeNull()
    await click(step('Halloween'))
    expect(location.pathname).toBe(`/project/${s.halloween}`)
    await click(step('Clients'))
    expect(location.pathname).toBe(`/project/${s.clients}`)
    await r.rerender(<ProjectHeader project={await row(s.halloween)} />)
    await waitFor(() => reads() === 'My Projects › Clients › Halloween', 'the parent\'s path')
    await r.unmount()
  })

  it('four levels by keyboard: Tab reaches every step, none folded', async () => {
    const s = await tree()
    const r = await render(<ProjectHeader project={await row(s.clientA)} />)
    await waitFor(() => !!path() && reads() === 'My Projects › Work › Clients › Halloween › Client A', 'the whole path')
    await click(step('Clients'))
    expect(location.pathname).toBe(`/project/${s.clients}`)
    await r.unmount()
  })

  it('a top-level project keeps its mark and name, under My Projects alone', async () => {
    const s = await tree()
    const r = await render(<ProjectHeader project={await row(s.work)} />)
    await waitFor(() => document.querySelector('[data-page-header] h1 [data-project-name]')?.textContent === 'Work', 'the header')
    expect(reads()).toBe('My Projects › Work')
    expect(document.querySelector('[data-page-header-row] > [data-hue]')).not.toBeNull()
    await r.unmount()
  })

  it('right to left: the same order from the start of the line, separators hidden from a screen reader', async () => {
    applyCatalog('ar', 'ar', { 'Project path': 'مسار المشروع', 'My Projects': 'مشاريعي' })
    document.documentElement.setAttribute('dir', 'rtl')
    const s = await tree()
    await moveProject(s.clients, null)
    const r = await render(<ProjectHeader project={await row(s.clientA)} />)
    await waitFor(() => !!path() && reads() === 'مشاريعي › Clients › Halloween › Client A', 'the path')
    expect(path()!.getAttribute('aria-label')).toBe('مسار المشروع')
    // Tab follows the reading order, which starts at the right edge right to left.
    expect(stops().map((e) => e.textContent)).toEqual(['مشاريعي', 'Clients', 'Halloween'])
    for (const e of path()!.querySelectorAll('span')) if (e.textContent === '/') expect(e.getAttribute('aria-hidden')).toBe('true')
    // Start and end of the line, never left and right.
    expect(path()!.outerHTML).not.toMatch(/\b(ml|mr|pl|pr|left|right)-/)
    await r.unmount()
  })

  it('a narrow header keeps the same path above the name', async () => {
    const s = await tree()
    const r = await render(<ProjectHeader project={await row(s.clientA)} phone={{ slots: null, groups: [] }} />)
    await waitFor(() => !!path() && reads() === 'My Projects › Work › Clients › Halloween › Client A', 'the path')
    await click(step('Halloween'))
    expect(location.pathname).toBe(`/project/${s.halloween}`)
    await r.unmount()
  })

  it('follows a move and a deleted parent without a reload', async () => {
    const s = await tree()
    await moveProject(s.clients, null)
    const seasonal = await createProject({ name: 'Seasonal' })
    const r = await render(<ProjectHeader project={await row(s.clientA)} />)
    await waitFor(() => !!path() && reads() === 'My Projects › Clients › Halloween › Client A', 'the path')
    await act(async () => { await moveProject(s.halloween, seasonal) })
    await waitFor(() => reads() === 'My Projects › Seasonal › Halloween › Client A', 'the path after the move')
    // Deleting it here moves Client A up to Seasonal; a tombstone synced without that move ends the path.
    await act(async () => { await deleteProject(s.halloween) })
    await waitFor(() => reads() === 'My Projects › Seasonal › Client A', 'the path after the delete')
    await act(async () => { await db.projects.update(s.clientA, { parent_id: s.halloween }) })
    await waitFor(() => reads() === 'My Projects › Client A', 'no parents while the parent is gone')
    await r.unmount()
  })

  it('an archived parent ends the path, as the sidebar shows the project at the top level', async () => {
    const s = await tree()
    await moveProject(s.clients, null)
    const r = await render(<ProjectHeader project={await row(s.clientA)} />)
    await waitFor(() => !!path() && reads() === 'My Projects › Clients › Halloween › Client A', 'the path')
    await act(async () => { await db.projects.update(s.halloween, { archived: true }) })
    await waitFor(() => reads() === 'My Projects › Client A', 'no parents while the parent is archived')
    await r.unmount()
  })

  it('a cycle from concurrent moves breaks where the sidebar breaks it', async () => {
    // Device A puts Y under X at ts 100; device B puts X under Y at ts 200: the newest, so X is the top.
    const op = (entityId: string, field: string, value: unknown, ts: number, device: string): Op => ({ id: crypto.randomUUID(), entity: 'project', entityId, field, value, ts, device })
    const base = (id: string) => [op(id, 'name', id, 1, 'A'), op(id, 'color', '#000', 1, 'A'), op(id, 'created_at', 1, 1, 'A')]
    await applyOps([...base('X'), ...base('Y'), op('Y', 'parent_id', 'X', 100, 'A'), op('X', 'parent_id', 'Y', 200, 'B')])
    const r = await render(<ProjectHeader project={await row('Y')} />)
    await waitFor(() => !!path() && reads() === 'My Projects › X › Y', 'Y under X')
    await r.rerender(<ProjectHeader project={await row('X')} />)
    await waitFor(() => document.querySelector('[data-page-header] h1 [data-project-name]')?.textContent === 'X', 'the header')
    expect(reads()).toBe('My Projects › X')
    await r.unmount()
  })
})
