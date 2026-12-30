// Exercise actual list and board taps against a disposable, offline-capable account.
// OPENTODO_BIN=./bin/opentodo node scripts/task-completion-feedback.mjs [output-directory]
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { launch, loadPlaywright, startServer } from './lib/harness.mjs'

const out = process.argv[2] ?? 'shots/completion'
mkdirSync(out, { recursive: true })
const server = await startServer({ env: { OPENTODO_ALLOW_SIGNUP: 'true' } })
const browser = await launch(await loadPlaywright())
const base = server.base
const cases = [
  [390, 'light', 'list'], [390, 'dark', 'board'],
  [1280, 'light', 'list'], [1280, 'dark', 'list'],
  [320, 'light', 'list', 'reduce'], [390, 'dark', 'list', 'none'],
]

try {
  for (const [width, colorScheme, layout, motion = 'full'] of cases) {
    const name = [width, colorScheme, layout, motion].join('-')
    const phone = width < 768
    const context = await browser.newContext({
      viewport: { width, height: phone ? 865 : 800 }, hasTouch: phone, isMobile: phone,
      colorScheme, locale: 'zh-CN', timezoneId: 'Asia/Shanghai',
      reducedMotion: motion === 'reduce' ? 'reduce' : 'no-preference',
    })
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    const post = async (path, data) => {
      const r = await context.request.post(base + '/api/v1/' + path, { data, headers: { Origin: base } })
      assert.ok(r.ok(), path + ' failed with ' + r.status())
      return r.json()
    }
    const tap = async item => phone ? item.tap() : item.click()
    try {
      await post('auth/register', { email: name + '@example.test', name: '测试', password: 'disposable test account' })
      const date = new Date(Date.now() + 8 * 3_600_000).toISOString().slice(0, 10)
      const ids = []
      for (const title of ['浇花', '整理阅读清单', '回邮件', '准备午餐', '散步 20 分钟', '收拾书桌', '计划明天']) {
        const task = await post('tasks', { title, due: { date }, priority: 4 })
        ids.push(task.id)
      }
      await page.goto(base + '/today', { waitUntil: 'domcontentloaded' })
      const row = id => page.locator('[data-task-id="' + id + '"]:visible').first()
      await row(ids[0]).waitFor()
      if (layout === 'board') {
        await tap(page.locator('[data-phone-display-button]'))
        await tap(page.locator('[data-display-layout=board]'))
        await tap(page.locator('[data-display-done]'))
        await page.locator('[data-list-columns]').waitFor()
      }
      if (motion === 'none') await page.evaluate(() => { document.documentElement.dataset.motion = 'none' })
      await page.evaluate(() => {
        window.effects = []
        window.wrongColor = []
        document.addEventListener('animationstart', e => {
          window.effects.push(e.animationName)
          if (e.animationName === 'check-ring' && e.target.hasAttribute('data-check-mark')) {
            const style = getComputedStyle(e.target)
            const accent = getComputedStyle(e.target, '::before').borderTopColor
            if (style.backgroundColor !== accent) window.wrongColor.push([style.backgroundColor, accent])
          }
        })
      })
      // Disconnect only after Listflow's own offline installer has taken control.
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 45000 })
      await page.screenshot({ path: out + '/' + name + '-start.png' })
      await context.setOffline(true)
      for (const [i, id] of ids.slice(0, 6).entries()) {
        // A departing row loses its task id before the check below moves up.
        // Target the next stationary check instead of tapping mid-reflow.
        await page.waitForFunction(() => !document.querySelector('[data-departing]'))
        const fifth = i === 4
        const tick = row(id).locator('button:has([data-check-mark])').first()
        await tick.scrollIntoViewIfNeeded()
        await tap(tick)
        await row(id).waitFor({ state: 'hidden' })
        await page.locator('[data-completion="' + (fifth ? 'five' : 'done') + '"]').waitFor()
        if (i === 0 || fifth) {
          await page.waitForTimeout(fifth ? 360 : 90)
          await page.screenshot({ path: out + '/' + name + (fifth ? '-five' : '-one') + '.png' })
        }
        if (fifth) {
          const undo = page.locator('[data-toast-undo]')
          await undo.waitFor()
          assert.equal(await page.locator('[data-spray] i').count(), 20)
          assert.ok(await page.locator('[data-bulk-toast] [role=status]').textContent())
          const box = await undo.boundingBox()
          assert.ok(box && box.x > 0 && box.x + box.width <= width)
          await tap(undo)
          await row(id).waitFor()
          await page.locator('[data-completion]').waitFor({ state: 'hidden' })
          if (phone && motion === 'full') {
            // Touch Undo can leave a sticky :hover on Android even after focus
            // moves out. The result must clear without another tap.
            await page.locator('[data-bulk-toast]').waitFor({ state: 'hidden' })
          }
          await tap(tick)
          await page.locator('[data-completion=done]').waitFor()
          await row(id).waitFor({ state: 'hidden' })
        }
      }
      await context.setOffline(false)
      await page.waitForFunction(() => !document.querySelector('[data-departing]'))
      const effects = await page.evaluate(() => window.effects)
      const count = key => effects.filter(name => name === key).length
      assert.equal(count('five-flight'), motion === 'full' ? 20 : 0)
      assert.equal(count('check-ring') > 0, motion === 'full')
      assert.equal(count('check-draw') > 0, motion === 'full')
      assert.doesNotMatch(await page.locator('body').innerText(), /应用的这一部分无法显示|Something went wrong/)
      assert.deepEqual(await page.evaluate(() => window.wrongColor), [])
      assert.deepEqual(errors, [])
      console.log('PASS', name, 'Undo + retry, 6 ticks, fifth bursts', count('five-flight') / 20, 'checks', count('check-draw'))
    } catch (e) {
      await page.screenshot({ path: out + '/' + name + '-error.png' })
      throw e
    } finally { await context.close() }
  }
} finally {
  await browser.close()
  await server.stop()
}
