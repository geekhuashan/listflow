// Simplified Chinese quick add (GitHub issue #3288, OpenSpec change quick-add-chinese).
import { beforeEach, describe, expect, it } from 'vitest'
import { parse, type ParseContext } from './parse'
import { loadChinese, segmenterFor } from './segment'
import { activeLanguages, BUNDLED_LANGUAGES, vocabulariesFor } from './vocab'
import { zhNumber } from './zh'

// Friday 9 October 2026, 10:00.
const TODAY = '2026-10-09'
const ctx = (over: Partial<ParseContext> = {}): ParseContext => ({ today: TODAY, now: '10:00', languages: ['zh-CN'], projects: [{ id: 'p-shop', name: '购物' }], dayParts: true, ...over })
const read = (line: string, over: Partial<ParseContext> = {}) => {
  const r = parse(line, ctx(over))
  return { title: r.title, due: r.due, recurrence: r.recurrence, deadline: r.deadline, start: r.start, evening: r.evening, dayPart: r.dayPart, priority: r.priority, projectId: r.projectId }
}

// Module state is reset before each test; the import itself stays cached.
beforeEach(() => loadChinese())

describe('Chinese quick add', () => {
  it('names a phrase that gives both the day and the time once in its chip', () => {
    const due = parse('今晚8点看电影', ctx()).chips.find((c) => c.kind === 'due')
    expect(due?.spans.map((s) => s.text)).toEqual(['今晚8点'])
  })

  it('is a quick-add language without a vocabulary of its own, and its segmenter loads on demand', () => {
    expect(BUNDLED_LANGUAGES).toContain('zh')
    expect(activeLanguages(['zh-CN', 'en-US'])).toEqual(['zh', 'en'])
    expect(vocabulariesFor(['zh-CN']).map((v) => v.code)).toEqual(['en'])
    expect(segmenterFor(['en'])).toBeNull()
    expect(segmenterFor(['zh'])).not.toBeNull()
  })

  it('reads Chinese numerals', () => {
    expect([zhNumber('三'), zhNumber('十'), zhNumber('十五'), zhNumber('二十'), zhNumber('二十五'), zhNumber('两'), zhNumber('15')]).toEqual([3, 10, 15, 20, 25, 2, 15])
  })

  it('reads days, dates and times written without spaces', () => {
    expect(read('明天买牛奶')).toMatchObject({ title: '买牛奶', due: { date: '2026-10-10' } })
    expect(read('买牛奶明天')).toMatchObject({ title: '买牛奶', due: { date: '2026-10-10' } })
    expect(read('后天交报告')).toMatchObject({ title: '交报告', due: { date: '2026-10-11' } })
    expect(read('大后天去银行')).toMatchObject({ title: '去银行', due: { date: '2026-10-12' } })
    expect(read('明天下午3点开会')).toMatchObject({ title: '开会', due: { date: '2026-10-10', time: '15:00' } })
    expect(read('周五上午9点半看牙医')).toMatchObject({ title: '看牙医', due: { date: '2026-10-16', time: '09:30' } })
    expect(read('晚上8点15分给妈妈打电话')).toMatchObject({ title: '给妈妈打电话', due: { date: '2026-10-09', time: '20:15' } })
    expect(read('三点钟见客户')).toMatchObject({ title: '见客户', due: { date: TODAY, time: '15:00' } })
    expect(read('买明天牛奶')).toMatchObject({ title: '买牛奶', due: { date: '2026-10-10' } })
    expect(read('3月5日交房租')).toMatchObject({ title: '交房租', due: { date: '2027-03-05' } })
    expect(read('2027年1月2日续签护照')).toMatchObject({ title: '续签护照', due: { date: '2027-01-02' } })
    expect(read('十月二十号体检')).toMatchObject({ title: '体检', due: { date: '2026-10-20' } })
    expect(read('３天后取快递')).toMatchObject({ title: '取快递', due: { date: '2026-10-12' } })
    expect(read('2小时后回复邮件')).toMatchObject({ title: '回复邮件', due: { date: '2026-10-09', time: '12:00' } })
  })

  it('reads next week and this week in calendar weeks that start on Monday', () => {
    // Friday the 9th: 下周五 is the 16th, 下周一 the 12th, 这周六 the 10th; 这周一 has passed and stays text.
    expect(read('下周五提交')).toMatchObject({ title: '提交', due: { date: '2026-10-16' } })
    expect(read('下周一提交')).toMatchObject({ title: '提交', due: { date: '2026-10-12' } })
    expect(read('这周六爬山')).toMatchObject({ title: '爬山', due: { date: '2026-10-10' } })
    expect(read('这周一的会')).toMatchObject({ title: '这周一的会', due: null })
    expect(read('上周一的会')).toMatchObject({ title: '上周一的会', due: null })
    expect(read('下周整理文件')).toMatchObject({ title: '整理文件', due: { date: '2026-10-12' } })
  })

  it('reads repeats', () => {
    expect(read('每天喝水')).toMatchObject({ title: '喝水', recurrence: 'every day' })
    expect(read('每周一三五跑步')).toMatchObject({ title: '跑步', recurrence: 'every monday, wednesday, friday' })
    expect(read('每个工作日早上9点站会')).toMatchObject({ title: '站会', recurrence: 'every weekday', due: { time: '09:00' } })
    expect(read('每两周打扫车库')).toMatchObject({ title: '打扫车库', recurrence: 'every 2 weeks' })
    expect(read('每月15号付信用卡')).toMatchObject({ title: '付信用卡', recurrence: 'every 15th' })
    expect(read('每年续保险')).toMatchObject({ title: '续保险', recurrence: 'every year' })
  })

  it('reads deadlines, evenings, someday and the attribute tokens', () => {
    expect(read('周五前交方案')).toMatchObject({ title: '交方案', deadline: '2026-10-16', due: null })
    expect(read('截止下周五写完报告')).toMatchObject({ title: '写完报告', deadline: '2026-10-16' })
    expect(read('今晚洗衣服')).toMatchObject({ title: '洗衣服', evening: true, due: { date: TODAY } })
    expect(read('明天下午取包裹')).toMatchObject({ title: '取包裹', dayPart: 'afternoon', due: { date: '2026-10-10' } })
    expect(read('有空的时候学吉他')).toMatchObject({ title: '学吉他', start: 'someday' })
    expect(read('买牛奶 明天 p1 #购物')).toMatchObject({ title: '买牛奶', priority: 1, projectId: 'p-shop', due: { date: '2026-10-10' } })
    expect(read('买牛奶p1')).toMatchObject({ title: '买牛奶', priority: 1 })
  })

  // OpenSpec change visible-add-task. Friday 9 October 2026.
  it.each([
    ['今晚8点看电影', '看电影', TODAY, '20:00'], ['今天晚上八点半看电影', '看电影', TODAY, '20:30'], ['明晚7点吃饭', '吃饭', '2026-10-10', '19:00'],
    ['明早8点开会', '开会', '2026-10-10', '08:00'], ['今早9点站会', '站会', TODAY, '09:00'], ['凌晨12点抢票', '抢票', '2026-10-10', '00:00'],
  ])('reads the hour after a short day word: %s', (line, title, date, time) => {
    expect(read(line)).toMatchObject({ title, due: { date, time } })
  })

  it.each([
    ['下个月5号还信用卡', '还信用卡', '2026-11-05'], ['下月15日交房租', '交房租', '2026-11-15'], ['本月20号体检', '体检', '2026-10-20'],
    ['月底交报表', '交报表', '2026-10-31'], ['下个月底盘点', '盘点', '2026-11-30'], ['明年3月5日续约', '续约', '2027-03-05'],
    ['周末买菜', '买菜', '2026-10-10'], ['这个周末买菜', '买菜', '2026-10-10'], ['下周末聚餐', '聚餐', '2026-10-17'],
  ])('reads a day of a month and a weekend: %s', (line, title, date) => {
    expect(read(line)).toMatchObject({ title, due: { date } })
  })

  it('a weekend on its Sunday is today; 月底前 is a deadline; next month in December is January', () => {
    expect(read('周末买菜', { today: '2026-10-11' })).toMatchObject({ due: { date: '2026-10-11' } })
    expect(read('月底前交报表')).toMatchObject({ title: '交报表', deadline: '2026-10-31', due: null })
    expect(read('下个月5号还信用卡', { today: '2026-12-30' })).toMatchObject({ due: { date: '2027-01-05' } })
  })

  it.each([
    ['每隔一天浇花', '浇花', 'every 2 days'], ['每隔一周开会', '开会', 'every 2 weeks'], ['每月最后一天对账', '对账', 'every last day'], ['每月底对账', '对账', 'every last day'],
    ['每月最后一个工作日发工资', '发工资', 'every last weekday'], ['每月第一个周一例会', '例会', 'every 1st monday'],
  ])('reads a repeat: %s', (line, title, recurrence) => {
    expect(read(line)).toMatchObject({ title, recurrence })
  })

  it('reads a time range, the second time in the same part of the day', () => {
    expect(parse('下午3点到5点开会', ctx())).toMatchObject({ title: '开会', due: { time: '15:00' }, estimateMinutes: 120 })
    expect(parse('上午10点到下午2点培训', ctx())).toMatchObject({ title: '培训', due: { time: '10:00' }, estimateMinutes: 240 })
  })

  it.each(['今晚12点睡觉', '晚上2点看球', '每隔两天浇花', '每周末大扫除', '每月初对账', '周末前交', '下个月31号还款', '本月2号还款', '5号还信用卡', '看《明天会更好》', '读“今天”'])('keeps what it cannot be sure of as text: %s', (line) => {
    expect(read(line)).toMatchObject({ title: line, due: null, recurrence: null, deadline: null })
  })

  it('leaves ordinary words alone', () => {
    expect(read('早一点出门')).toMatchObject({ title: '早一点出门', due: null })
    expect(read('需要3小时')).toMatchObject({ title: '需要3小时', due: null })
    expect(read('"明天"这个词')).toMatchObject({ title: '明天这个词', due: null })
    // Without Chinese among the languages nothing is split.
    expect(read('明天买牛奶', { languages: ['en'] })).toMatchObject({ title: '明天买牛奶', due: null })
  })
})
