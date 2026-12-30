import { describe, expect, it } from 'vitest'
import { resolveDateTime } from '../../lib/dates'
import { parseLine, quickAddPreview, type QuickAddInput } from './quickAddView'

const projects = [{ id: 'p', name: 'Personal', color: '#64748b' }]
const labels = [{ id: 'l', name: 'weekend' }]
const today = '2026-12-28'
const input: QuickAddInput = {
  line: { text: '', route: '/' }, locked: false, today, projects, labels,
  context: { today, now: '10:12', projects, languages: ['zh', 'en'] },
  dateTime: resolveDateTime({ date_format: 'iso', time_format: '24h', week_start: 'mon' }),
}
const choices = (text: string) => quickAddPreview({ ...input, line: { text, route: '/', caret: text.length } }).suggestions

describe('inline mobile capture', () => {
  it('completes mixed-language input without duplicating the active token', () => {
    let text = 'next Monday 去公园 '
    for (const word of ['!!', '@wee', '#Per']) {
      text += word
      const tool = choices(text)!
      expect(tool.range?.start).toBe(text.length - word.length)
      text = text.slice(0, tool.range!.start) + tool.options[0].insert
    }
    expect(text).toBe('next Monday 去公园 !!1 @weekend #Personal ')
    const result = parseLine({ text, route: '/' }, input.context)
    expect(result).toMatchObject({ title: '去公园', priority: 1, due: { date: '2027-01-04' }, labels: ['weekend'], projectId: 'p' })
  })
  it('leaves punctuation, quotes, finished words and locked drafts alone', () => {
    for (const text of ['wow!!', '"keep !!', 'buy !!1', 'buy !!!', 'a@b']) expect(choices(text)).toBeUndefined()
    expect(quickAddPreview({ ...input, line: { text: 'secret #', route: '/' }, locked: true }).suggestions).toBeUndefined()
  })
})
