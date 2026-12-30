// Settings → About in a shell with native surfaces (bridge-contract task 3.6): the version 2
// channel's state and the messages it dropped, on this device only.
import { SettingRow } from '../ui'
import { t } from '../lib/i18n'
import { rowCopy } from '../lib/settingsCopy'
import type { ChannelState } from '../lib/shellChannelState'

export function ChannelRow({ state }: { state: ChannelState | null }) {
  if (!state) return null
  const dropped = Object.entries(state.dropped).filter(([, n]) => n > 0).map(([reason, n]) => `${reason} ${n}`).join(', ')
  const copy = rowCopy('about', 'channel', { values: { list: dropped } })
  return (
    <SettingRow id="about-channel" label={copy.label} inline icon="activity"
      description={dropped && <span data-about-channel-dropped>{copy.description}</span>}
      control={<span data-setting-status className="flex items-center gap-2 text-meta tabular-nums text-muted">
        <span aria-hidden="true" className={`size-2 rounded-full ${state.open ? 'bg-success' : 'bg-muted'}`} />
        {state.open ? `${t('On')} · ${state.schema}` : t('Off')}
      </span>} />
  )
}
