// Settings → About: clean personal self-hosted Listflow status card (native app
// version & server origin, server build version, native bridge channel, Help,
// Feedback, and GitHub repository), without upstream Discord/X/Coffee/English-news clutter.
import { useEffect, useRef } from 'react'
import { Badge, Button, LinkButton, Notice, SettingRow, SettingsSection } from '../ui'

import { t } from '../lib/i18n'
import type { User } from '../lib/types'
import { navigate } from './router'
import { REPO_URL } from './WelcomeDialog'
import { openFeedback } from '../lib/feedbackRequest'
import { cardCopy } from '../lib/settingsCopy'
import { shell, shellOutdated, type OpenTodoShell } from '../lib/shell'
import { useServerVersion } from '../lib/serverVersion'
import { newsSeen, newsVersionToRecord } from '../lib/whatsNew'
import { ChannelRow } from './ChannelRow'
import { useChannelState } from '../lib/shellChannelState'
import { channelOffered } from './ShellChannelGate'

const PLATFORM_NAME: Record<OpenTodoShell['platform'], string> = { android: 'Android', ios: 'iOS', desktop: 'desktop' }

/**
 * The native shell this page runs in (native-shells): its name and version, the exact server
 * address it opened, and a notice when it is older than this server expects.
 */
export function ShellAppRow({ app }: { app: { platform: OpenTodoShell['platform']; version: string; outdated: boolean; server?: string } | null }) {
  if (!app) return null
  return (
    <>
      <SettingRow
        id="about-shell"
        label={t('Listflow for {platform}', { platform: PLATFORM_NAME[app.platform] ?? app.platform })}
        description={app.server && <span className="break-all" data-about-shell-server>{app.server}</span>}
        status={<Badge hue="slate">{app.version}</Badge>}
      />
      {app.outdated && (
        <Notice tone="warning">
          {t('This app is older than this server expects. Update Listflow to keep everything working.')}
        </Notice>
      )}
    </>
  )
}

export function AboutSection({ user: _user }: { user: User }) {
  const rawVersion = useServerVersion()
  const s = shell()
  const cleanVersion = rawVersion && rawVersion !== 'dev' ? rawVersion : (s?.app ?? rawVersion)
  const app = s ? { platform: s.platform, version: s.app, outdated: shellOutdated(), server: window.location.origin } : null
  const channel = useChannelState()
  // The new-version dot leads here: leaving About records the version, so the dot goes (whats-new D2).
  // The server may answer late: the last version wins.
  const news = useRef(newsVersionToRecord(rawVersion))
  news.current = newsVersionToRecord(rawVersion)
  useEffect(() => () => { if (news.current) newsSeen.set(news.current) }, [])

  return (
    <SettingsSection {...cardCopy('about', { variant: cleanVersion ? 'version' : 'plain', values: { version: cleanVersion } })}>
      <ShellAppRow app={app} />
      {cleanVersion && (
        <SettingRow
          id="about-server-version"
          label={t('Server')}
          description={!app && typeof window !== 'undefined' ? <span className="break-all">{window.location.origin}</span> : undefined}
          status={<Badge hue="green">{cleanVersion}</Badge>}
        />
      )}
      <ChannelRow state={channelOffered() ? channel : null} />
      <div className="flex flex-wrap gap-2 py-3.5" data-about-links>
        <Button size="sm" onClick={() => navigate({ view: 'help' })} data-about-help>
          {t('Open Help')}
        </Button>
        <Button size="sm" onClick={openFeedback} data-about-feedback>
          {t('Feedback')}
        </Button>
        <LinkButton href={REPO_URL} external size="sm" className="gap-1.5 whitespace-nowrap" data-about-link="source">
          GitHub
        </LinkButton>
      </div>
    </SettingsSection>
  )
}
