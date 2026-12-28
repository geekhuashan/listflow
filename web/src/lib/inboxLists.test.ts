// OpenSpec change inbox-means-unplaced: the Inbox lists open tasks without a
// project; deferred project-less tasks show in Upcoming too.
// The Inbox is a container, as in Todoist (b5ae37e13): a task without a project stays in it, scheduled or not.
import { describe, expect, it } from 'vitest'
import { groupUpcoming, upcomingList } from './dayLists'
import { tasksForView } from './listGroups'
import { qualifies } from './triage'
import type { Task } from './types'
import { inLater } from './views'

const TODAY = '2026-10-14'
let n = 0
function task(over: Partial<Task> = {}): Task {
  n++
  return {
    id: over.id ?? `t${n}`, title: over.title ?? `Task ${n}`, notes: '', project_id: null, section_id: null, parent_id: null, position: n,
    priority: 4, due: null, deadline: null, start: null, labels: [], completed_at: null, deleted_at: null, created_at: n, updated_at: n,
    assignee_id: null, ...over,
  } as Task
}
const inbox = (all: Task[]) => tasksForView({ view: 'inbox' }, all, [], TODAY).map((x) => x.title)

describe('Inbox is the default container (project-organization)', () => {
  it('Task without project: an undated task without a project is in the Inbox', () => {
    expect(inbox([task({ title: 'Call the plumber' })])).toEqual(['Call the plumber'])
  })

  it('Scheduling keeps a task in the Inbox; a project takes it out', () => {
    const t = task({ title: 'Renew passport' })
    expect(inbox([t])).toEqual(['Renew passport'])
    expect(inbox([{ ...t, due: { date: '2026-10-16' } }])).toEqual(['Renew passport'])
    expect(inbox([{ ...t, project_id: 'p1' }])).toEqual([])
  })

  it('Clearing the date leaves it there', () => {
    const t = task({ title: 'Renew passport', due: { date: '2026-10-16' } })
    expect(inbox([t])).toEqual(['Renew passport'])
    expect(inbox([{ ...t, due: null }])).toEqual(['Renew passport'])
  })

  it('A deadline alone does not schedule', () => {
    expect(inbox([task({ title: 'Tax return', deadline: '2026-11-06' })])).toEqual(['Tax return'])
  })

  it('Someday or a start date, past or future, keeps it in the Inbox', () => {
    expect(inbox([task({ title: 'Parked', start: 'someday' }), task({ title: 'Started', start: '2026-10-01' }), task({ title: 'Deferred', start: '2026-10-21' })])).toEqual(['Parked', 'Started', 'Deferred'])
  })

  it('triage counts the top-level tasks without a project, scheduled ones too', () => {
    const undated = task({ title: 'Undated' })
    const dated = task({ title: 'Dated', due: { date: '2026-10-15' } })
    const child = task({ title: 'Child', parent_id: undated.id })
    const filed = task({ title: 'Filed', project_id: 'p1' })
    expect([undated, dated, child, filed].filter(qualifies).map((x) => x.title)).toEqual(['Undated', 'Dated'])
  })
})

describe('Deferred tasks (start-dates)', () => {
  it('Deferred until next week: in the Inbox, and listed in Upcoming under its start date', () => {
    const t = task({ title: 'Book flights', start: '2026-10-21' })
    expect(inbox([t])).toEqual(['Book flights'])
    const groups = groupUpcoming(upcomingList([t], TODAY), TODAY)
    expect(groups.map((g) => [g.date, g.tasks.map((x) => x.title)])).toEqual([['2026-10-21', ['Book flights']]])
  })

  it('Deferred with a later due date: Upcoming lists it under that date, its project view shows it under Later (#3208)', () => {
    const t = task({ title: 'Quote', project_id: 'p1', due: { date: '2026-10-24' }, start: '2026-10-21' })
    expect(groupUpcoming(upcomingList([t], TODAY), TODAY).map((g) => [g.date, g.tasks.map((x) => x.title)])).toEqual([['2026-10-24', ['Quote']]])
    expect(inLater(t, TODAY)).toBe(true)
  })

  it('a deferred task without a project and with a future due date is listed in Upcoming under its due date', () => {
    const t = task({ title: 'Future due', due: { date: '2026-10-24' }, start: '2026-10-21' })
    const groups = groupUpcoming(upcomingList([t], TODAY), TODAY)
    expect(groups.map((g) => [g.date, g.tasks.map((x) => x.title)])).toEqual([['2026-10-24', ['Future due']]])
  })

  it('a deferred task in a project stays out of Upcoming (its project keeps the Later group)', () => {
    const t = task({ project_id: 'p1', start: '2026-10-21' })
    expect(upcomingList([t], TODAY)).toEqual([])
    expect(inLater(t, TODAY)).toBe(true)
  })

  it('a parked task without a project is in the Inbox, not in Upcoming', () => {
    const t = task({ title: 'Learn to sail', start: 'someday' })
    expect(inbox([t])).toEqual(['Learn to sail'])
    expect(upcomingList([t], TODAY)).toEqual([])
  })
})
