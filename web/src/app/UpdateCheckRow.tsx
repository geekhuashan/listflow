import { useState } from 'react'
import { api } from '../lib/api'
import { compareVersions } from '../lib/appCode'
import { t } from '../lib/i18n'
import { rowCopy } from '../lib/settingsCopy'
import type { OpenTodoShell } from '../lib/shell'
import { releaseUrl } from '../lib/whatsNew'
import { Button, Icon, LinkButton } from '../ui'
import { REPO_URL } from './WelcomeDialog'

type Release = Awaited<ReturnType<typeof api.checkForUpdates>>
type Android = Pick<OpenTodoShell, 'app' | 'store'>

// Unknown development builds cannot establish that the device is current.
function newerThan(installed: string, latest: string): boolean | null {
  const version = installed.replace(/^v/, '')
  if (version === '0.0.0-dev' || compareVersions(version, '') === 0) return null
  return compareVersions(version, latest) < 0
}

/** The installed Android package and the server can be upgraded independently. */
export function UpdateCheckRow({ android }: { android: Android | null }) {
  const [result, setResult] = useState<'idle' | 'checking' | 'failed' | Release>('idle')
  const checking = result === 'checking'
  const release = typeof result === 'object' ? result : null
  const appUpdate = release && android ? newerThan(android.app, release.version) : false
  const serverUpdate = release && newerThan(release.server, release.version)

  async function check() {
    if (checking) return
    setResult('checking')
    try {
      const latest = await api.checkForUpdates()
      if (typeof latest.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(latest.version) ||
        typeof latest.server !== 'string' || typeof latest.android !== 'boolean') {
        setResult('failed')
        return
      }
      setResult(latest)
    } catch {
      setResult('failed')
    }
  }

  const download = appUpdate && (android?.store === 'play' || release?.android)
  return (
    <div id="about-updates" tabIndex={-1} className="min-w-0 py-4 outline-none">
      <Button icon="refresh-cw" size="lg" variant={download ? 'secondary' : 'primary'} className="w-full rounded-xl" busy={checking} onClick={check}>
        {checking ? t('Checking…') : result === 'failed' ? t('Try again') : rowCopy('about', 'updates').label}
      </Button>
      <div role="status" aria-live="polite" aria-atomic="true" className="text-meta text-default">
        {result === 'failed' && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <Icon name="circle-alert" size="sm" />
              {t('Could not check for updates.')}
            </span>
            <LinkButton size="sm" external href={`${REPO_URL}/releases/latest`}>{t('Open on GitHub')}</LinkButton>
          </div>
        )}
        {release && (
          <div className="mt-4 space-y-3" data-about-result>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium tabular-nums text-strong" data-setting-status>
                {t('Latest release {version}', { version: release.version })}
              </span>
              {appUpdate === false && serverUpdate === false && (
                <span className="inline-flex items-center gap-1.5 font-medium text-success">
                  <Icon name="circle-check-big" size="sm" />
                  {t('Up to date')}
                </span>
              )}
            </div>
            {(appUpdate || serverUpdate) && (
              <div className="space-y-1.5">
                {appUpdate && <div className="flex items-center gap-2"><Icon name="smartphone" className="text-muted" size="sm" />{t('App update available')}</div>}
                {serverUpdate && <div className="flex items-center gap-2"><Icon name="server" className="text-muted" size="sm" />{t('Server update available')}</div>}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {appUpdate && android?.store === 'play' && (
                <LinkButton variant="primary" size="md" external href="https://play.google.com/store/apps/details?id=app.opentodo">
                  {t('Open {name}', { name: 'Google Play' })}
                </LinkButton>
              )}
              {appUpdate && android?.store !== 'play' && release.android && (
                <LinkButton size="md" variant="primary" icon="download" external href={`${REPO_URL}/releases/download/v${release.version}/Listflow-v${release.version}-android-release.apk`}>
                  {t('Download {name}', { name: 'APK' })}
                </LinkButton>
              )}
              <LinkButton size="sm" variant="ghost" external href={releaseUrl(release.version)}>{t('Release notes on GitHub')}</LinkButton>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
