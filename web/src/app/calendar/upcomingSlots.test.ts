import { describe, expect, it } from 'vitest'
import { addDaysISO, currentDateTime } from '../../lib/dates'
import type { ListGroup } from '../../lib/listGroups'
import { EMPTY_DAY_SLOTS, groupsWithDateSlots } from './UpcomingAgenda'

const TODAY = '2026-10-14'
const group = (key: string, dropDay?: string): ListGroup => ({ key, heading: key, rows: [], ...(dropDay ? { dropDay } : {}) })
const keys = (groups: ListGroup[]) => groupsWithDateSlots(groups, TODAY, currentDateTime()).map((g) => g.key)

describe('the empty days of Upcoming', () => {
  it('a task ten years away adds two weeks of empty days, not thousands', () => {
    const far = '2036-10-14'
    const got = keys([group(far, far)])
    expect(got).toHaveLength(EMPTY_DAY_SLOTS + 1)
    expect(got.at(0)).toBe(addDaysISO(TODAY, 1))
    expect(got.at(-1)).toBe(far)
  })
  it('keeps two groups that share one day, in their order, before the days', () => {
    expect(keys([group('part:morning', TODAY), group('part:evening', TODAY), group('2026-10-16', '2026-10-16')]))
      .toEqual(['part:morning', 'part:evening', '2026-10-15', '2026-10-16'])
  })
  it('puts a day of repeats only, which takes no drop, in its place', () => {
    expect(keys([group('2026-10-15'), group('2026-10-17', '2026-10-17')])).toEqual(['2026-10-15', '2026-10-16', '2026-10-17'])
  })
  it('adds nothing to an empty list', () => expect(keys([])).toEqual([]))
})
