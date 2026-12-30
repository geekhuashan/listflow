// @vitest-environment happy-dom
// A shell's background run says when it is done (OpenSpec change shell-reminders-on,
// native-shells "A background run ends when the app is done", design D4).
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bumpLocalEpoch, db } from './db'
import { resetModuleState } from './moduleState'
import type { OpenTodoShell } from './shell'
import { addReminder } from './reminders'
import { createTask, mutate } from './ops'
import { handleShellUrl } from './shellActions'
import * as sync from './sync'
import { BACKGROUND_LIMIT_MS, BACKGROUND_NO_SYNC_MS, backgroundSettled, startBackgroundRun, type BackgroundState } from './shellBackground'

const state = (over: Partial<BackgroundState> = {}): BackgroundState => ({ elapsed: 1000, sync: { state: 'idle', lastSyncedAt: 1 }, actionPending: false, outbox: 0, ...over })

describe('backgroundSettled', () => {
  it('is settled once sync finished with nothing left to send', () => {
    expect(backgroundSettled(state())).toBe(true)
    expect(backgroundSettled(state({ sync: { state: 'limited', lastSyncedAt: 1 } }))).toBe(true)
  })

  it('waits while sync runs, and while operations wait to be sent', () => {
    expect(backgroundSettled(state({ sync: { state: 'syncing', lastSyncedAt: null } }))).toBe(false)
    expect(backgroundSettled(state({ sync: { state: 'syncing', lastSyncedAt: 1 } }))).toBe(false)
    expect(backgroundSettled(state({ outbox: 2 }))).toBe(false)
  })

  it('does not wait for a sync that cannot run: offline or failing, the device keeps what it has', () => {
    expect(backgroundSettled(state({ sync: { state: 'offline', lastSyncedAt: null }, outbox: 3 }))).toBe(true)
    expect(backgroundSettled(state({ sync: { state: 'error', lastSyncedAt: 1 }, outbox: 3 }))).toBe(true)
  })

  it('gives a sync that never starts (signed out, a login wall) ten seconds', () => {
    const never = { state: 'idle', lastSyncedAt: null }
    expect(backgroundSettled(state({ sync: never, elapsed: BACKGROUND_NO_SYNC_MS - 1 }))).toBe(false)
    expect(backgroundSettled(state({ sync: never, elapsed: BACKGROUND_NO_SYNC_MS }))).toBe(true)
  })

  it('waits for a notification action to be stored, whatever sync says', () => {
    expect(backgroundSettled(state({ actionPending: true }))).toBe(false)
    expect(backgroundSettled(state({ actionPending: true, sync: { state: 'offline', lastSyncedAt: null } }))).toBe(false)
  })

  it('stops waiting at the limit', () => {
    expect(backgroundSettled(state({ elapsed: BACKGROUND_LIMIT_MS, actionPending: true, sync: { state: 'syncing', lastSyncedAt: null }, outbox: 9 }))).toBe(true)
  })
})

