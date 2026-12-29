// Settings → About: clean personal self-hosted Listflow status card (native app
// version & server origin, server build version, native bridge channel, Help,
// Feedback, and GitHub repository), without upstream Discord/X/Coffee/English-news clutter.
import { useEffect, useRef } from 'react'
import { BrandMark, BrandWordmark, Button, LinkButton, Notice, SettingRow, SettingsSection } from '../ui'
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
import { UpdateCheckRow } from './UpdateCheckRow'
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
        icon={app.platform === 'desktop' ? 'monitor' : 'smartphone'}
        inline
        label={t('Listflow for {platform}', { platform: PLATFORM_NAME[app.platform] ?? app.platform })}
        description={app.server && <span dir="ltr" className="break-all" data-about-shell-server>{app.server}</span>}
        control={<span dir="ltr" className="text-body tabular-nums text-muted" data-setting-status>{app.version}</span>}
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
  const cleanVersion = rawVersion || s?.app
  const app = s ? { platform: s.platform, version: s.app, outdated: shellOutdated(), server: rawVersion ? undefined : window.location.origin } : null
  const channel = useChannelState()
  // The new-version dot leads here: leaving About records the version, so the dot goes (whats-new D2).
  // The server may answer late: the last version wins.
  const news = useRef(newsVersionToRecord(rawVersion))
  news.current = newsVersionToRecord(rawVersion)
  useEffect(() => () => { if (news.current) newsSeen.set(news.current) }, [])

  return (
    <div data-listflow-about className="mx-auto w-full max-w-lg">
      <div aria-hidden="true" className="flex flex-col items-center gap-3 pb-6 pt-4">
        <BrandMark variant="colour" size={32} className="size-[4.5rem]" />
        <BrandWordmark className="text-display tracking-tight" />
      </div>
      <SettingsSection {...cardCopy('about', { variant: cleanVersion ? 'version' : 'plain', values: { version: cleanVersion } })}>
        <ShellAppRow app={app} />
        {rawVersion && (
          <SettingRow
            id="about-server-version"
            icon="server"
            inline
            label={t('Server')}
            description={typeof window !== 'undefined' ? <span dir="ltr" className="break-all" data-about-shell-server>{window.location.origin}</span> : undefined}
            control={<span dir="ltr" className="text-body tabular-nums text-muted" data-setting-status>{rawVersion}</span>}
          />
        )}
        <UpdateCheckRow android={s?.platform === 'android' ? s : null} />
        <ChannelRow state={channelOffered() ? channel : null} />
        <div className="grid grid-cols-3 gap-1 py-2" data-about-links>
          <Button id="about-help" size="sm" icon="circle-help" variant="ghost" onClick={() => navigate({ view: 'help' })} data-about-help>
            {t('Open Help')}
          </Button>
          <Button id="about-feedback" size="sm" icon="message-circle" variant="ghost" onClick={openFeedback} data-about-feedback>
            {t('Feedback')}
          </Button>
          <LinkButton id="about-source" href={REPO_URL} external size="sm" variant="ghost" data-about-link="source">
            GitHub
          </LinkButton>
        </div>
      </SettingsSection>
    </div>
  )
}
