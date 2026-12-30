// Simplified Chinese for quick add (GitHub issue #3288, OpenSpec change quick-add-chinese).
// Chinese is written without spaces, so the whitespace tokenizer sees "明天下午3点买牛奶" as one
// word. This segmenter, loaded only for people who read Chinese, splits such a word into the
// date, time and repeat phrases it knows and the plain text around them. Each phrase becomes
// one or more tokens whose `norm` is the English the grammar already reads ("明天" → "tomorrow",
// "每周一" → "every monday", "下周五" → its date), with the span of the Chinese words, so the
// chips and the title work as for any other language.
import { addDaysISO } from '../dateParts'
import type { Token } from './tokenize'
import { normalize } from './vocab'

export interface SegmentContext {
  /** The logical today, YYYY-MM-DD. */
  today: string
}

const CJK = /[\u3400-\u9fff\uf900-\ufaff]/
const DIGIT = '[零〇一二两三四五六七八九]'
/** A number: Arabic digits, or Chinese numerals up to 99 ("十五", "二十", "两"). */
const N = `(\\d{1,4}|${DIGIT}?十${DIGIT}?|${DIGIT})`
const WEEK = '(?:周|星期|礼拜)'
const DAY = '[一二三四五六日天]'
const WEEKDAYS: Record<string, string> = { 一: 'monday', 二: 'tuesday', 三: 'wednesday', 四: 'thursday', 五: 'friday', 六: 'saturday', 日: 'sunday', 天: 'sunday' }
const UNITS: Record<string, string> = { 天: 'day', 日: 'day', 周: 'week', 星期: 'week', 礼拜: 'week', 月: 'month', 年: 'year', 小时: 'hour', 钟头: 'hour', 分钟: 'minute' }
const PM = new Set(['下午', '晚上', '傍晚'])
const NIGHT = new Set(['晚上', '傍晚'])
/** "3点", "9点半", "8点15分", "15:30": the hour, then half, quarter, three quarters or minutes. */
const CLOCK = `${N}(?:[点點时時]钟?(?:(半)|(一刻)|(三刻)|${N}分?)?|[:：](\\d{2}))`

const DIGITS: Record<string, number> = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }

/** "15", "十五", "二十", "两" → the number. */
export function zhNumber(s: string): number {
  if (/^\d+$/.test(s)) return Number(s)
  const ten = s.indexOf('十')
  if (ten < 0) return DIGITS[s] ?? NaN
  const tens = ten === 0 ? 1 : DIGITS[s[0]]
  const ones = ten === s.length - 1 ? 0 : DIGITS[s[ten + 1]]
  return tens * 10 + ones
}