describe('startBackgroundRun', () => {
  let done: ReturnType<typeof vi.fn>
  beforeEach(async () => {
    await db.delete()
    await db.open()
    resetModuleState()
    done = vi.fn()
    window.opentodoShell = { bridge: 1, platform: 'android', app: '1.6.0', capabilities: ['reminders', 'widgets', 'background'], backgroundDone: done } as unknown as OpenTodoShell
  })
  afterEach(() => { vi.restoreAllMocks(); delete window.opentodoShell })

  /** A clock the run's own sleeps advance, so no test waits for real time. */
  const clock = () => {
    let t = 0
    return { now: () => t, sleep: async (ms: number) => { t += ms }, at: () => t }
  }

  it('tells the shell after the wait for a sync that never started, not at the limit', async () => {
    const c = clock()
    await startBackgroundRun({ ...c, search: '' })
    expect(done).toHaveBeenCalledTimes(1)
    expect(c.at()).toBeGreaterThanOrEqual(BACKGROUND_NO_SYNC_MS)
    expect(c.at()).toBeLessThan(BACKGROUND_LIMIT_MS)
  })

  it('waits for the action of the address it was opened at, up to the limit, and says it did not apply', async () => {
    const c = clock()
    await startBackgroundRun({ ...c, search: '?reminder=r1&action=done' })
    expect(done).toHaveBeenCalledTimes(1)
    expect(c.at()).toBeGreaterThanOrEqual(BACKGROUND_LIMIT_MS)
    // The shell runs it again (#2183).
    expect(done).toHaveBeenCalledWith('{"added":[],"failed":true}')
  })

  it('a notification action that failed ends the run at once and says so; one that applied does not (#2183)', async () => {
    const hist = { state: null, replaceState: () => undefined } as unknown as History
    const at = (search: string) => ({ pathname: '/', search, hash: '' }) as Location
    // Done whose reminder is not on the device: nothing is written.
    let c = clock()
    await Promise.all([startBackgroundRun({ ...c, search: '?reminder=unknown&action=done' }), handleShellUrl(() => false, at('?reminder=unknown&action=done'), hist, async () => undefined)])
    expect(done).toHaveBeenCalledWith('{"added":[],"failed":true}')
    expect(c.at()).toBeLessThan(BACKGROUND_LIMIT_MS)
    // Dismiss is stored: the run ends without `failed`.
    resetModuleState()
    done.mockClear()
    c = clock()
    await Promise.all([startBackgroundRun({ ...c, search: '?reminder=r1&action=dismiss' }), handleShellUrl(() => false, at('?reminder=r1&action=dismiss'), hist)])
    expect(done).toHaveBeenCalledWith()
  })

  it('waits for the widget\'s completion too (android-widget-list D2)', async () => {
    const c = clock()
    await startBackgroundRun({ ...c, search: '?complete=t1' })
    expect(done).toHaveBeenCalledTimes(1)
    expect(c.at()).toBeGreaterThanOrEqual(BACKGROUND_LIMIT_MS)
  })

  it('a Done still waiting when the run says it failed does not write afterwards (#2183)', async () => {
    const hist = { state: null, replaceState: () => undefined } as unknown as History
    const id = await createTask({ title: 'Water the plants' })
    await mutate('task', id, { due: { date: '2026-10-23', time: '09:00' }, recurrence: 'every day' })
    const rid = await addReminder(id, { kind: 'absolute', fire_at: 1 })
    const search = `?reminder=${rid}&action=done&at=1`
    let release = () => {}
    const synced = new Promise<void>((r) => { release = r })
    const late = handleShellUrl(() => false, { pathname: '/', search, hash: '' } as Location, hist, () => synced)
    await startBackgroundRun({ ...clock(), search })
    expect(done).toHaveBeenCalledWith('{"added":[],"failed":true}')
    const before = await db.outbox.count()
    release()
    await late
    expect((await db.tasks.get(id))!.due?.date).toBe('2026-10-23')
    expect(await db.outbox.count()).toBe(before)
  })

  it('asks Android to retry a refresh that still has queued operations, without changing them', async () => {
    await createTask({ title: 'Pending on reconnect' })
    const pending = await db.outbox.toArray()
    expect(pending.length).toBeGreaterThan(0)
    await startBackgroundRun({ ...clock(), search: '' })
    expect(done).toHaveBeenCalledWith('{"added":[],"failed":true}')
    expect(await db.outbox.toArray()).toEqual(pending)
  })

  it('uses the final queue state when a refresh finishes during the handoff', async () => {
    await createTask({ title: 'Sent during handoff' })
    const c = clock()
    await startBackgroundRun({ ...c, search: '', sleep: async (ms) => {
      await c.sleep(ms)
      if (c.at() > BACKGROUND_NO_SYNC_MS) await db.outbox.clear()
    } })
    expect(await db.outbox.count()).toBe(0)
    expect(done).toHaveBeenCalledWith()
  })

  it('acknowledges a stored widget checkmark even if delivery is pending', async () => {
    const id = await createTask({ title: 'Water the plants' })
    const search = `?complete=${id}`
    const hist = { state: null, replaceState: () => undefined } as unknown as History
    await Promise.all([
      startBackgroundRun({ ...clock(), search }),
      handleShellUrl(() => false, { pathname: '/', search, hash: '' } as Location, hist),
    ])
    expect((await db.tasks.get(id))?.completed_at).toBeTruthy()
    expect(await db.outbox.count()).toBeGreaterThan(0)
    expect(done).toHaveBeenCalledWith('{"added":[],"pendingSync":true}')
  })

  it('does not change another platform’s background acknowledgement', async () => {
    window.opentodoShell = { ...window.opentodoShell!, platform: 'ios' }
    await createTask({ title: 'Queued' })
    await startBackgroundRun({ ...clock(), search: '' })
    expect(done).toHaveBeenCalledWith()
  })

  it.each(['recovery', 'timeout', 'signed out', 'permanent error'] as const)('retries delivery of a saved tick only while sync can recover (%s)', async (outcome) => {
    const id = await createTask({ title: 'Weekly review' })
    const search = `?complete=${id}`
    const hist = { state: null, replaceState: () => undefined } as unknown as History
    const c = clock()
    const retry = vi.spyOn(sync, 'requestSync').mockImplementation(() => {})
    vi.spyOn(sync, 'syncStarted').mockImplementation(() => outcome !== 'signed out' || c.at() < 2000)
    const snapshot = sync.syncSnapshot()
    const failed = { ...snapshot, state: 'error' as const, serviceUnavailable: outcome !== 'permanent error' }
    const status = vi.spyOn(sync, 'syncSnapshot').mockReturnValue(failed)
    const run = startBackgroundRun({ ...c, search, sleep: async (ms) => {
      await c.sleep(ms)
      if (outcome === 'recovery' && retry.mock.calls.length === 2) {
        await db.outbox.clear()
        status.mockReturnValue({ ...snapshot, lastSyncedAt: 1 })
      }
    } })
    await Promise.all([run, handleShellUrl(() => false, { pathname: '/', search, hash: '' } as Location, hist)])
    expect((await db.tasks.get(id))?.completed_at).toBeTruthy()
    expect(retry).toHaveBeenCalledTimes(outcome === 'recovery' ? 2 : outcome === 'timeout' ? 4 : 0)
    expect((await db.outbox.count()) > 0).toBe(outcome !== 'recovery')
    expect(c.at()).toBeLessThanOrEqual(BACKGROUND_LIMIT_MS + 1000)
    expect(done).toHaveBeenCalledTimes(1)
    if (outcome === 'recovery') expect(done).toHaveBeenCalledWith()
    else expect(done).toHaveBeenCalledWith('{"added":[],"pendingSync":true}')
  })

  it.each(['during startup', 'after storage', 'during backoff'] as const)('binds a cold widget write to its session when sync resets %s', async (reset) => {
    const id = await createTask({ title: 'Walk' })
    const search = `?complete=${id}`
    const hist = { state: null, replaceState: () => undefined } as unknown as History
    const c = clock()
    const retry = vi.spyOn(sync, 'requestSync').mockImplementation(() => {})
    vi.spyOn(sync, 'syncStarted').mockReturnValue(true)
    const snapshot = sync.syncSnapshot()
    const status = vi.spyOn(sync, 'syncSnapshot').mockReturnValue({ ...snapshot, state: 'error', serviceUnavailable: true })
    let written = false
    await startBackgroundRun({ ...c, search, sleep: async (ms) => {
      await c.sleep(ms)
      if (!written) {
        // App's initial stopSync may run after the observer starts but before the account is ready.
        if (reset === 'during startup') bumpLocalEpoch()
        await handleShellUrl(() => false, { pathname: '/', search, hash: '' } as Location, hist)
        written = true
        if (reset === 'after storage') bumpLocalEpoch()
      } else if (reset === 'during backoff' && ms >= 2000) bumpLocalEpoch()
      if (retry.mock.calls.length) {
        await db.outbox.clear()
        status.mockReturnValue({ ...snapshot, lastSyncedAt: 1 })
      }
    } })
    expect((await db.tasks.get(id))?.completed_at).toBeTruthy()
    expect(retry).toHaveBeenCalledTimes(reset === 'during startup' ? 1 : 0)
    expect((await db.outbox.count()) > 0).toBe(reset !== 'during startup')
    expect(done).toHaveBeenCalledTimes(1)
    expect(done).toHaveBeenCalledWith()
  })

  it('runs once per page', async () => {
    const c = clock()
    await Promise.all([startBackgroundRun({ ...c, search: '' }), startBackgroundRun({ ...c, search: '' })])
    expect(done).toHaveBeenCalledTimes(1)
  })

  it('calls nothing in a shell that does not list the capability', async () => {
    window.opentodoShell = { bridge: 1, platform: 'android', app: '1.4.0', capabilities: ['reminders'], backgroundDone: done } as unknown as OpenTodoShell
    await startBackgroundRun({ ...clock(), search: '' })
    expect(done).not.toHaveBeenCalled()
  })
})
