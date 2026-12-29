// Run only against a private, empty harness. No credentials or tasks from a real account.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { launch, loadPlaywright, startServer } from './lib/harness.mjs'

const folder = process.argv[2] ?? 'shots/phone-task-cards'
fs.mkdirSync(folder, { recursive: true })
const server = await startServer()
const pw = await loadPlaywright()
const browser = await launch(pw)
const base = server.base
const timezoneId = 'Asia/Shanghai'
const date = days => new Date(Date.now() + 8 * 3600_000 - days * 86400_000).toISOString().slice(0, 10)

// Hold the display controls across the first tap. A delayed chunk must not
// hide the cards, eat the request or mount a second copy of the sheet.
async function coldOpen(storageState) {
  const ctx = await browser.newContext({
    storageState, timezoneId, viewport: { width: 390, height: 868 },
    isMobile: true, hasTouch: true, serviceWorkers: 'block',
  })
  const p = await ctx.newPage()
  p.setDefaultTimeout(12000)
  let release
  const waiting = new Promise(resolve => { release = resolve })
  const displayChunk = /\/assets\/MobileDisplaySheet-[^/]+\.js$/
  const requested = p.waitForRequest(displayChunk)
  try {
    await p.route(displayChunk, async route => { await waiting; await route.continue() })
    await p.goto(base + '/today', { waitUntil: 'domcontentloaded' })
    await p.locator('[data-phone-row]').first().waitFor()
    await p.locator('[data-phone-display-button]').tap()
    await requested
    assert.equal(await p.locator('[data-phone-row]:visible').count(), 3)
    assert.equal(await p.locator('aside[data-sidebar] [data-sidebar-item]').count(), 0)
    const start = Date.now()
    release()
    await p.locator('[data-display-layout=board]').waitFor()
    console.log('Cold display after network released (ms)', Date.now() - start)
    assert.equal(await p.locator('[data-mobile-display-sheet]').count(), 1)
    await p.locator('[data-display-layout=board]').tap()
    await p.locator('[data-display-done]').tap()
    await p.locator('[data-list-columns]').waitFor()
    // The same session can switch to the tablet rail, then desktop.
    await p.setViewportSize({ width: 960, height: 820 })
    await p.locator('[data-rail-menu]').tap()
    await p.locator('aside[data-sidebar]:not([inert]) [data-sidebar-item]').first().waitFor()
    await p.keyboard.press('Escape')
    await p.locator('aside[data-sidebar][inert]').waitFor({ state: 'attached' })
    await p.setViewportSize({ width: 1280, height: 900 })
    await p.locator('aside[data-sidebar]:not([inert]) [data-sidebar-item]').first().waitFor()
    await p.setViewportSize({ width: 390, height: 868 })
    await p.locator('[data-list-columns]').waitFor()
    assert.equal(await p.locator('aside[data-sidebar] [data-sidebar-item]').count(), 0)
  } finally {
    release()
    await ctx.close()
  }
}

