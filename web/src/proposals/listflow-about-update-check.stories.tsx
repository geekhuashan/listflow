import type { Meta, StoryObj } from '@storybook/react-vite'
import { BrandMark, BrandWordmark, Button, Icon } from '../ui'

const meta: Meta = {
  title: 'Proposals/listflow-about-update-check',
  tags: ['no-visual', '!autodocs'],
  parameters: { layout: 'fullscreen' },
}
export default meta

function Example({ compact = false }: { compact?: boolean }) {
  const brand = (
    <div className={compact ? 'flex items-center gap-4 py-6' : 'flex flex-col items-center gap-3 pb-6 pt-4'}>
      <BrandMark variant="colour" size={32} className={compact ? 'size-14' : 'size-[4.5rem]'} />
      <div className={compact ? '' : 'text-center'}>
        <BrandWordmark className="text-[1.625rem] leading-8 tracking-tight" />
        {compact && <div className="mt-1 text-meta text-muted">todo.example.com</div>}
      </div>
    </div>
  )
  const versions = (
    <div className="divide-y divide-soft">
      {([['smartphone', 'Android 应用'], ['server', '服务端']] as const).map(([icon, label]) => (
        <div key={label} className="flex min-h-14 items-center gap-3 py-3">
          <Icon name={icon} className="text-muted" />
          <div className="min-w-0 grow">
            <div className="text-body font-medium">{label}</div>
            {!compact && icon === 'server' && <div className="mt-0.5 text-meta text-muted">https://todo.example.com</div>}
          </div>
          <span className="text-body tabular-nums text-muted">1.26.13</span>
        </div>
      ))}
    </div>
  )
  const links = (
    <div className="divide-y divide-soft">
      {([['circle-help', '帮助中心'], ['message-circle', '意见反馈'], ['code', 'GitHub']] as const).map(([icon, label]) => (
        <button key={label} type="button" className="flex min-h-14 w-full items-center gap-3 text-left text-body">
          <Icon name={icon} className={compact ? 'text-accent' : 'text-muted'} />
          <span className="grow">{label}</span>
          <Icon name={icon === 'code' ? 'external-link' : 'chevron-right'} size="sm" className="text-muted" />
        </button>
      ))}
    </div>
  )
  return (
    <div className="min-h-[43rem] bg-canvas text-strong">
      <div className="mx-auto max-w-[32rem] px-4 pb-8">
        <div className="flex h-14 items-center gap-5"><Icon name="arrow-left" size="lg" className="text-muted" /><h1 className="text-xl font-medium">关于</h1></div>
        {compact ? (
          <div className="divide-y divide-soft">
            <div className="flex items-center justify-between gap-2">{brand}<Button size="sm" variant="secondary">检查更新</Button></div>
            {versions}
            {links}
          </div>
        ) : (
          <>
            {brand}
            <div className="rounded-2xl border border-soft bg-surface px-4 pb-4">
              {versions}
              <Button size="lg" className="mt-2 w-full" icon="refresh-cw" variant="primary">检查更新</Button>
            </div>
            <div className="mt-4 rounded-2xl border border-soft bg-surface px-4">{links}</div>
          </>
        )}
      </div>
    </div>
  )
}
export const ACentered: StoryObj = { name: 'A · Centred mark', render: () => <Example /> }
export const BCompact: StoryObj = { name: 'B · Compact header', render: () => <Example compact /> }
