import { afterEach, describe, expect, it } from 'vitest'
import { setPriorityNames } from '../../lib/priority'
import type { ListGroup, ListRow } from '../../lib/listGroups'
import { priorityColumns } from './priorityColumns'

const row = (id: string, priority: number, depth = 0) =>
  ({ task: { id, priority, due: { date: '2026-12-11' } }, depth }) as ListRow
const group = (key: string, ...rows: ListRow[]): ListGroup => ({ key, heading: key, rows })

describe('phone priority columns', () => {
  afterEach(() => setPriorityNames(['', '', '', '']))
  it('puts late tasks before today in their own columns, without changing the list or task dates', () => {
    const late = row('late', 4)
    const list = [group('focus'), group('earlier', late, row('urgent', 1)), group('day:p4', row('now', 4)), group('blocked'), group('waiting'), group('done')]
    const before = JSON.stringify(list)
    const pages = priorityColumns(list, true)
    expect(pages.map(g => g.heading)).toEqual(['focus', 'P1', 'P4', 'blocked', 'waiting', 'done'])
    expect(pages.flatMap(g => g.rows.map(r => r.task.id))).toEqual(['urgent', 'late', 'now'])
    expect(pages[2].rows[0]).toBe(late)
    expect(JSON.stringify(list)).toBe(before)
  })
  it('keeps a tree together, accepts an older missing priority and respects personal names', () => {
    setPriorityNames(['Urgent', '', '', 'Backlog'])
    const pages = priorityColumns([group('earlier', row('parent', 0), row('child', 1, 1))], true)
    expect(pages).toHaveLength(1)
    expect(pages[0]).toMatchObject({ key: 'day:p4', heading: 'Backlog' })
    expect(pages[0].rows).toHaveLength(2)
    expect(priorityColumns([group('p1', row('urgent', 1))], false)[0].heading).toBe('Urgent')
  })
  it('does not regroup an empty board or an Inbox section named Earlier', () => {
    expect(priorityColumns([], true)).toEqual([])
    const sections = [group('earlier', row('abc', 1))]
    expect(priorityColumns(sections, false)).toBe(sections)
  })
})
