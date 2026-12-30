// @vitest-environment happy-dom
// The board on a phone (OpenSpec change ux-overhaul, sections-and-boards "Board on
// a phone"): the bottom pager names the centred column and follows the scroller.
import 'fake-indexeddb/auto'
import { db } from '../lib/db'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Project, Section, Task } from '../lib/types'
import { click, flush, render, minWidthPx, waitFor, type as enterText, visibleText } from '../ui/test-utils'
import { BoardView, type BoardColumn } from './BoardView'

const original = window.matchMedia
let width = 390
beforeEach(() => {
  window.matchMedia = ((q: string) => ({
    matches: minWidthPx(q) <= width, media: q, onchange: null,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
  })) as typeof window.matchMedia
})
afterEach(() => { window.matchMedia = original })

const project = { id: 'p1', name: 'Garden', color: '#0f0', parent_id: null, position: 0, archived: false, created_at: 0, deleted_at: null, _clock: {} } as unknown as Project
const section = (id: string, name: string, position: number): Section => ({ id, project_id: 'p1', name, position, created_at: 0, deleted_at: null, _clock: {} } as unknown as Section)
const task = (id: string, section_id: string): Task => ({ id, title: `Task ${id}`, description: '', project_id: 'p1', parent_id: null, section_id, priority: 4, due: null, labels: [], position: 0, created_at: 0, completed_at: null, deleted_at: null, estimate_minutes: null, recurrence: null, series_id: null, assignee_id: null, _clock: {} } as unknown as Task)
const columns: BoardColumn[] = [
  { key: 's1', section: section('s1', 'Plan', 0), cards: [task('a', 's1')] },
  { key: 's2', section: section('s2', 'Plant', 1), cards: [task('b', 's2')] },
  { key: 's3', section: section('s3', 'Harvest', 2), cards: [] },
]

function board(items = columns, editable = true) {
  return render(<BoardView project={project} columns={items} editable={editable} addingTo={null} setAddingTo={() => {}} projects={[project]} labels={[]}
    renderCard={(t) => <li key={t.id} data-task-id={t.id}>{t.title}</li>} />)
}

// Browsers expose the actual snap positions, including fractional gutters and RTL.
function positionColumns(centres: number[]) {
  const row = document.querySelector<HTMLElement>('[data-board]')!
  row.getBoundingClientRect = () => new DOMRect(0, 0, 390, 600)
  row.querySelectorAll<HTMLElement>('[data-column]').forEach((col, i) => {
    const width = col.hasAttribute('data-folded') ? 48 : 352
    col.getBoundingClientRect = () => new DOMRect(centres[i] - width / 2, 0, width, 600)
  })
  row.dispatchEvent(new Event('scroll'))
}

