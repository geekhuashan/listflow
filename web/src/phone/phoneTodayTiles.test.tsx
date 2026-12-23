// @vitest-environment happy-dom
// Legacy Today card preferences no longer affect the Todoist-style phone list.
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db, setMeta } from '../lib/db'
import { logicalToday } from '../lib/dates'
import { TODAY_TILES_HIDDEN_KEY } from '../lib/listDisplay'
import { createTask, resetDeviceId } from '../lib/ops'
import type { User } from '../lib/types'
import { minWidthPx, render, waitFor } from '../ui/test-utils'
import { resetPanel } from '../app/panel'
import { navigate } from '../app/router'
import { Shell } from '../app/Shell'
import { resetTaskTrail } from '../app/taskTrail'
import { DisplayOptionsBody } from '../app/views/DisplayOptionsBody'

const user = { id: 'u1', email: 'a@example.com', name: 'Ada', role: 'owner', created_at: 0 } as unknown as User
const original = window.matchMedia
const today = logicalToday()

beforeEach(async () => {
  await db.delete()
  await db.open()
  resetDeviceId()
  resetPanel()
  resetTaskTrail()
  window.matchMedia = ((q: string) => ({
    matches: q.includes('min-width') ? minWidthPx(q) <= 390 : false, media: q, onchange: null,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
  })) as typeof window.matchMedia
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })))
})
afterEach(() => { window.matchMedia = original; vi.unstubAllGlobals() })

describe('Today\'s cards on a phone', () => {
  it('does not render legacy cards even when the old preference says to show them', async () => {
    await createTask({ title: 'Renew passport', due: { date: today } })
    await createTask({ title: 'Call the plumber', due: { date: today } })
    navigate({ view: 'today' })
    const r = await render(<Shell user={user} onLogout={() => {}} />)
    await waitFor(() => !!document.querySelector('[data-phone-list="today"] [data-task-id]'), 'the Today rows')
    expect(document.querySelector('[data-phone-list="today"] [data-today-glance]')).toBeNull()
    await setMeta(TODAY_TILES_HIDDEN_KEY, true)
    await waitFor(() => !!document.querySelector('[data-phone-list="today"] [data-task-id]'), 'the rows after the legacy preference')
    expect(document.querySelector('[data-phone-list="today"] [data-today-glance]')).toBeNull()
    await r.unmount()
  })

  it('the display panel offers Cards: Show or Hide', async () => {
    const chosen: boolean[] = []
    const r = await render(<DisplayOptionsBody value={{ groupBy: 'day', sortBy: 'due', sortDir: 'asc' }} onChange={() => {}}
      tiles={{ shown: true, onChange: (on) => chosen.push(on) }} />)
    const select = r.container.querySelector<HTMLSelectElement>('[data-display-tiles]')!
    expect(select.getAttribute('aria-label')).toBe('Cards')
    expect(select.value).toBe('show')
    select.value = 'hide'
    select.dispatchEvent(new Event('change', { bubbles: true }))
    await waitFor(() => chosen.length === 1, 'the choice')
    expect(chosen).toEqual([false])
    await r.unmount()
  })
})
