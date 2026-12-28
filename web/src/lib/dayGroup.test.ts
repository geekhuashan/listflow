// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { dayGroup } from './dayGroup'

const root = document.createElement('div')
root.innerHTML = '<ul data-group="part:morning"></ul><ul data-group="2026-12-30"></ul><ul data-group="2027-02-03"></ul>'
const at = (date: string) => dayGroup(root, date)?.dataset.group ?? null

describe('the group Upcoming scrolls to for a day', () => {
  it('is the day itself when it is listed', () => expect(at('2026-12-30')).toBe('2026-12-30'))
  it('is the next listed day past the two weeks of empty days, over the year\'s end', () => expect(at('2027-01-10')).toBe('2027-02-03'))
  it('is none after the last listed day, or before the list is drawn', () => {
    expect(at('2027-02-04')).toBeNull()
    expect(dayGroup(null, '2026-12-30')).toBeNull()
  })
})
