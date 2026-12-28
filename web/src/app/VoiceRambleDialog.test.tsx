// @vitest-environment happy-dom
import 'fake-indexeddb/auto'
import { act } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../lib/db'
import { click, render, waitFor } from '../ui/test-utils'
import { VoiceRambleHost } from './VoiceRambleDialog'

class Recorder {
  static current: Recorder | null = null
  state = 'inactive'
  mimeType = 'audio/webm'
  ondataavailable?: (event: { data: Blob }) => void
  onstop?: () => void
  start() { Recorder.current = this; this.state = 'recording' }
  pause() { this.state = 'paused' }
  resume() { this.state = 'recording' }
  stop() {
    this.state = 'inactive'
    this.ondataavailable?.({ data: new Blob([new Uint8Array(512)]) })
    this.onstop?.()
  }
}

const track = { stop: vi.fn() }
const stream = { getTracks: () => [track] }
const send = vi.fn(async () => new Response(JSON.stringify({ transcript: 'milk', tasks: [{ title: 'Milk' }] })))
const original = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices')
const request = vi.fn(async () => stream)
beforeEach(async () => {
  await db.delete()
  await db.open()
  vi.clearAllMocks()
  Recorder.current = null
  vi.stubGlobal('fetch', send)
  vi.stubGlobal('MediaRecorder', Recorder)
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: request } })
  history.replaceState(null, '', '/?ramble=1')
})
afterEach(() => {
  vi.unstubAllGlobals()
  if (original) Object.defineProperty(navigator, 'mediaDevices', original)
  else Reflect.deleteProperty(navigator, 'mediaDevices')
  history.replaceState(null, '', '/')
})

it('holds an automatically stopped clip locally until submission, then opens review', async () => {
  const r = await render(<VoiceRambleHost route={{ view: 'inbox' }} />)
  await waitFor(() => !!Recorder.current)
  await act(async () => Recorder.current!.stop())
  expect(track.stop).toHaveBeenCalledOnce()
  expect(send).not.toHaveBeenCalled()
  await click(document.querySelector('[data-ramble-send]')!)
  await waitFor(() => !!document.querySelector('[data-ramble-confirm]'))
  expect(send).toHaveBeenCalledOnce()
  expect(await db.tasks.count()).toBe(0)
  await r.unmount()
})

it('releases the microphone if permission arrives after closing the dialog', async () => {
  let allow!: (s: typeof stream) => void
  request.mockImplementationOnce(() => new Promise((resolve) => { allow = resolve }))
  const r = await render(<VoiceRambleHost route={{ view: 'inbox' }} />)
  await waitFor(() => request.mock.calls.length > 0)
  await r.unmount()
  await act(async () => allow(stream))
  expect(track.stop).toHaveBeenCalledOnce()
  expect(Recorder.current).toBeNull()
  expect(send).not.toHaveBeenCalled()
})

it('pauses and resumes the same recording without uploading it', async () => {
  const r = await render(<VoiceRambleHost route={{ view: 'inbox' }} />)
  await waitFor(() => !!document.querySelector('[data-ramble-pause]'))
  await click(document.querySelector('[data-ramble-pause]')!)
  expect(Recorder.current?.state).toBe('paused')
  await click(document.querySelector('[data-ramble-pause]')!)
  expect(Recorder.current?.state).toBe('recording')
  expect(request).toHaveBeenCalledOnce()
  await r.unmount()
  expect(send).not.toHaveBeenCalled()
})
