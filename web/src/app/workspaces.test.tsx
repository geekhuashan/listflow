// @vitest-environment happy-dom
// Workspaces in the app (OpenSpec change workspaces, tasks 5.3, 5.4, 6.1, 7.1).
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db, getMeta } from '../lib/db'
import { createProject, createTask, resetDeviceId } from '../lib/ops'
import type { User, Workspace, WorkspaceEntry } from '../lib/types'
import { CURRENT_WORKSPACE_KEY, storeWorkspaces, switchTo } from '../lib/workspaces'
import { click, render, waitFor } from '../ui/test-utils'
import { resetPanel } from './panel'
import { offerMoveToWorkspace, routeAfterSwitch } from './workspaceNav'
import { bulkToast, hideBulkToast } from './bulk/toastStore'
import { undoBatch } from '../lib/undo'
import type { ListState } from './listActions'
import { Sidebar } from './Sidebar'
import { WorkspaceMark } from './WorkspaceMark'
import { commands } from './palette/registry'

// Unread updates by project, as the feed answers them.
const unread = vi.hoisted(() => ({ byProject: new Map<string, number>() }))
vi.mock('../lib/feed', async (original) => {
  const feed = await original<typeof import('../lib/feed')>()
  return { ...feed, useUnreadCounts: () => ({ ...feed.useUnreadCounts(), byProject: unread.byProject }) }
})

const user = { id: 'u1', email: 'a@example.com', name: 'Ada', role: 'owner', created_at: 0 } as unknown as User

const entry = (id: string, extra: Partial<Workspace> = {}, members: WorkspaceEntry['members'] = [{ userId: 'u1', name: 'Ada', role: 'owner' }]): WorkspaceEntry =>
  ({ id, name: id, icon: '', color: '', default: false, role: 'owner', ownerId: 'u1', members, groups: [], ...extra })

beforeEach(async () => {
  await db.delete()
  await db.open()
  resetDeviceId()
  localStorage.clear()
  resetPanel()
  unread.byProject = new Map()
})
afterEach(() => { vi.unstubAllGlobals() })