describe('below 640 px', () => {
  it('centres columns and announces the current one under the board', async () => {
    const r = await board()
    await flush()
    const cols = [...document.querySelectorAll('[data-column]')]
    expect(cols).toHaveLength(3)
    for (const c of cols) expect(c.className).toContain('snap-center')
    expect(document.querySelector('[data-board] + [data-board-pager]')).not.toBeNull()
    expect(document.querySelector('[data-board]')!.className).toContain('snap-x')
    const dots = [...document.querySelectorAll('[data-board-dot]')]
    expect(dots).toHaveLength(3)
    expect(dots[0].getAttribute('aria-current')).toBe('true')
    expect(dots[0].getAttribute('aria-label')).toBe('Plan, column 1 of 3')
    const live = document.querySelector('[data-board-pager] [aria-live]')!
    expect(live.textContent).toBe('Column 1 of 3: Plan')
    for (const d of dots) expect(d.className).toContain('touch-target')
    positionColumns([-171.5, 194.5, 560.5])
    await flush()
    expect(document.querySelector('[data-board-dot="current"]')!.getAttribute('aria-label')).toBe('Plant, column 2 of 3')
    expect(live.textContent).toBe('Column 2 of 3: Plant')
    positionColumns([927, 561, 195]) // reversed inline flow
    await flush()
    expect(live.textContent).toBe('Column 3 of 3: Harvest')
    await r.unmount()
  })

  it('keeps one add row per column, including an empty section without a zero badge', async () => {
    const r = await board()
    expect(document.querySelectorAll('[data-column-add]')).toHaveLength(3)
    expect(document.querySelector('[data-column="s3"] [data-column-add="s3"]')).not.toBeNull()
    expect(document.querySelector('[data-column="s3"] [data-group-count]')).toBeNull()
    expect(visibleText(document.querySelector('[data-column="s1"] [data-group-count]')!)).toBe('1')
    expect(document.querySelector('[data-section-heading] [data-icon="plus"]')).toBeNull()
    expect(document.querySelector('[data-board] [data-add-section]')).toBeNull()
    await r.unmount()
    const blank = await board([])
    expect(document.querySelector('[data-column=""] [data-column-add=""]')).not.toBeNull()
    await blank.unmount()
  })

  it('offers no creation controls to viewers', async () => {
    const view = await board(columns, false)
    expect(document.querySelector('[data-column-add], [data-add-section], [data-board-project-add]')).toBeNull()
    expect(document.querySelectorAll('[data-board-dot]')).toHaveLength(3)
    await view.unmount()
  })

  it('keeps one project action and no section controls on an editable field board', async () => {
    const view = await board(columns.map((col) => ({ ...col, status: '' as const })))
    expect(document.querySelector('[data-column-add], [data-add-section]')).toBeNull()
    expect(document.querySelectorAll('[data-board-project-add]')).toHaveLength(1)
    expect(document.querySelectorAll('[data-board-dot]')).toHaveLength(3)
    await view.unmount()
  })

  it('cancels a new section without writing and saves a trimmed name from the pager', async () => {
    await db.delete()
    await db.open()
    const r = await board()
    const add = document.querySelector('[data-board-pager] [data-add-section]')!
    await click(add)
    const dialog = () => document.querySelector('[role="dialog"]')!
    const field = () => dialog().querySelector<HTMLInputElement>('input[aria-label="New section name"]')!
    const button = (text: string) => [...dialog().querySelectorAll('button')].find((e) => e.textContent === text)!
    await enterText(field(), 'Temporary')
    await click(button('Cancel'))
    await flush()
    expect(await db.sections.count()).toBe(0)
    await click(add)
    await enterText(field(), '   ')
    await click(button('Create'))
    expect(dialog().textContent).toContain('Please enter a name')
    await enterText(field(), '  Spring  ')
    await click(button('Create'))
    await waitFor(() => !dialog(), 'the section dialog closed')
    expect(await db.sections.toArray()).toMatchObject([{ project_id: project.id, name: 'Spring' }])
    await r.unmount()
    await db.delete()
  })

  it('a dot scrolls its column into view', async () => {
    const r = await board()
    await flush()
    const scrolled: string[] = []
    for (const c of document.querySelectorAll<HTMLElement>('[data-column]')) c.scrollIntoView = () => { scrolled.push(c.getAttribute('data-column')!) }
    await click(document.querySelectorAll<HTMLButtonElement>('[data-board-dot]')[2])
    expect(scrolled).toEqual(['s3'])
    await r.unmount()
  })
})

describe('a held card can scroll the board (phone-board D1)', () => {
  it('the board and its columns ask for edge scrolling', async () => {
    const r = await board()
    await flush()
    expect(document.querySelector('[data-board]')!.getAttribute('data-edge-scroll')).toBe('x')
    const lists = [...document.querySelectorAll('[data-column] > ul')]
    expect(lists).toHaveLength(3)
    for (const ul of lists) expect(ul.getAttribute('data-edge-scroll')).toBe('y')
    await r.unmount()
  })
})

