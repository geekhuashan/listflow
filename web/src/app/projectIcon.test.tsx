// @vitest-environment happy-dom
// Project icon (OpenSpec changes ux-overhaul D8 and icons-and-section-style,
// project-organization "Project icon"): an additive field picked from the icon
// catalogue through the searchable picker in the project menu, written as one op
// offline, shown in the sidebar and the header with the coloured # prefix.
import 'fake-indexeddb/auto'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../lib/db'
import { createProject, resetDeviceId } from '../lib/ops'
import type { User } from '../lib/types'
import { click, key, render, type, waitFor } from '../ui/test-utils'
import { ProjectHeader } from './ProjectHeader'
import { ProjectMark } from './ProjectMark'
import { Sidebar } from './Sidebar'

const iconItem = () => [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((b) => b.textContent?.includes('Appearance…'))

const user = { id: 'u1', email: 'a@example.com', name: 'Ada', role: 'owner', created_at: 0 } as unknown as User

beforeEach(async () => {
  await db.delete()
  await db.open()
  resetDeviceId()
  // Offline: nothing answers.
  vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))
})
afterEach(() => {
  vi.unstubAllGlobals()
})


describe('project mark', () => {
  it('always renders the coloured # prefix, regardless of the stored project icon', () => {
    const mark = renderToStaticMarkup(<ProjectMark project={{ color: '#22c55e', icon: null }} />)
    expect(mark).toContain('>#</span>')
    // The theme's shade of the stored colour, never the stored hex itself (GitHub issue 1579).
    expect(mark).toContain('data-hue="green"')
    expect(mark).toContain('text-hue-solid')
    expect(mark).not.toContain('rounded-full')
    expect(mark).not.toContain('<svg')
    const withIcon = renderToStaticMarkup(<ProjectMark project={{ color: '#22c55e', icon: 'briefcase' }} />)
    expect(withIcon).toContain('>#</span>')
    expect(withIcon).not.toContain('<svg')
    expect(renderToStaticMarkup(<ProjectMark project={{ color: '#000', icon: 'from-a-newer-release' }} />)).toContain('>#</span>')
    expect(renderToStaticMarkup(<ProjectMark project={{ color: '#000' }} />)).toContain('>#</span>')
  })
})

describe('icon picker', () => {
  it('picks an icon offline from the project menu through search, as one op, and the sidebar shows it at once', async () => {
    const id = await createProject({ name: 'Work' })
    const project = (await db.projects.get(id))!
    expect(project.icon ?? null).toBeNull()
    const side = await render(<Sidebar route={{ view: 'inbox' }} user={user} />)
    await waitFor(() => side.container.querySelector(`[data-project-id="${id}"]`) !== null)
    expect(side.container.querySelector(`[data-project-id="${id}"] svg`)).toBeNull()

    const r = await render(<ProjectHeader project={project} />)
    await waitFor(() => !!r.container.querySelector('button[aria-label="Project menu"]'), 'the project menu')
    await click(r.container.querySelector('button[aria-label="Project menu"]')!)
    await waitFor(() => !!iconItem(), 'the Appearance… item')
    // The 24-icon grid is gone: "Appearance…" opens the searchable picker in the same overlay (menus-one-order).
    expect(document.querySelector('[data-project-icons]')).toBeNull()
    await click(iconItem()!)
    await waitFor(() => document.querySelector('[data-icon-picker]') !== null && document.querySelector('[data-icon-option="briefcase"]') !== null)
    expect(document.querySelector('[data-icon-option="none"]')?.getAttribute('aria-selected')).toBe('true')

    const input = document.querySelector<HTMLInputElement>('[data-icon-picker] input[role="combobox"]')!
    await type(input, 'brief')
    await waitFor(() => !!document.querySelector('[data-icon-option="briefcase"]'), 'the briefcase option')
    await key(input, 'Enter')
    await waitFor(async () => (await db.projects.get(id))?.icon === 'briefcase')
    const ops = (await db.outbox.toArray()).filter((o) => o.entityId === id && o.field === 'icon')
    expect(ops).toHaveLength(1)
    expect(ops[0].value).toBe('briefcase')
    // Offline, the sidebar shows it at once.
    await waitFor(() => side.container.querySelector(`[data-project-id="${id}"]`)?.textContent?.includes('#') === true)
    expect(side.container.querySelector(`[data-project-id="${id}"] [data-icon]`)).toBeNull()
    expect(document.querySelector('[data-icon-picker]')).toBeNull()

    // An icon outside the interface set loads with the catalogue and is drawn too.
    await r.rerender(<ProjectHeader project={(await db.projects.get(id))!} />)
    await click(r.container.querySelector('button[aria-label="Project menu"]')!)
    await waitFor(() => !!iconItem(), 'the Appearance… item')
    await click(iconItem()!)
    await waitFor(() => document.querySelector('[data-icon-option="briefcase"]')?.getAttribute('aria-selected') === 'true')
    await click(document.querySelector('[data-icon-option="paw-print"]')!)
    await waitFor(async () => (await db.projects.get(id))?.icon === 'paw-print')
    await waitFor(() => side.container.querySelector(`[data-project-id="${id}"]`)?.textContent?.includes('#') === true)
    expect(side.container.querySelector(`[data-project-id="${id}"] [data-icon]`)).toBeNull()

    // "No icon" keeps the same project prefix.
    await r.rerender(<ProjectHeader project={(await db.projects.get(id))!} />)
    await click(r.container.querySelector('button[aria-label="Project menu"]')!)
    await waitFor(() => !!iconItem(), 'the Appearance… item')
    await click(iconItem()!)
    await waitFor(() => document.querySelector('[data-icon-option="none"]') !== null)
    await click(document.querySelector('[data-icon-option="none"]')!)
    await waitFor(async () => (await db.projects.get(id))?.icon === null)
    await r.unmount()
    await side.unmount()
  })
})