describe('the workspace control', () => {
  // Workspace picture (sidebar-brand-and-row-grid D1, app-shell "Workspace picture").
  const picture = async (workspace?: Workspace) => {
    const r = await render(<WorkspaceMark workspace={workspace} />)
    const mark = r.container.querySelector<HTMLElement>('[data-workspace-mark]')!
    const out = { kind: mark.getAttribute('data-workspace-mark'), hue: mark.getAttribute('data-hue'), className: mark.className,
      initial: mark.querySelector('[data-initial]')?.getAttribute('data-initial') ?? null, svg: !!mark.querySelector('svg') }
    await r.unmount()
    return out
  }

  it('Default workspace without an icon: "P" on the neutral surface', async () => {
    const p = await picture(entry('w-p', { default: true, name: 'Personal' }) as unknown as Workspace)
    expect(p).toMatchObject({ kind: 'initial', initial: 'P', hue: null })
    expect(p.className).toContain('bg-sunken')
    expect(p.className).toContain('size-5')
  })

  it('Chosen icon and colour: the briefcase on blue', async () => {
    expect(await picture(entry('w-work', { name: 'Work', icon: 'briefcase', color: '#3b82f6' }) as unknown as Workspace)).toMatchObject({ kind: 'icon', hue: 'blue', svg: true })
  })

  it('A colour without an icon: the initial on that colour', async () => {
    expect(await picture(entry('w-home', { name: 'home', color: '#22c55e' }) as unknown as Workspace)).toMatchObject({ initial: 'H', hue: 'green' })
  })

  // The switcher is in the account menu at the lower left (the owner, 2026-12-29), on a wide sidebar and on the rail.
  it('the account menu lists the workspaces before Settings, the current one checked, with New and Manage', async () => {
    await storeWorkspaces([entry('w-p', { default: true, name: 'Personal' }), entry('w-work', { name: 'Work' })])
    for (const collapsed of [false, true]) {
      const r = await render(<Sidebar route={{ view: 'inbox' }} user={user} onSearch={() => {}} collapsed={collapsed} />)
      await waitFor(() => !!r.container.querySelector('[data-account-menu]'), 'the account control')
      expect(r.container.querySelector('[data-workspace-updates]')).toBeNull()
      await click(r.container.querySelector('[data-account-menu]')!)
      await waitFor(() => !!document.querySelector('[data-workspace-item="w-work"]'), 'the workspaces')
      const labels = [...document.querySelectorAll('[role="menu"] [data-menu-label]')].map((i) => i.getAttribute('data-menu-label'))
      expect(labels.slice(0, 7)).toEqual(['All workspaces', 'Personal', 'Work', 'Activity', 'New workspace', 'Manage workspaces', 'Settings'])
      expect(document.querySelector('[data-workspace-item="w-p"]')!.getAttribute('aria-checked')).toBe('true')
      expect(document.querySelector('[data-workspace-item="w-work"]')!.getAttribute('aria-checked')).toBe('false')
      await r.unmount()
    }
  })

  it('a dot on the account control names the other workspace with updates', async () => {
    await storeWorkspaces([entry('w-p', { default: true, name: 'Personal' }), entry('w-work', { name: 'Work' })])
    await switchTo('w-work')
    unread.byProject = new Map([[await createProject({ name: 'Website' }), 2]])
    await switchTo('w-p')
    const r = await render(<Sidebar route={{ view: 'inbox' }} user={user} onSearch={() => {}} />)
    await waitFor(() => !!r.container.querySelector('[data-account-menu] [data-workspace-updates]'), 'the dot')
    await click(r.container.querySelector('[data-account-menu]')!)
    await waitFor(() => !!document.querySelector('[data-workspace-item="w-work"] [data-menu-marker]'), 'the marked workspace')
    expect(document.querySelector('[data-workspace-item="w-p"] [data-menu-marker]')).toBeNull()
    await r.unmount()
  })

  it('Rail: the picture alone, named by the workspace', async () => {
    await storeWorkspaces([entry('w-p', { default: true, name: 'Personal' }), entry('w-work', { name: 'Work', icon: 'briefcase', color: '#3b82f6' })])
    await switchTo('w-work')
    const r = await render(<Sidebar route={{ view: 'inbox' }} user={user} onSearch={() => {}} collapsed />)
    await waitFor(() => r.container.querySelector('[data-sidebar-header] [role="img"]')?.getAttribute('aria-label') === 'Work')
    expect(r.container.querySelector('[data-sidebar-header] [data-workspace-mark="icon"]')).not.toBeNull()
    expect(r.container.querySelector('[data-sidebar-header] [data-workspace-name]')).toBeNull()
    await r.unmount()
  })

  it('switching shows the other workspace\'s projects, and the choice stays on the device', async () => {
    await storeWorkspaces([entry('w-p', { default: true, name: 'Personal' }), entry('w-work', { name: 'Work' })])
    await createProject({ name: 'Garden' })
    await switchTo('w-work')
    await createProject({ name: 'Website' })
    await switchTo('w-p')
    const r = await render(<Sidebar route={{ view: 'today' }} user={user} onSearch={() => {}} />)
    await waitFor(() => r.container.textContent!.includes('Garden'))
    expect(r.container.textContent).not.toContain('Website')
    await click(r.container.querySelector('[data-account-menu]')!)
    await waitFor(() => !!document.querySelector('[data-workspace-item="w-work"]'))
    await click(document.querySelector('[data-workspace-item="w-work"]')!)
    await waitFor(() => r.container.textContent!.includes('Website'))
    expect([...r.container.querySelectorAll('[data-project-id]')].some((node) => node.textContent?.includes('Garden'))).toBe(false)
    expect(await getMeta(CURRENT_WORKSPACE_KEY, '')).toBe('w-work')
    await r.unmount()
  })

  it('a project view is left for the Inbox; Today stays Today', () => {
    expect(routeAfterSwitch({ view: 'project', id: 'p1' })).toEqual({ view: 'inbox' })
    expect(routeAfterSwitch({ view: 'today' })).toEqual({ view: 'today' })
  })
})