try {
  const session = await browser.newContext()
  const post = async (path, body) => {
    const response = await session.request.post(base + '/api/v1/' + path, { headers: { Origin: base }, data: body })
    assert.ok(response.ok(), path + ' failed with ' + response.status())
    return response.json()
  }
  await post('auth/register', { email: 'cards@example.test', password: 'throwaway fictional account', name: 'Card checks' })
  const spaces = await session.request.get(base + '/api/v1/workspaces')
  const workspace = (await spaces.json()).workspaces.find(w => w.default)
  const feature = await session.request.patch(base + '/api/v1/workspaces/' + workspace.id, {
    headers: { Origin: base }, data: { features: { ...workspace.features, habits: true } },
  })
  assert.ok(feature.ok(), 'Enable Habits for this test workspace')
  const work = await post('projects', { name: '💼 Work' })
  const testing = await post('projects', { name: '🧪 可靠性', parent_id: work.id })
  const late = [
    ['Release checklist 手册', 17, testing.id],
    ['确认移动端排版', 11],
    ['同步验收', 5],
  ]
  const ids = []
  for (const [title, days, project_id] of late) {
    const task = await post('tasks', { title, due: { date: date(days) }, priority: 4, project_id })
    ids.push(task.id)
  }
  const ordinary = await post('projects', { name: '项目卡片' })
  for (const title of ['跟进需求', 'Check the long project title wraps correctly · 较长的一条任务，窄屏也能阅读', '收尾']) {
    await post('tasks', { title, project_id: ordinary.id })
  }
  const storageState = await session.storageState()
  await coldOpen(storageState)
  for (const [width, height, colorScheme] of [[390, 868, 'light'], [390, 868, 'dark'], [320, 720, 'light'], [430, 932, 'light']]) {
    const ctx = await browser.newContext({ storageState, locale: 'en-US', timezoneId, viewport: { width, height }, isMobile: true, hasTouch: true, colorScheme })
    const p = await ctx.newPage()
    const errors = []
    p.on('pageerror', err => errors.push(err.message))
    p.setDefaultTimeout(12000)
    const shot = async id => {
      await p.waitForTimeout(300)
      await p.screenshot({ path: folder + '/' + width + '-' + colorScheme + '-' + id + '.png' })
    }
    const click = async selector => {
      await p.locator(selector).first().click()
      await p.waitForTimeout(250)
    }
    const check = async (selector, board) => {
      const rows = p.locator(selector)
      await rows.nth(2).waitFor()
      const cards = await rows.evaluateAll(nodes => nodes.map(el => {
        const { left, top, width, height, bottom, right } = el.getBoundingClientRect()
        const style = getComputedStyle(el)
        const paint = document.createElement('canvas').getContext('2d')
        paint.fillStyle = style.backgroundColor
        paint.fillRect(0, 0, 1, 1)
        const destination = el.querySelector('[data-project], [data-fact="project"], [data-fact="inbox"]')
        const date = el.querySelector('[data-date], [data-fact="due"]')
        return {
          id: el.getAttribute('data-task-id'), left, top, width, height, bottom, right,
          radius: parseFloat(style.borderRadius), bg: Array.from(paint.getImageData(0, 0, 1, 1).data),
          destination: destination?.textContent, end: destination?.getBoundingClientRect().right,
          dateEnd: date?.getBoundingClientRect().right, overflow: el.scrollWidth - el.clientWidth,
        }
      }))
      console.log(width, colorScheme, board ? 'board' : 'list', JSON.stringify(cards))
      assert.deepEqual(cards.map(c => c.id).sort(), [...ids].sort())
      assert.ok(cards.some(c => c.destination?.includes('Work / 🧪 可靠性')))
      assert.equal(cards.filter(c => c.destination === 'Inbox').length, 2)
      for (const [i, card] of cards.entries()) {
        if (colorScheme === 'light') assert.deepEqual(card.bg, [255, 255, 255, 255])
        else assert.ok(card.bg[0] < 100 && card.bg[3] === 255)
        assert.ok(card.radius >= 9 && card.radius <= 13)
        assert.ok(card.left >= 14 && card.right <= width - 14 && card.overflow <= 1)
        assert.ok(card.right - card.end < 21 && card.dateEnd < card.end)
        if (i) assert.ok(Math.abs(card.top - cards[i - 1].bottom - 8) < 1)
      }
    }
    try {
      await p.goto(base + '/today')
      await p.locator('[data-phone-row]').first().waitFor()
      await p.waitForTimeout(600)
      for (const btn of [p.getByRole('button', { name: 'Dismiss', exact: true }).first(), p.locator('[data-toast-dismiss]').first()]) {
        if (await btn.isVisible()) await btn.click()
      }
      await shot('list')
      assert.equal(await p.locator('aside[data-sidebar] [data-sidebar-item]').count(), 0)
      assert.equal(await p.locator('[data-phone-display-button] [data-icon="list-box"]').count(), 1)
      await check('[data-phone-list-body] [data-phone-row]', false)
      await click('[data-phone-display-button]')
      await click('[data-display-row=grouping]')
      await p.getByText('Priority', { exact: true }).last().click()
      await p.waitForTimeout(250)
      await click('[data-display-layout=board]')
      await click('[data-display-done]')
      await p.locator('[data-column="day:p4"]').waitFor()
      await shot('board')
      assert.equal(await p.locator('[data-phone-display-button] [data-icon="board-box"]').count(), 1)
      const page = p.locator('[data-column="day:p4"]')
      assert.equal(await page.locator('[data-group-label]').innerText(), 'P4')
      assert.equal((await page.locator('[data-group-count]').innerText()).split('\n')[0], '3')
      assert.equal(await p.locator('[data-column="earlier"]').count(), 0)
      await check('[data-list-columns] [data-row-shape=card]', true)
      const add = page.locator('[data-column-add]')
      assert.ok(await add.isVisible())
      await page.locator('[data-group-header] button').first().click()
      await p.waitForTimeout(350)
      assert.equal(await page.locator('[data-row-shape=card]:visible').count(), 0)
      await page.locator('[data-group-header] button').first().click()
      await page.locator('[data-row-shape=card]').nth(2).waitFor()
      // A second column makes a return to the first page distinguishable from
      // a return to the task. Add it only on the final viewport of this run.
      if (width === 430) {
        await post('tasks', { title: 'Release today', due: { date: date(0) }, priority: 1 })
        const dots = p.locator('[data-board-dot]')
        await dots.nth(1).waitFor()
        await dots.nth(1).tap()
        await p.locator('[data-board-dot]:nth-child(2)[aria-current=true]').waitFor()
        const expectPriorityFour = async () => {
          await p.locator('[data-board-dot]:nth-child(2)[aria-current=true]').waitFor()
          await p.waitForFunction(() => {
            const box = document.querySelector('[data-column="day:p4"]')?.getBoundingClientRect()
            return box && Math.abs(box.left + box.width / 2 - innerWidth / 2) < 2
          })
        }
        for (const systemBack of [false, true]) {
          // The first card's breadcrumb links to its project. System Back
          // restores Today from that card. The second card links to Today.
          await page.locator(`[data-task-id="${ids[systemBack ? 0 : 1]}"] [data-row-open]`).tap()
          await p.locator('[data-phone-screen=task]').waitFor()
          if (systemBack) await p.goBack()
          else await p.locator('[data-page-back][data-crumb=origin]').tap()
          await expectPriorityFour()
        }
        // The Habits row sits above both columns. Returning must not select
        // the first one just because no task was opened.
        await post('tasks', { title: 'Morning walk', due: { date: date(0) }, recurrence: 'every day', habit: true, project_id: testing.id })
        await p.locator('[data-habits-row]').waitFor()
        for (const systemBack of [false, true]) {
          await expectPriorityFour()
          await p.locator('[data-habits-row]').tap()
          await p.locator('[data-phone-habits]').waitFor()
          if (systemBack) await p.goBack()
          else await p.locator('[data-page-back][aria-label="Today"]').tap()
          await expectPriorityFour()
          await shot(systemBack ? 'habits-system-back' : 'habits-back')
        }
      }
      await page.locator('[data-row-open]').first().click()
      await p.locator('[data-phone-screen=task]').waitFor()
      await p.goto(base + '/project/' + ordinary.id)
      const project = p.locator('[data-phone-list=project] [data-phone-row]')
      await project.nth(2).waitFor()
      await shot('project')
      const measureProject = () => project.evaluateAll(rows => rows.map(el => {
        const b = el.getBoundingClientRect()
        const bg = getComputedStyle(el).backgroundColor
        const list = el.closest('[data-phone-list]')
        return {
          top: b.top, bottom: b.bottom, right: b.right, left: b.left,
          rounded: parseFloat(getComputedStyle(el).borderRadius) >= 9,
          contrast: bg !== getComputedStyle(list).backgroundColor,
          overflow: el.scrollWidth - el.clientWidth,
        }
      }))
      const projectCards = await measureProject()
      assert.equal(projectCards.length, 3)
      for (const [i, c] of projectCards.entries()) {
        assert.ok(c.contrast && c.rounded && c.overflow <= 1)
        assert.ok(c.left >= 14 && c.left <= 23 && Math.abs(width - c.right - c.left) < 1)
        if (i) assert.ok(Math.abs(c.top - projectCards[i - 1].bottom - 8) < 1)
      }
      if (width === 430) {
        await project.nth(1).locator('[data-phone-check]').click()
        await project.nth(2).waitFor({ state: 'detached' })
        await shot('completed')
        const remaining = await measureProject()
        assert.equal(remaining.length, 2)
        assert.ok(remaining.every(c => c.contrast && c.rounded))
        assert.ok(Math.abs(remaining[1].top - remaining[0].bottom - 8) < 1)
      }
      assert.deepEqual(errors, [])
    } catch (error) {
      await shot('error')
      console.error((await p.locator('body').innerText()).slice(0, 420))
      throw error
    } finally {
      await ctx.close()
    }
  }
  await session.close()
} finally {
  await browser.close()
  await server.stop()
}
