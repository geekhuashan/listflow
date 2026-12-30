// @vitest-environment happy-dom
// The toast after Undo leaves (GitHub issue 348, design-system "Toast primitive"):
// clicking Undo focuses the button and then removes it, and browsers do not always
// report that focus left; the "Undone." result must still leave on its own, and every
// toast can be dismissed with its close button or Escape.
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { undoBatch } from '../../lib/undo'
import { render } from '../../ui/test-utils'
import { ACTION_TOAST_MS, hideBulkToast, showBulkToast, showUndoToast } from './toastStore'
import { UndoToast } from './UndoToast'

vi.mock('../../lib/undo', () => ({
  undoBatch: vi.fn(async () => ({ restored: 1, skipped: [] })),
  undoTaskCount: vi.fn(async () => 1),
}))

beforeEach(() => { vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date', 'performance'] }) })
afterEach(() => {
  act(() => hideBulkToast())
  vi.useRealTimers()
})

const toastEl = () => document.querySelector<HTMLElement>('[data-bulk-toast]')
const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const settle = () => act(async () => { for (let i = 0; i < 10; i++) await Promise.resolve() })

describe('the toast after Undo', () => {
  it('keeps the fifth flight in progress while the next tick owns the only Undo', async () => {
    const r = await render(<UndoToast />)
    act(() => showBulkToast('Task completed', 'u5', { completion: 'five' }))
    const pieces = () => Array.from(document.querySelectorAll('[data-spray] i'))
    const flight = pieces()
    expect(flight).toHaveLength(20)
    const undo = toastEl()!.querySelector('[data-toast-undo]')
    advance(35)
    act(() => showBulkToast('Task completed', 'u6', { completion: 'done' }))
    expect(pieces()).toHaveLength(20)
    expect(pieces().every((p, i) => p === flight[i])).toBe(true)
    expect(document.querySelectorAll('[role=status]')).toHaveLength(1)
    expect(toastEl()!.querySelector('[role=status]')?.textContent).toBe('Task completed')
    expect(document.querySelector('[data-completion="five"]')).toBeNull()
    const last = toastEl()!.querySelector<HTMLButtonElement>('[data-toast-undo]')!
    expect(last).not.toBe(undo)
    act(() => last.click())
    await settle()
    expect(vi.mocked(undoBatch).mock.calls.at(-1)?.[0]).toBe('u6')
    expect(pieces()).toHaveLength(0)
    await r.unmount()
  })

  it('never starts an old flight again after the final particle lands or the toast changes purpose', async () => {
    const r = await render(<UndoToast />)
    act(() => showBulkToast('Task completed', 'u5', { completion: 'five' }))
    const last = document.querySelector('[data-spray="end"] i:last-child')!
    act(() => { last.dispatchEvent(new Event('animationend', { bubbles: true })) })
    act(() => showBulkToast('Task completed', 'u6', { completion: 'done' }))
    expect(document.querySelector('[data-spray]')).toBeNull()
    act(() => showBulkToast('Task completed', 'next-day', { completion: 'five' }))
    expect(document.querySelectorAll('[data-spray] i')).toHaveLength(20)
    act(() => showUndoToast('Task deleted', 'delete'))
    expect(document.querySelector('[data-spray]')).toBeNull()
    act(() => showBulkToast('Task completed', 'other', { completion: 'done' }))
    expect(document.querySelector('[data-spray]')).toBeNull()
    await r.unmount()
  })

  it('fades the same five and controls in place, with no live action or second announcement', async () => {
    const r = await render(<UndoToast />)
    act(() => showBulkToast('Task completed', 'u1', { completion: 'five' }))
    const offer = toastEl()!
    const five = offer.querySelector('[data-completion="five"]')!
    const undo = offer.querySelector('[data-toast-undo]')!
    const message = offer.querySelector('[role="status"]')!
    expect(five.textContent).toBe('5')
    expect(undo).not.toBeNull()
    act(() => hideBulkToast())
    expect(toastEl()).toBeNull()
    expect(document.querySelector('[data-toast-undo]')).toBeNull()
    expect(document.querySelector('[data-closing]')).toBe(offer)
    expect(offer.getAttribute('aria-hidden')).toBe('true')
    expect(offer.hasAttribute('inert')).toBe(true)
    expect(offer.querySelector('[role="status"]')).toBeNull()
    expect(offer.querySelector('[data-completion="five"]')).toBe(five)
    expect(offer.contains(undo)).toBe(true)
    expect(offer.contains(message)).toBe(true)
    advance(300)
    expect(offer.isConnected).toBe(false)
    await r.unmount()
  })

  it('replaces a fading completion immediately and skips the exit when motion is off', async () => {
    const r = await render(<UndoToast />)
    act(() => showBulkToast('Task completed', 'u1', { completion: 'five' }))
    act(() => hideBulkToast())
    act(() => showBulkToast('Task completed', 'u2', { completion: 'done' }))
    advance(300)
    expect(document.querySelector('[data-closing]')).toBeNull()
    expect(document.querySelector('[data-completion="five"]')).toBeNull()
    expect(toastEl()?.querySelector('[data-completion="done"]')).toBeTruthy()
    expect(toastEl()?.hasAttribute('inert')).toBe(false)
    const root = document.documentElement
    const motion = root.dataset.motion
    try {
      root.dataset.motion = 'none'
      act(() => hideBulkToast())
      expect(toastEl()).toBeNull()
      expect(document.querySelector('[data-closing]')).toBeNull()
    } finally {
      if (motion === undefined) delete root.dataset.motion
      else root.dataset.motion = motion
      await r.unmount()
    }
  })

  it('reads "Undone." and leaves five seconds later, although focus was on the removed Undo button', async () => {
    const r = await render(<UndoToast />)
    act(() => showUndoToast('Task completed', 'u1'))
    advance(4_000)
    const undo = toastEl()!.querySelector<HTMLButtonElement>('[data-toast-undo]')!
    // A click focuses the button; removing it fires no focusout here, as in Chrome under React.
    act(() => { undo.focus(); undo.dispatchEvent(new FocusEvent('focusin', { bubbles: true })) })
    act(() => { undo.click() })
    await settle()
    expect(toastEl()!.querySelector('[role="status"]')!.textContent).toBe('Undone.')
    expect(toastEl()!.querySelector('[data-toast-undo]')).toBeNull()
    // The result has a time of its own (not the second left of the offer) and then leaves.
    advance(ACTION_TOAST_MS - 100)
    expect(toastEl()).not.toBeNull()
    advance(200)
    expect(toastEl()).toBeNull()
    await r.unmount()
  })

  it('the close button dismisses a toast at once', async () => {
    const r = await render(<UndoToast />)
    act(() => showBulkToast('3 tasks rescheduled', 'u1'))
    const close = toastEl()!.querySelector<HTMLButtonElement>('button[data-toast-dismiss]')!
    expect(close.getAttribute('aria-label')).toBe('Dismiss')
    act(() => { close.click() })
    expect(toastEl()).toBeNull()
    await r.unmount()
  })

  it('Escape with focus inside dismisses it and gives focus back to where it was', async () => {
    const before = document.createElement('button')
    document.body.append(before)
    before.focus()
    const r = await render(<UndoToast />)
    act(() => showUndoToast('Task completed', 'u1'))
    const undo = toastEl()!.querySelector<HTMLButtonElement>('[data-toast-undo]')!
    act(() => { undo.focus(); undo.dispatchEvent(new FocusEvent('focusin', { bubbles: true, relatedTarget: before })) })
    act(() => { undo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
    expect(toastEl()).toBeNull()
    expect(document.activeElement).toBe(before)
    await r.unmount()
  })
})
