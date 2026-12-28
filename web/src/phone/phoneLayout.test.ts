// @vitest-environment happy-dom
import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { getMeta } from '../lib/db'
import { applyNativeDisplayPatch } from '../app/views/MobileDisplaySheet'

it('keeps native Today and Inbox board choices separate through list changes and reset', async () => {
  const read = (view: string) => getMeta('phone-board:' + view, '')
  await applyNativeDisplayPatch('/today', 'today', 'layout=board')
  expect(await read('today')).toBe('today')
  expect(await read('inbox')).toBe('')
  await applyNativeDisplayPatch('/inbox', 'inbox', 'layout=board')
  await applyNativeDisplayPatch('/today', 'today', 'layout=list')
  expect(await read('today')).toBe('')
  expect(await read('inbox')).toBe('inbox')
  await applyNativeDisplayPatch('/inbox', 'inbox', 'reset=1')
  expect(await read('inbox')).toBe('')
})
