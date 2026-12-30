// @vitest-environment happy-dom
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { completionGesture } from './completionFeedback'
import { bumpLocalEpoch, db } from './db'
import { logicalDay, setDayStart } from './dates'
import { completeTask, createSubtask, createTask, resetDeviceId, setTaskCompleted } from './ops'
import { setCurrentUserId } from './sharing'
import { applyWidgetComplete } from './shellActions'

const claim = (id: string, at: number) => completionGesture([id], at).claim()
const tick = new Date(2026, 10, 17, 12).getTime()
async function finish(at: number) {
  const id = await createTask({ title: 'Finish' })
  await completeTask(id, { now: at })
  return id
}

async function already(n: number, at = tick) {
  for (let i = n; i > 0; i--) await finish(at - i)
}

beforeEach(async () => {
  await db.delete()
  await db.open()
  resetDeviceId()
  await setCurrentUserId('me')
})

afterEach(() => {
  setDayStart(0)
  delete window.opentodoShell
})

describe('the fifth local completion of the day', () => {
  it('claims once between views, remains quiet on Undo and recompletion, and writes no task or sync data', async () => {
    await already(4)
    const id = await finish(tick)
    const ops = await db.outbox.count()
    const claims = await Promise.all([claim(id, tick), claim(id, tick)])
    expect(claims.sort()).toEqual([false, true])
    expect(await db.outbox.count()).toBe(ops)
    await setTaskCompleted(id, false)
    await completeTask(id, { now: tick + 1 })
    expect(await claim(id, tick + 1)).toBe(false)
  })

  it('does not claim a remote fifth, a sixth or a previous account’s action', async () => {
    await already(5)
    const id = await finish(tick)
    expect(await claim(id, tick)).toBe(false)
    const stale = completionGesture([id], tick)
    bumpLocalEpoch()
    expect(stale.current()).toBe(false)
    expect(await stale.claim()).toBe(false)
  })

  it('does not attribute an unrelated completion in the same millisecond to a later tick', async () => {
    await already(4)
    await finish(tick)
    const sixth = await finish(tick)
    expect(await claim(sixth, tick)).toBe(false)
  })

  it('uses the configured day boundary and permits a new celebration the next day', async () => {
    setDayStart(240)
    const end = new Date(2026, 10, 18, 3, 59, 59).getTime()
    await already(4)
    const yesterday = await finish(end)
    expect(await claim(yesterday, end)).toBe(true)
    await already(4, end + 1010)
    const today = await finish(end + 1010)
    expect(await claim(today, end + 1010)).toBe(true)
  })

  it('ignores samples, skipped runs, trash and another member’s completions as Statistics does', async () => {
    await already(3)
    for (const patch of [{ sample: true }, { skipped: true }, { deleted_at: tick }, { project_id: 'shared', completed_by: 'another' }]) {
      const id = await finish(tick - 1)
      await db.tasks.update(id, patch)
    }
    await db.memberships.put({ projectId: 'shared', role: 'owner', ownerId: 'me', members: [] })
    const fourth = await finish(tick)
    expect(await claim(fourth, tick)).toBe(false)
    const fifth = await finish(tick + 1)
    expect(await claim(fifth, tick + 1)).toBe(true)
  })

  it('counts a recurring occurrence and a parent crossing the threshold with a child', async () => {
    await already(4)
    const series = await createTask({ title: 'Walk', due: { date: logicalDay(tick) }, recurrence: 'every day' })
    await completeTask(series, { now: tick, today: logicalDay(tick) })
    expect(await claim(series, tick)).toBe(true)
    const next = tick + 86_400_000
    await already(4, next)
    const parent = await createTask({ title: 'Pack' })
    await createSubtask(parent, 'Socks')
    await completeTask(parent, { now: next })
    expect(await claim(parent, next)).toBe(true)
  })

  it('the background engine sends one signal to the tapped widget, even on retry, without replaying in the app', async () => {
    const celebrateWidget = vi.fn(() => { throw new Error('Launcher went away') })
    window.opentodoShell = { bridge: 1, app: '1.26.17', platform: 'android', capabilities: ['widgets', 'background'], celebrateWidget }
    await already(4)
    const id = await createTask({ title: 'Close it' })
    await applyWidgetComplete(id, tick, '2026-10-01')
    expect(celebrateWidget).not.toHaveBeenCalled()
    await applyWidgetComplete(id, tick)
    await applyWidgetComplete(id, tick)
    expect(celebrateWidget).toHaveBeenCalledExactlyOnceWith(id)
    expect(await claim(id, tick)).toBe(false)
    expect((await db.tasks.get(id))?.completed_at).toBe(tick)
  })
})
