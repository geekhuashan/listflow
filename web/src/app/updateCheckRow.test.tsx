// @vitest-environment happy-dom
import 'fake-indexeddb/auto'
import { act } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '../lib/api'
import { click, render } from '../ui/test-utils'
import { UpdateCheckRow } from './UpdateCheckRow'

const current = '1.26.13'
const release = { version: current, android: true, server: current }
const download = 'https://github.com/geekhuashan/listflow/releases/download/v1.26.13/Listflow-v1.26.13-android-release.apk'
const button = () => document.querySelector<HTMLButtonElement>('#about-updates button')!
const links = () => Array.from(document.querySelectorAll<HTMLAnchorElement>('#about-updates a'), a => a.href)
const text = () => document.querySelector('#about-updates')!.textContent

afterEach(() => { vi.restoreAllMocks() })

describe('About updates', () => {
  it('only checks on request and ignores repeated taps until the response', async () => {
    const pending = Promise.withResolvers<typeof release>()
    const check = vi.spyOn(api, 'checkForUpdates').mockReturnValueOnce(pending.promise)
    await render(<UpdateCheckRow android={{ app: 'v1.26.9' }} />)
    expect(check).not.toHaveBeenCalled()
    await click(button())
    await click(button())
    expect(check).toHaveBeenCalledTimes(1)
    expect(button().getAttribute('aria-busy')).toBe('true')
    await act(async () => { pending.resolve(release) })
    expect(text()).toContain('Latest release 1.26.13')
    expect(text()).toContain('App update available')
    expect(text()).not.toContain('Server update available')
    expect(links()).toContain(download)
    for (const a of document.querySelectorAll('#about-updates a')) {
      expect(a.getAttribute('rel')).toContain('noreferrer')
      expect(a.getAttribute('target')).toBe('_blank')
    }
  })

  it('separates the server from the Android package, including a browser with no package', async () => {
    vi.spyOn(api, 'checkForUpdates').mockResolvedValue({ ...release, server: '1.25.99' })
    for (const android of [null, { app: current }, { app: '1.26.14' }]) {
      const row = await render(<UpdateCheckRow android={android} />)
      await click(button())
      expect(text()).toContain('Server update available')
      expect(text()).not.toContain('App update available')
      expect(links()).toEqual(['https://github.com/geekhuashan/listflow/releases/tag/v1.26.13'])
      await row.unmount()
    }
  })

  it('does not offer a downgrade, cross-store APK, or non-existent file', async () => {
    vi.spyOn(api, 'checkForUpdates').mockResolvedValueOnce(release).mockResolvedValueOnce(release)
      .mockResolvedValueOnce({ ...release, android: false })
    const row = await render(<UpdateCheckRow android={{ app: '1.30.0' }} />)
    await click(button())
    expect(text()).toContain('Up to date')
    expect(links()).not.toContain(download)
    await row.rerender(<UpdateCheckRow android={{ app: '1.26.12', store: 'play' }} />)
    await click(button())
    expect(links()).toContain('https://play.google.com/store/apps/details?id=app.opentodo')
    expect(links()).not.toContain(download)
    await row.rerender(<UpdateCheckRow android={{ app: '1.26.12' }} />)
    await click(button())
    expect(links()).not.toContain(download)
  })

  it('offers retry on network and malformed responses, with no false success', async () => {
    vi.spyOn(api, 'checkForUpdates').mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ ...release, version: '../other' }).mockResolvedValueOnce(release)
    await render(<UpdateCheckRow android={{ app: current }} />)
    for (let i = 0; i < 2; i++) {
      await click(button())
      expect(text()).toContain('Could not check for updates.')
      expect(button().textContent).toContain('Try again')
      expect(text()).not.toContain('Up to date')
      expect(links()).toEqual(['https://github.com/geekhuashan/listflow/releases/latest'])
    }
    await click(button())
    expect(text()).toContain('Up to date')
  })

  it('can show a published version without promising that dev builds are current', async () => {
    vi.spyOn(api, 'checkForUpdates').mockResolvedValue({ ...release, server: 'dev' })
    await render(<UpdateCheckRow android={{ app: '0.0.0-dev' }} />)
    await click(button())
    expect(text()).toContain('Latest release 1.26.13')
    expect(text()).not.toContain('Up to date')
    expect(links()).not.toContain(download)
  })
})
