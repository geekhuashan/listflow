// The refusal banner of a signed app (OpenSpec change signed-web-app, design D10 and D18).
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'
import { officialFingerprints } from '../lib/appTrust'
import { UpdateBanner } from './UpdateBanner'
import RefusedBanner from './RefusedBanner'
import { currentRefusal, dismissRefusal, useWorkerChanged, resetAppUpdate, updateReason, watchAppUpdates } from '../lib/appUpdate'

it('computes the official fingerprints from the build keys', async () => {
  expect(await officialFingerprints([])).toEqual([])
})

describe('the refusal banner', () => {
  afterEach(() => { resetAppUpdate(); dismissRefusal() })

  it('shows what the worker refused, with its cause and the help page, and no reload', () => {
    const sw = Object.assign(new EventTarget(), { controller: null }) as unknown as ServiceWorkerContainer
    watchAppUpdates(Object.assign(new EventTarget(), { location: { reload: () => {} } }), sw)
    expect(renderToStaticMarkup(<UpdateBanner />)).toBe('')
    sw.dispatchEvent(Object.assign(new Event('message'), { data: { type: 'opentodo-app', state: 'refused', ownKey: false, check: { at: 0, version: '1.4.0', passed: false, cause: 'older', refused: true } } }))
    const html = renderToStaticMarkup(<RefusedBanner refused={currentRefusal()!} />)
    expect(html).toContain('data-update-banner="refused"')
    expect(html).toContain('This update wasn&#x27;t installed. The server went back to an older version.')
    expect(html).toContain('What to do')
    expect(html).not.toContain('Reload to update')
    dismissRefusal()
    expect(currentRefusal()).toBeNull()
    expect(renderToStaticMarkup(<UpdateBanner />)).toBe('')
  })

  it('shows the reload prompt when the worker installed a new version', () => {
    const sw = Object.assign(new EventTarget(), { controller: { postMessage: () => {} } }) as unknown as ServiceWorkerContainer
    watchAppUpdates(Object.assign(new EventTarget(), { location: { reload: () => {} } }), sw)
    sw.dispatchEvent(Object.assign(new Event('message'), { data: { type: 'opentodo-app', state: 'ready', version: '1.4.0' } }))
    expect(updateReason()).toBe('release')
  })

  it('asks the worker to check on start and when the tab comes back online or into focus', () => {
    const sent: unknown[] = []
    const sw = Object.assign(new EventTarget(), { controller: { postMessage: (m: unknown) => sent.push(m) } }) as unknown as ServiceWorkerContainer
    const win = Object.assign(new EventTarget(), { location: { reload: () => {} } })
    watchAppUpdates(win, sw)
    win.dispatchEvent(new Event('online'))
    win.dispatchEvent(new Event('focus'))
    expect(sent).toEqual([{ type: 'opentodo-app', check: true }, { type: 'opentodo-app', check: true }, { type: 'opentodo-app', check: true }])
  })

  it('shows each refusal once, though the worker answers every check with it', () => {
    const sw = Object.assign(new EventTarget(), { controller: { postMessage: () => {} } }) as unknown as ServiceWorkerContainer
    watchAppUpdates(Object.assign(new EventTarget(), { location: { reload: () => {} } }), sw)
    const refused = () => sw.dispatchEvent(Object.assign(new Event('message'), { data: { type: 'opentodo-app', state: 'refused', ownKey: false, check: { at: 42, version: '1.4.0', passed: false, cause: 'changed-file', path: 'index.html', refused: true } } }))
    refused()
    expect(renderToStaticMarkup(<RefusedBanner refused={currentRefusal()!} />)).toContain('This update wasn&#x27;t installed. A proxy or the server changed the app&#x27;s files.')
    dismissRefusal()
    refused()
    expect(currentRefusal()).toBeNull()
  })

  it('warns about a server worker that no verified list names, without a reload or a help link (D8)', async () => {
    const sw = Object.assign(new EventTarget(), { controller: { postMessage: () => {} } }) as unknown as ServiceWorkerContainer
    watchAppUpdates(Object.assign(new EventTarget(), { location: { reload: () => {} } }), sw, Date.now, () => true, async () => true)
    sw.dispatchEvent(new Event('controllerchange'))
    await new Promise((r) => setTimeout(r, 0))
    const Warned = () => <>{String(useWorkerChanged())}</>
    expect(renderToStaticMarkup(<Warned />)).toBe('true')
    const html = renderToStaticMarkup(<RefusedBanner refused={null} workerChanged />)
    expect(html).toContain('data-update-banner="worker-changed"')
    expect(html).toContain('This server changed how the app checks updates. Don&#x27;t enter your passphrase, and ask the server&#x27;s operator.')
    expect(html).not.toContain('Reload to update')
    expect(html).not.toContain('What to do')
    // With a refusal too, both are said: the warning first, then the cause and the help page.
    const both = renderToStaticMarkup(<RefusedBanner refused={{ ownKey: false, check: { at: 1, version: '1.4.0', passed: false, cause: 'older', refused: true } }} workerChanged />)
    const warning = both.indexOf('This server changed how the app checks updates.')
    expect(warning).toBeGreaterThan(-1)
    expect(both.indexOf('This update wasn&#x27;t installed. The server went back to an older version.')).toBeGreaterThan(warning)
    expect(both).toContain('What to do')
  })
})
