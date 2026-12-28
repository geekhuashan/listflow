// @vitest-environment happy-dom
// Scheduling from the Inbox. The Inbox is a container, as in Todoist (b5ae37e13): a task
// without a project stays in it, scheduled or not, so no row is held, dimmed or left out
// of the counts (this replaced OpenSpec change inbox-scheduled-held), and only a project
// takes a task out.
import 'fake-indexeddb/auto'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { currentDateTime } from '../lib/dates'
import { db } from '../lib/db'
import { inboxHolds } from '../lib/inboxHold'
import type { Task } from '../lib/types'
import { movedWhere } from './addedWhere'
import { applyOps, createProject, createTask, resetDeviceId } from '../lib/ops'
import { setCurrentUserId } from '../lib/sharing'
import { undoBatch } from '../lib/undo'
import { flush, render, waitFor } from '../ui/test-utils'
import { runBulk } from './bulk/BulkActions'
import { bulkToast, hideBulkToast } from './bulk/toastStore'
import { resetPanel } from './panel'
import { TaskListView } from './TaskListView'
import { moveWithUndo, parkWithUndo, setDueWithUndo } from './undoable'

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 9, 14, 9, 0)) // Wednesday 14 October 2026
  await db.delete()
  await db.open()
  resetDeviceId()
  resetPanel()
  localStorage.clear()
  await setCurrentUserId('u1')
  history.pushState(null, '', '/')
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  hideBulkToast()
  resetPanel()
})

const rows = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('li[data-task-id]')]
const row = (root: ParentNode, title: string) => rows(root).find((li) => li.querySelector('[data-row-title]')?.textContent === title)
const header = () => document.querySelector('header')?.textContent ?? ''

async function inbox(...titles: string[]) {
  const ids: string[] = []
  for (const title of titles) ids.push(await createTask({ title }))
  const r = await render(<TaskListView route={{ view: 'inbox' }} />)
  await waitFor(() => rows(r.container).length === titles.length, 'the Inbox rows')
  await flush()
  return { ids, r }
}

describe('a task scheduled from the Inbox', () => {
  it('Scheduled from the detail pane: the row stays an ordinary row and still counts, with "Date changed" and Undo', async () => {
    const { ids: [passport], r } = await inbox('Renew passport', 'Call the bank')
    expect(header()).toContain('2 to sort')
    await act(() => setDueWithUndo(passport, { date: '2026-10-16' }))
    await waitFor(() => !!row(r.container, 'Renew passport')?.textContent?.includes('Fri'), 'the date on the row')
    await flush()
    expect(row(r.container, 'Renew passport')!.hasAttribute('data-held')).toBe(false)
    expect(header()).toContain('2 to sort')
    expect(inboxHolds().size).toBe(0)
    const toast = bulkToast()!
    expect(toast.label).toBe('Date changed')
    expect(toast.undoId).toBeTruthy()
    await act(async () => { await undoBatch(toast.undoId!) })
    expect((await db.tasks.get(passport))!.due).toBeNull()
    expect(row(r.container, 'Renew passport')).toBeTruthy()
    await r.unmount()
  })

  it('Back in the Inbox later, the scheduled task is still listed', async () => {
    const { ids: [passport], r } = await inbox('Renew passport', 'Call the bank')
    await act(() => setDueWithUndo(passport, { date: '2026-10-16' }))
    await r.unmount()
    const again = await render(<TaskListView route={{ view: 'inbox' }} />)
    await waitFor(() => rows(again.container).length === 2, 'the Inbox again')
    expect(row(again.container, 'Renew passport')).toBeTruthy()
    await again.unmount()
  })

  it('The last task parked in Someday: no Inbox zero while it has no project', async () => {
    const { ids: [only], r } = await inbox('Renew passport')
    await act(() => parkWithUndo(only))
    await flush()
    expect(row(r.container, 'Renew passport')).toBeTruthy()
    expect(r.container.querySelector('[data-empty-state="inbox"]')).toBeNull()
    await r.unmount()
  })

  it('Changed on another device after scheduling: the row stays and shows the change', async () => {
    const { ids: [passport], r } = await inbox('Renew passport', 'Call the bank')
    await act(() => setDueWithUndo(passport, { date: '2026-10-16' }))
    await flush()
    const ts = Date.now() + 60_000
    await act(() => applyOps([{ id: crypto.randomUUID(), entity: 'task', entityId: passport, field: 'title', value: 'Renew the passport', ts, device: 'phone' }]))
    await waitFor(() => !!row(r.container, 'Renew the passport'), 'the new title')
    expect(rows(r.container).length).toBe(2)
    await r.unmount()
  })

  it('A project takes the task out: its row leaves and it keeps its date', async () => {
    const home = await createProject({ name: 'Home' })
    const { ids: [passport], r } = await inbox('Renew passport', 'Call the bank')
    await act(() => setDueWithUndo(passport, { date: '2026-10-16' }))
    await flush()
    await act(async () => { await moveWithUndo(passport, home, 'Home') })
    await waitFor(() => rows(r.container).length === 1, 'the moved row gone')
    expect(bulkToast()!.label).toBe('Moved to Home')
    const task = (await db.tasks.get(passport))!
    expect(task.project_id).toBe(home)
    expect(task.due).toEqual({ date: '2026-10-16' })
    await r.unmount()
  })

  it('several at once: every row stays and counts, none is held', async () => {
    const { ids, r } = await inbox('Renew passport', 'Call the bank', 'Think about it')
    await act(() => runBulk(ids.slice(0, 2), { kind: 'due', pick: '2026-10-16' }))
    await waitFor(() => rows(r.container).filter((li) => li.textContent?.includes('Fri')).length === 2, 'both dates')
    expect(header()).toContain('3 to sort')
    expect(rows(r.container).filter((li) => li.hasAttribute('data-held')).length).toBe(0)
    expect(rows(r.container).length).toBe(3)
    await r.unmount()
  })

  it('outside the Inbox the offer stays "Date changed" and nothing is held', async () => {
    const id = await createTask({ title: 'Renew passport' })
    await act(() => setDueWithUndo(id, { date: '2026-10-16' }))
    expect(bulkToast()!.label).toBe('Date changed')
    expect(inboxHolds().size).toBe(0)
  })
})

describe('movedWhere: the offer names where the tasks went (inbox-scheduled-held D3)', () => {
  const base = { id: 'a', title: 'x', project_id: null, parent_id: null, due: null, start: null, completed_at: null, deleted_at: null } as unknown as Task
  const today = '2026-10-14'
  const task = (patch: Partial<Task>) => ({ ...base, ...patch }) as Task
  it('one task: Today, Someday, a start date', () => {
    const prefs = currentDateTime()
    expect(movedWhere([task({ due: { date: today } })], today, prefs)).toEqual({ label: 'Moved to Today', view: 'today' })
    expect(movedWhere([task({ start: 'someday' })], today, prefs)).toEqual({ label: 'Moved to Someday', view: 'someday' })
    expect(movedWhere([task({ start: '2026-12-12' })], today, prefs)?.label).toMatch(/^Moved to Upcoming, starts /)
  })
  it('several: one place named, different places counted', () => {
    const prefs = currentDateTime()
    expect(movedWhere([task({ due: { date: today } }), task({ id: 'b', due: { date: today } })], today, prefs)?.label).toBe('2 tasks moved to Today')
    expect(movedWhere([task({ due: { date: today } }), task({ id: 'b', start: 'someday' })], today, prefs)?.label).toBe('2 tasks scheduled')
  })
})