describe('a board opens at its first column (phone-board D4)', () => {
  const none: BoardColumn = { key: '', section: null, cards: [task('z', '')] }
  const view = (cols: BoardColumn[]) => (
    <BoardView project={project} columns={cols} editable addingTo={null} setAddingTo={() => {}} projects={[project]} labels={[]}
      renderCard={(t) => <li key={t.id} data-task-id={t.id}>{t.title}</li>} />
  )
  /** The row's scroll position as a value the test and the board both read and write. */
  function position(): { left: number; el: HTMLElement } {
    const el = document.querySelector<HTMLElement>('[data-board]')!
    const pos = { left: 0, el }
    Object.defineProperty(el, 'scrollLeft', { get: () => pos.left, set: (v: number) => { pos.left = v }, configurable: true })
    return pos
  }

  it('a first column that arrives late is shown', async () => {
    const r = await render(view(columns))
    await flush()
    const pos = position()
    // "No section" is put in front, and the browser keeps the row snapped to "Plan", now the second column.
    pos.left = 371
    await r.rerender(view([none, ...columns]))
    expect(pos.left).toBe(0)
    pos.el.dispatchEvent(new Event('scroll'))
    await flush()
    expect(document.querySelector('[data-board-dot="current"]')!.getAttribute('aria-label')).toBe('No section, column 1 of 4')
    await r.unmount()
  })

  it('a board the person moved stays where it is: after a press, a wheel or a pager dot', async () => {
    for (const touch of [
      (el: HTMLElement) => { el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' })) },
      (el: HTMLElement) => { el.dispatchEvent(new WheelEvent('wheel', { bubbles: true })) },
      () => click(document.querySelectorAll<HTMLButtonElement>('[data-board-dot]')[1]),
    ]) {
      const r = await render(view(columns))
      await flush()
      const pos = position()
      for (const c of document.querySelectorAll<HTMLElement>('[data-column]')) c.scrollIntoView = () => {}
      await touch(pos.el)
      pos.left = 371
      await r.rerender(view([none, ...columns]))
      expect(pos.left).toBe(371)
      await r.unmount()
    }
  })

  it('other changes to the columns leave the board alone, and so does a board from 640 px', async () => {
    const r = await render(view(columns))
    await flush()
    const pos = position()
    pos.left = 371
    // A column added at the end: the first column is the same.
    await r.rerender(view([...columns, { key: 's4', section: section('s4', 'Later', 3), cards: [] }]))
    expect(pos.left).toBe(371)
    await r.unmount()
    width = 1024
    const wide = await render(view(columns))
    await flush()
    const at = position()
    at.left = 300
    await wide.rerender(view([none, ...columns]))
    expect(at.left).toBe(300)
    await wide.unmount()
    width = 390
  })
})

describe('a folded column on a phone (board-polish D9)', () => {
  const withFolded: BoardColumn[] = [
    { key: 's1', section: section('s1', 'Backlog', 0), cards: [task('a', 's1')] },
    { key: 's2', section: section('s2', 'Later', 1), cards: [task('b', 's2')], folded: true },
    { key: 's3', section: section('s3', 'Doing', 2), cards: [task('c', 's3')] },
  ]
  it('is a 48 px strip with its own snap point; the pager has one dot per unfolded column and skips the strip', async () => {
    const folds: [string, boolean][] = []
    const r = await render(<BoardView project={project} columns={withFolded} editable addingTo={null} setAddingTo={() => {}} projects={[project]} labels={[]}
      renderCard={(t) => <li key={t.id} data-task-id={t.id}>{t.title}</li>} onFold={(k, f) => folds.push([k, f])} />)
    await flush()
    const strip = document.querySelector<HTMLElement>('[data-column="s2"]')!
    expect(strip.hasAttribute('data-folded')).toBe(true)
    expect(strip.className).toContain('ui-column-strip')
    expect(document.querySelectorAll('[data-board-dot]')).toHaveLength(2)
    expect(document.querySelectorAll('[data-board-dot]')[1].getAttribute('aria-label')).toBe('Doing, column 2 of 2')
    // A folded strip at the start leaves the following column nearest the centre.
    positionColumns([-170, 44, 257])
    await flush()
    expect(document.querySelector('[data-board-dot="current"]')!.getAttribute('aria-label')).toBe('Doing, column 2 of 2')
    expect(document.querySelector('[data-board-pager] [aria-live]')?.textContent).toBe('Column 2 of 2: Doing')
    // A tap unfolds it. The strip's button is a lazy chunk: wait for it rather than for a fixed flush.
    await waitFor(() => !!document.querySelector('[data-column-strip="s2"]'), 'the folded strip')
    await click(document.querySelector<HTMLButtonElement>('[data-column-strip="s2"]')!)
    expect(folds).toEqual([['s2', false]])
    // The database can respond several frames later. Reveal the newly mounted
    // column, never the strip it replaces.
    await new Promise(requestAnimationFrame)
    const calls: string[] = []
    const unfolded = withFolded.map((c) => ({ ...c, folded: false }))
    await r.rerender(<BoardView project={project} columns={unfolded} editable addingTo={null} setAddingTo={() => {}} projects={[project]} labels={[]}
      renderCard={(t) => <li key={t.id} ref={(el) => {
        const col = el?.closest<HTMLElement>('[data-column]')
        if (col) col.scrollIntoView = () => calls.push(col.dataset.column!)
      }}>{t.title}</li>} />)
    await waitFor(() => calls.includes('s2'), 'the expanded column centred after the update')
    await r.unmount()
  })
})

describe('from 640 px', () => {
  it('has no pager and 18 rem columns', async () => {
    width = 1024
    const r = await board()
    await flush()
    expect(document.querySelector('[data-board-pager]')).toBeNull()
    expect(document.querySelector('[data-column]')!.className).toContain('sm:w-72')
    await r.unmount()
    width = 390
  })
})