describe('palette commands', () => {
  it('lists Switch to workspace for every other workspace and New workspace, without keys', () => {
    const list = [entry('w-p', { default: true, name: 'Personal' }), entry('w-work', { name: 'Work' })]
    const cmds = commands({ route: { view: 'inbox' }, user, today: '2026-10-22', list: null, filterQuery: null, query: '', vimEnabled: false,
      workspaces: { list, current: 'w-p' }, showShortcuts: () => {}, focusQuickAdd: () => false })
    const sw = cmds.filter((c) => c.id.startsWith('workspace:'))
    expect(sw.map((c) => c.label)).toEqual(['Switch to workspace: Work', 'Switch to All workspaces', 'New workspace'])
    expect(sw.every((c) => !c.shortcut)).toBe(true)
  })
})

describe('tasks follow their workspace', () => {
  it('a project-less task created in Work is not in Personal', async () => {
    await storeWorkspaces([entry('w-p', { default: true, name: 'Personal' }), entry('w-work', { name: 'Work' })])
    await switchTo('w-work')
    const id = await createTask({ title: 'Call' })
    expect((await db.tasks.get(id))?.workspace_id).toBe('w-work')
  })
})

// OpenSpec change undo-workspace-move: moving an Inbox task to another workspace is a step of undo history.
describe('moving an Inbox task to another workspace can be undone', () => {
  const list = [entry('w-p', { default: true, name: 'Personal' }), entry('w-work', { name: 'Work' })]
  afterEach(() => hideBulkToast())

  it('the palette command records one step with the Undo toast; undo brings it back', async () => {
    await storeWorkspaces(list)
    await switchTo('w-work')
    const id = await createTask({ title: 'Call the bank' })
    const task = (await db.tasks.get(id))!
    const state = { readOnly: () => false, open: () => {}, toggleComplete: () => {} } as unknown as ListState
    const cmds = commands({ route: { view: 'inbox' }, user, today: '2026-10-22', list: state, task, filterQuery: null, query: '', vimEnabled: false,
      workspaces: { list, current: 'w-work' }, showShortcuts: () => {}, focusQuickAdd: () => false })
    await cmds.find((c) => c.id === 'task:workspace:w-p')!.run()
    expect((await db.tasks.get(id))!.workspace_id ?? null).toBeNull()
    const steps = await db.assistantUndo.toArray()
    expect(steps.map((s) => s.label)).toEqual(['Moved to Personal'])
    expect(bulkToast()?.undoId).toBe(steps[0].id)
    await undoBatch(steps[0].id)
    expect((await db.tasks.get(id))!.workspace_id).toBe('w-work')
  })

  it('the Move action of the quick-add toast records one step too', async () => {
    await storeWorkspaces(list)
    await switchTo('w-work')
    const id = await createTask({ title: 'Call the bank' })
    await offerMoveToWorkspace(id)
    bulkToast()!.action!.run()
    await waitFor(async () => (await db.assistantUndo.count()) === 1, 'one step')
    expect((await db.tasks.get(id))!.workspace_id ?? null).toBeNull()
    const step = (await db.assistantUndo.toArray())[0]
    await waitFor(() => bulkToast()?.undoId === step.id, 'the Undo toast')
    await undoBatch(step.id)
    expect((await db.tasks.get(id))!.workspace_id).toBe('w-work')
  })

  it('a task with a project gets no Move action', async () => {
    await storeWorkspaces(list)
    await switchTo('w-work')
    const p = await createProject({ name: 'Errands' })
    const id = await createTask({ title: 'Call the bank', project_id: p })
    await offerMoveToWorkspace(id)
    expect(bulkToast()).toBeFalsy()
  })
})
