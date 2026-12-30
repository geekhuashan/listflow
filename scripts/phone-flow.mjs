// Runs against the isolated harness server with synthetic tasks.
import { launch, loadPlaywright, startServer } from './lib/harness.mjs'
import { seed } from './ux-audit/seed.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const dir = process.argv[2] || 'shots/phone-flow'
fs.mkdirSync(dir, { recursive: true })
const server = await startServer(),
  { base } = server,
  pw = await loadPlaywright(),
  b = await launch(pw)
try {
  const ids = await seed({ base, pw, lang: 'zh' })
  // This tour never queries the seeded assistant. Close its HTTP listener.
  ids.llm.close()
  for (const [width, colorScheme] of [
    [390, 'light'],
    [390, 'dark'],
    [1280, 'light'],
    [1280, 'dark'],
  ]) {
    const ctx = await b.newContext({
      viewport: { width, height: width === 390 ? 868 : 900 },
      colorScheme,
      hasTouch: width === 390,
      isMobile: width === 390,
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
      storageState: ids.storageState,
    })
    await ctx.addInitScript(() => localStorage.setItem('opentodo.lang', 'zh'))
    const p = await ctx.newPage(),
      loc = (s) => p.locator(s).first(),
      wait = (ms = 350) => p.waitForTimeout(ms),
      shot = async (id) => {
        await wait()
        await p.screenshot({ path: dir + '/' + width + '-' + colorScheme + '-' + id + '.png' })
      }
    p.setDefaultTimeout(11000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    const click = async (s) => {
      await loc(s).click()
      await wait(300)
    }
    try {
      await p.goto(base + '/inbox')
      await loc('[data-task-id]').waitFor()
      await wait(800)
      const dismiss = p.getByRole('button', { name: '忽略', exact: true }).first()
      if (await dismiss.isVisible()) await dismiss.click()
      if (await loc('[data-toast-dismiss]').isVisible()) await loc('[data-toast-dismiss]').click()
      await shot('inbox')
      if (width === 1280) {
        await ctx.close()
        continue
      }
      await click('[data-phone-display-button]')
      await shot('display')
      {
        await click('[data-display-layout=board]')
        await click('[data-display-done]')
        await loc('[data-list-columns]').waitFor()
        await shot('inbox-board')
        assert.equal(await loc('[data-add-button]').isVisible(), false)
        await click('[data-phone-display-button]')
        await click('[data-display-layout=list]')
        const grip = await loc('[data-display-grip]').boundingBox()
        await p.mouse.move(grip.x + 80, grip.y + 8)
        await p.mouse.down()
        await p.mouse.move(grip.x + 80, grip.y + 155, { steps: 10 })
        await p.mouse.up()
        await loc('[data-mobile-display-sheet]').waitFor({ state: 'hidden' })
        assert.equal(await loc('[data-list-columns]').isVisible(), true)
        await click('[data-phone-display-button]')
        await click('[data-display-layout=list]')
        await click('[data-display-done]')
        await loc('[data-add-button]').waitFor()
      }
      await click('[data-add-button]')
      await shot('add')
      const input = loc('[data-quick-add-sheet] .quick-add-field')
      const title = colorScheme === 'light' ? '去公园' : '看日出'
      await input.fill('next Monday ' + title + ' !!')
      await shot('priority')
      {
        await click('[data-token-suggestions=priority] [role=option]')
        await input.pressSequentially(' @er')
        await loc('[data-token-suggestions=label]').waitFor()
        await click('[data-token-suggestions=label] [role=option]')
        await input.pressSequentially(' #Wo')
        await loc('[data-token-suggestions=project]').waitFor()
        await click('[data-token-suggestions=project] [role=option]')
        await shot('parsed')

        await click('[data-sheet-send]')
        await shot('added')
        assert.equal(await input.inputValue(), '')
        await click('[data-added-action] button')
        await loc('[data-open-subtask]').waitFor()
        await shot('opened')
        await click('[data-open-subtask]')
        const sub = loc('[data-add-subtask] textarea')
        await sub.fill('带水')
        await shot('subtask-add')
        await sub.press('Enter')
        await wait(480)
        await p.keyboard.press('Escape')
        await wait(1600)
        await shot('subtask')
        const all = await ctx.request.get(base + '/api/v1/tasks')
        const data = await all.json()
        const tasks = data.tasks ?? data.items ?? data
        const task = tasks.find((t) => t.title === title)
        assert.ok(tasks.some((t) => t.title === '带水' && t.parent_id === task.id))

        assert.equal(task.priority, 1)
        assert.ok(task.due.date)
        assert.equal(task.project_id, ids.work)
        assert.ok(task.labels.includes(ids.label))
      }
      await p.goto(base + '/today')
      await loc('[data-task-id]').waitFor()
      await shot('today')
      {
        await click('[data-phone-display-button]')
        await click('[data-display-row=grouping]')

        await p.getByText('优先级', { exact: true }).last().click()
        await wait()
        await click('[data-display-layout=board]')
        await click('[data-display-done]')
        await loc('[data-list-columns]').waitFor()
        await shot('today-board')
        const dots = p.locator('[data-board-dot]')

        assert.ok((await dots.count()) > 1)
        const session = await ctx.newCDPSession(p)
        for (let x = 320; x >= 50; x -= 15) {
          await session.send('Input.dispatchTouchEvent', {
            type: x === 320 ? 'touchStart' : 'touchMove',
            touchPoints: [{ x, y: 436 }],
          })
          await wait(14)
        }
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await wait(550)
        await shot('swiped')
        assert.notEqual(await dots.first().getAttribute('aria-current'), 'true')
        await dots.first().click()
        await wait(600)
        assert.equal(await dots.first().getAttribute('aria-current'), 'true')
        await p.reload()
        await loc('[data-list-columns]').waitFor()
      }
      await p.goto(base + '/upcoming')
      const week = loc('[data-week-strip]')
      await week.waitFor()
      await shot('week')
      const start = await loc('[data-week-day]').getAttribute('data-week-day')
      const rect = await week.boundingBox()
      const touch = await ctx.newCDPSession(p)
      const y = Math.round(rect.y + rect.height / 2)
      for (let x = 310; x >= 80; x -= 15) {
        await touch.send('Input.dispatchTouchEvent', {
          type: x === 310 ? 'touchStart' : 'touchMove', touchPoints: [{ x, y }],
        })
        await wait(16)
      }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await wait(650)
      await shot('next-week')
      const next = await loc('[data-week-day]').getAttribute('data-week-day')
      assert.equal(Date.parse(next) - Date.parse(start), 7 * 86400000)
      await p.locator('[data-week-navigation]').getByRole('button', { name: '今天', exact: true }).click()
      assert.equal(await loc('[data-week-day]').getAttribute('data-week-day'), start)
      await p.goto(base + '/projects')
      await loc('[data-phone-projects]').waitFor()
      await shot('browse')
      await p.goto(base + '/project/' + ids.home)
      await loc('[data-task-id]').waitFor()
      await wait()
      await click('[data-task-id] [data-row-open], [data-phone-row]')
      await shot('detail')
      await loc('[data-phone-screen=task]').waitFor()
      assert.deepEqual(errors, [])
      console.log('passed', width, colorScheme)
    } catch (e) {
      await shot('error')
      console.log((await loc('body').innerText()).slice(-370))
      throw e
    }
    await ctx.close()
  }
} finally {
  await b.close()
  await server.stop()
}