const pad = (n: number) => String(n).padStart(2, '0')
const plural = (n: number, unit: string) => (n === 1 ? unit : `${unit}s`)
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`

/** Monday = 0 … Sunday = 6. */
function weekdayIndex(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7
}

/** The date of weekday `day` (0 = Monday) in the week `weeks` after this one; Chinese weeks start on Monday. */
function weekDate(today: string, weeks: number, day: number): string {
  return addDaysISO(today, weeks * 7 - weekdayIndex(today) + day)
}

/** "3月5日": this year's date, next year's once it has passed. */
function monthDay(today: string, month: number, day: number, year?: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  const y = year ?? Number(today.slice(0, 4))
  const iso = `${y}-${pad(month)}-${pad(day)}`
  return year === undefined && iso < today ? `${y + 1}-${pad(month)}-${pad(day)}` : iso
}

/** Day `day` of the month `months` after today's ("下个月5号"); without a day the last one ("月底"). Null when the month has no such day. */
function dayOfMonth(today: string, months: number, day?: number): string | null {
  const [y, m] = today.split('-').map(Number)
  const last = new Date(Date.UTC(y, m + months, 0))
  const n = day ?? last.getUTCDate()
  return n >= 1 && n <= last.getUTCDate() ? `${last.getUTCFullYear()}-${pad(last.getUTCMonth() + 1)}-${pad(n)}` : null
}

/** "下下周", "下个月" → 2, 1; "这周", "本月" or nothing → 0. */
const ahead = (word: string | undefined) => (word?.startsWith('下下') ? 2 : word?.startsWith('下') ? 1 : 0)

/**
 * The time of a CLOCK match (its six groups) after a part of the day, as HH:MM. Null when
 * the words do not say which hour: "晚上12点" and "晚上2点" are past midnight, on another day.
 */
function clock(part: string | undefined, g: readonly (string | undefined)[]): string | null {
  let h = zhNumber(g[0]!)
  const min = g[1] ? 30 : g[2] ? 15 : g[3] ? 45 : g[4] ? zhNumber(g[4]) : g[5] ? Number(g[5]) : 0
  if (part && NIGHT.has(part) && (h < 5 || h === 12)) return null
  if (part && PM.has(part) && h < 12) h += 12
  else if (part === '凌晨' && h === 12) h = 0
  // A bare 1 to 6 o'clock is the afternoon, as people say it ("三点开会").
  else if (!part && h >= 1 && h <= 6) h += 12
  else if (part === '中午' && h <= 3) h += 12
  return h <= 23 && min <= 59 ? `${pad(h)}:${pad(min)}` : null
}

/** What a phrase reads as: English words for the grammar, and whether "前" after it makes it the deadline. */
interface Phrase { words: string[]; date?: true }
type Rule = { re: RegExp; read: (m: RegExpExecArray, ctx: SegmentContext) => Phrase | null }

const rule = (source: string, read: Rule['read']): Rule => ({ re: new RegExp(source, 'y'), read })
/** Words kept as text: "上周一" is last Monday, never a coming one. */
const keep: Phrase = { words: [] }

// In order: the longest phrases first.
const RULES: Rule[] = [
  rule(`上个?${WEEK}${DAY}?|上个?月|去年|昨天|前天`, () => keep),
  // A title someone else wrote: 《明天会更好》, “今天”.
  rule(`《[^》]*》|“[^”]*”|「[^」]*」|『[^』]*』`, () => keep),
  // Repeats.
  rule(`每个?月(?:的)?(?:最后一?天|底)`, () => ({ words: ['every', 'last', 'day'] })),
  rule(`每个?月(?:的)?最后一?个?工作日`, () => ({ words: ['every', 'last', 'weekday'] })),
  rule(`每个?月(?:的)?(?:第([一二三四])|最后一?)个?${WEEK}(${DAY})`, (m) => ({ words: ['every', m[1] ? ordinal(zhNumber(m[1])) : 'last', WEEKDAYS[m[2]]] })),
  // "每隔一天" is every other day; "每隔两天" is two days or three, depending on who says it. Which day "每周末" or "每月初" means is open too.
  rule(`每隔一?个?(天|日|周|星期|礼拜|月|年)`, (m) => ({ words: ['every', '2', plural(2, UNITS[m[1]])] })),
  rule(`每隔${N}个?(?:天|日|周|星期|礼拜|月|年)|每个?(?:周末|月初|月中|年初|年底)|每个?月(?:的)?(?:第|最后)`, () => keep),
  rule(`每个?工作日|工作日`, () => ({ words: ['every', 'weekday'] })),
  rule(`每${WEEK}(${DAY}(?:[、,，和及与]?${WEEK}?${DAY})*)`, (m) => ({
    words: ['every', ...[...m[1].replace(/[^一二三四五六日天]/g, '')].flatMap((d, i) => (i ? ['and', WEEKDAYS[d]] : [WEEKDAYS[d]]))],
  })),
  rule(`每个?月${N}[日号]`, (m) => {
    const n = zhNumber(m[1])
    return n >= 1 && n <= 31 ? { words: ['every', ordinal(n)] } : null
  }),
  rule(`每${N}个?(天|日|周|星期|礼拜|月|年)`, (m) => {
    const n = zhNumber(m[1])
    return n >= 1 ? { words: ['every', String(n), plural(n, UNITS[m[2]])] } : null
  }),
  rule(`每(?:一)?个?(天|日|周|星期|礼拜|月|年)`, (m) => ({ words: ['every', UNITS[m[1]]] })),
  // Dates.
  rule(`(?:(\\d{4}|今|明|后)年)?${N}月${N}[日号]`, (m, ctx) => {
    const said = m[1] && ('今明后'.includes(m[1]) ? Number(ctx.today.slice(0, 4)) + '今明后'.indexOf(m[1]) : Number(m[1]))
    const iso = monthDay(ctx.today, zhNumber(m[2]), zhNumber(m[3]), said || undefined)
    return iso ? { words: [iso], date: true } : null
  }),
  // "下个月5号", "本月20日", and the month's last day: "月底", "下个月底".
  rule(`(下下个?|下个?|这个?|本)月(?:${N}[日号]|底)`, (m, ctx) => {
    const iso = dayOfMonth(ctx.today, ahead(m[1]), m[2] ? zhNumber(m[2]) : undefined)
    return iso && iso >= ctx.today ? { words: [iso], date: true } : keep
  }),
  rule(`月底`, (_m, ctx) => ({ words: [dayOfMonth(ctx.today, 0)!], date: true })),
  // The weekend starts on Saturday; on a Sunday, this one is today. "周末前" could be Friday or Saturday.
  rule(`(?:下下个?|下个?|这个?|本)?${WEEK}末(?:之|以)?前`, () => keep),
  rule(`(下下个?|下个?|这个?|本)?${WEEK}末`, (m, ctx) => {
    const iso = weekDate(ctx.today, ahead(m[1]), 5)
    return { words: [iso < ctx.today ? ctx.today : iso], date: true }
  }),
  rule(`(下下|下个?|这个?|本)?${WEEK}(${DAY})`, (m, ctx) => {
    const day = WEEKDAYS[m[2]]
    if (!m[1]) return { words: [day], date: true }
    const iso = weekDate(ctx.today, ahead(m[1]), Object.values(WEEKDAYS).indexOf(day))
    // This week's day that has passed reads as text, never as a date behind today.
    return iso < ctx.today ? keep : { words: [iso], date: true }
  }),
  // "今晚8点", "明早8点": the short word names the day and which half of it the hour is in.
  rule(`(今|明|后)(?:天|日)?(早|晚)上?${CLOCK}`, (m) => {
    const time = clock(m[2] === '晚' ? '晚上' : '早上', m.slice(3))
    if (!time) return keep
    const day = m[1] === '今' ? [m[2] === '晚' ? 'tonight' : 'today'] : m[1] === '明' ? ['tomorrow'] : ['day', 'after', 'tomorrow']
    return { words: [...day, time] }
  }),
  rule(`今晚|今天晚上|今夜`, () => ({ words: ['tonight'] })),
  rule(`(?:今早|今天(?:上午|早上|早晨))(?!${N})`, () => ({ words: ['this', 'morning'] })),
  rule(`今天下午(?!${N})`, () => ({ words: ['this', 'afternoon'] })),
  rule(`大后天`, (_m, ctx) => ({ words: [addDaysISO(ctx.today, 3)], date: true })),
  rule(`后天`, () => ({ words: ['day', 'after', 'tomorrow'], date: true })),
  rule(`明天|明日|明儿`, () => ({ words: ['tomorrow'], date: true })),
  rule(`今天|今日`, () => ({ words: ['today'], date: true })),
  rule(`下${WEEK}`, () => ({ words: ['next', 'week'], date: true })),
  rule(`下个?月`, () => ({ words: ['next', 'month'], date: true })),
  rule(`(?:本|这个?)(?:周|星期|礼拜)`, () => ({ words: ['this', 'week'] })),
  rule(`(?:本|这个)月`, () => ({ words: ['this', 'month'] })),
  // "in 3 days", "in half an hour".
  rule(`半个?(?:小时|钟头)(?:之|以)?后`, () => ({ words: ['in', '30', 'minutes'] })),
  rule(`${N}个?(天|周|星期|礼拜|月|小时|钟头|分钟)(?:之|以)?后`, (m) => {
    const n = zhNumber(m[1])
    return n >= 1 ? { words: ['in', String(n), plural(n, UNITS[m[2]])] } : null
  }),
  // Times: "下午3点", "9点半", "晚上8点15分", "中午", and a range, "下午3点到5点".
  rule(`(上午|早上|早晨|中午|下午|晚上|傍晚|凌晨)?${CLOCK}(?:[到至~～—-](上午|早上|早晨|中午|下午|晚上|傍晚|凌晨)?${CLOCK})?`, (m) => {
    // "一点" alone is mostly "a little" ("早一点"): a time only with a part of the day or minutes.
    if (!m[1] && m[2] === '一' && !m.slice(3, 8).some(Boolean)) return null
    const from = clock(m[1], m.slice(2, 8))
    if (!from) return m[1] ? keep : null
    if (!m[9]) return { words: [from] }
    const to = clock(m[8] ?? m[1], m.slice(9, 15))
    return to && to > from ? { words: [`${from}-${to}`] } : keep
  }),
  rule(`中午`, () => ({ words: ['noon'] })),
  rule(`上午|早上|早晨`, () => ({ words: ['morning'] })),
  rule(`下午`, () => ({ words: ['afternoon'] })),
  rule(`晚上|傍晚`, () => ({ words: ['evening'] })),
  // Deadline and someday.
  rule(`截止(?:日期|时间|到)?[:：]?`, () => ({ words: ['deadline'] })),
  rule(`某天|改天|有空(?:的时候|时)?`, () => ({ words: ['someday'] })),
]
const BEFORE = /(?:之|以)?前/y

/** Full-width digits and colon as ASCII, one character for one, so positions stay the same. */
function halfWidth(s: string): string {
  return s.replace(/[０-９：]/g, (c) => (c === '：' ? ':' : String.fromCharCode(c.charCodeAt(0) - 0xfee0)))
}

/**
 * Split every token that holds Chinese into its phrases and plain runs (design D1). Tokens
 * without Chinese, quoted ones and attribute tokens (#project, @label, &person, ~energy) are kept as they are.
 */
export function segmentChinese(tokens: readonly Token[], ctx: SegmentContext): Token[] {
  const out: Token[] = []
  for (const token of tokens) {
    if (token.quoted || /^[#@&~]/.test(token.text) || !CJK.test(token.text)) {
      out.push(token)
      continue
    }
    out.push(...segmentWord(token, ctx))
  }
  return out
}

function segmentWord(token: Token, ctx: SegmentContext): Token[] {
  const text = halfWidth(token.text)
  const out: Token[] = []
  let run = -1
  const flushRun = (end: number) => {
    if (run < 0) return
    // Chinese and Latin runs are separate words ("买牛奶p1" keeps p1 a priority).
    let from = run
    for (let k = run + 1; k <= end; k++) {
      if (k === end || CJK.test(text[k]) !== CJK.test(text[from])) {
        const raw = token.text.slice(from, k)
        out.push({ text: raw, norm: normalize(raw), start: token.start + from, end: token.start + k, quoted: false })
        from = k
      }
    }
    run = -1
  }
  let i = 0
  while (i < text.length) {
    let hit: { end: number; phrase: Phrase } | null = null
    for (const r of RULES) {
      r.re.lastIndex = i
      const m = r.re.exec(text)
      if (!m || m[0].length === 0) continue
      const phrase = r.read(m, ctx)
      if (phrase) { hit = { end: i + m[0].length, phrase }; break }
    }
    if (!hit || hit.phrase.words.length === 0) {
      if (run < 0) run = i
      i = hit ? hit.end : i + 1
      continue
    }
    flushRun(i)
    let end = hit.end
    const words = [...hit.phrase.words]
    // "周五前", "3月5日之前": by that date, the deadline.
    if (hit.phrase.date) {
      BEFORE.lastIndex = end
      const before = BEFORE.exec(text)
      if (before) { words.unshift('by'); end += before[0].length }
    }
    const start = token.start + i
    const stop = token.start + end
    const raw = token.text.slice(i, end)
    for (const word of words) out.push({ text: raw, norm: word, start, end: stop, quoted: false })
    i = end
  }
  flushRun(text.length)
  return out
}
