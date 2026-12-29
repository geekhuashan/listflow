// @vitest-environment happy-dom
// GitHub issue #2121: the system's Back from a task page (Android's back gesture, the
// browser's Back) returns to the list where it was scrolled, like the page's own Back.
import { afterEach, expect, it } from 'vitest'
import { navigate } from './router'
import { openHabitsFromToday, openTaskPage, resetTaskTrail, settleTrail, taskTrail } from './taskTrail'

afterEach(() => { resetTaskTrail(); document.body.innerHTML = '' })

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))

it('a system Back to the list restores its scroll position', async () => {
  history.replaceState(null, '', '/inbox')
  document.body.innerHTML = `<main id="content">${['a', 'b', 'c'].map((id) => `<div data-task-id="${id}">${id}</div>`).join('')}</main>`
  const content = document.getElementById('content')!
  content.scrollTop = 300
  openTaskPage('b')
  expect(location.pathname).toBe('/task/b')
  settleTrail('/task/b')
  expect(taskTrail()?.from).toBe('/inbox')
  // The system's Back: the browser leaves the page by itself, the list renders at the top.
  history.replaceState(null, '', '/inbox')
  content.scrollTop = 0
  settleTrail('/inbox')
  expect(taskTrail()).toBeNull()
  await frame()
  await frame()
  expect(content.scrollTop).toBe(300)
})

it('another page reached from the task page keeps its own position', async () => {
  history.replaceState(null, '', '/inbox')
  document.body.innerHTML = '<main id="content"><div data-task-id="a">a</div></main>'
  const content = document.getElementById('content')!
  content.scrollTop = 120
  openTaskPage('a')
  settleTrail('/task/a')
  history.replaceState(null, '', '/today')
  content.scrollTop = 0
  settleTrail('/today')
  await frame()
  await frame()
  expect(content.scrollTop).toBe(0)
})

const column = (key: string, id: string) => `<section data-column="${key}"><article data-task-id="${id}"></article></section>`
const board = (columns: string) => `<div data-list-columns data-grouping="priority">${columns}</div>`

function openBoardHabits() {
  history.replaceState(null, '', '/today')
  window.dispatchEvent(new PopStateEvent('popstate'))
  document.body.innerHTML = `<div data-phone-board><main id="content">${board(column('day:p4', 'b'))}</main></div>`
  const content = document.getElementById('content')!
  content.querySelector<HTMLElement>('[data-column]')!.scrollTop = 198
  openHabitsFromToday()
  expect(location.pathname).toBe('/habits')
  expect(taskTrail()).toBeNull()
  content.innerHTML = '<div data-phone-habits></div>'
  settleTrail('/habits')
  return content
}

it('restores a later Today column after Habits when columns arrive after Back', async () => {
  const content = openBoardHabits()
  history.replaceState(null, '', '/today')
  window.dispatchEvent(new PopStateEvent('popstate'))
  settleTrail('/today')
  await frame()
  content.innerHTML = board(column('day:p2', 'a') + column('day:p4', 'b'))
  const page = content.querySelector<HTMLElement>('[data-column="day:p4"]')!
  let centred = false
  page.scrollIntoView = opts => { centred = typeof opts === 'object' && opts.inline === 'center' }
  await frame()
  await frame()
  expect(centred).toBe(true)
  expect(page.scrollTop).toBe(198)
  expect(content.querySelector<HTMLElement>('[data-column="day:p2"]')!.scrollTop).toBe(0)
})

it('discards the Habits return when leaving for another list', async () => {
  const content = openBoardHabits()
  navigate({ view: 'inbox' })
  settleTrail('/inbox')
  history.replaceState(null, '', '/today')
  window.dispatchEvent(new PopStateEvent('popstate'))
  content.innerHTML = board(column('day:p4', 'b'))
  settleTrail('/today')
  await frame()
  await frame()
  expect(content.querySelector<HTMLElement>('[data-column]')!.scrollTop).toBe(0)
})

function openBoardTask() {
  history.replaceState(null, '', '/today')
  document.body.innerHTML = `<div data-app-shell data-phone-board><main id="content">${board(column('day:p4', 'b'))}</main></div>`
  const content = document.getElementById('content')!
  content.querySelector<HTMLElement>('[data-column]')!.scrollTop = 247
  openTaskPage('b')
  settleTrail('/task/b')
  content.innerHTML = '<article data-task-id="b"></article>'
  return content
}

it('waits for the board even if the temporary list already includes the task', async () => {
  const content = openBoardTask()
  history.replaceState(null, '', '/today')
  settleTrail('/today')
  await frame()
  await frame()
  content.innerHTML = board(column('day:p1', 'a') + column('day:p4', 'b'))
  const page = content.querySelector<HTMLElement>('[data-column="day:p4"]')!
  let centred = false
  page.scrollIntoView = opts => { centred = typeof opts === 'object' && opts.inline === 'center' && opts.behavior === 'instant' }
  await frame()
  await frame()
  expect(centred).toBe(true)
  expect(page.scrollTop).toBe(247)
  expect(content.querySelector<HTMLElement>('[data-column="day:p1"]')!.scrollTop).toBe(0)
})

it('does not apply a pending board return to another route', async () => {
  const content = openBoardTask()
  history.replaceState(null, '', '/today')
  settleTrail('/today')
  await frame()
  history.replaceState(null, '', '/inbox')
  settleTrail('/inbox')
  content.innerHTML = board(column('day:p4', 'b'))
  await frame()
  await frame()
  expect(content.querySelector<HTMLElement>('[data-column]')!.scrollTop).toBe(0)
})

it('follows a task that changed priority without copying the old column offset', async () => {
  const content = openBoardTask()
  history.replaceState(null, '', '/today')
  content.innerHTML = board(column('day:p1', 'b') + column('day:p4', 'c'))
  const moved = content.querySelector<HTMLElement>('[data-column="day:p1"]')!
  let centred = false
  moved.scrollIntoView = () => { centred = true }
  settleTrail('/today')
  await frame()
  expect(centred).toBe(true)
  expect(moved.scrollTop).toBe(0)
  expect(content.querySelector<HTMLElement>('[data-column="day:p4"]')!.scrollTop).toBe(0)
})

it('waits for the shell to give the columns a scrollable height', async () => {
  const content = openBoardTask()
  const shell = content.parentElement!
  shell.removeAttribute('data-phone-board')
  history.replaceState(null, '', '/today')
  content.innerHTML = board(column('day:p1', 'a') + column('day:p4', 'b'))
  const page = content.querySelector<HTMLElement>('[data-column="day:p4"]')!
  settleTrail('/today')
  await frame()
  expect(page.scrollTop).toBe(0)
  shell.setAttribute('data-phone-board', '')
  await frame()
  expect(page.scrollTop).toBe(247)
})
