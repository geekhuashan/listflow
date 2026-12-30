import type { Meta, StoryObj } from '@storybook/react-vite'
import { Icon } from '../ui'

const meta: Meta = {
  title: 'Proposals/phone-project-board',
  tags: ['no-visual'],
  parameters: { layout: 'centered' },
}
export default meta

function PortraitBoard({ empty = false }: { empty?: boolean }) {
  const tasks = empty ? [] : ['Select a trail', 'Check the train timetable', 'Pack a picnic']
  return (
    <div className="flex h-[760px] w-[min(100vw,390px)] flex-col bg-canvas text-strong dark:bg-[#222]">
      <div className="flex h-15 items-center gap-5 px-4">
        <Icon name="arrow-left" size="md" />
        <h1 className="flex-1 text-lg font-semibold">⛰ Weekend</h1>
        <Icon name="users" size="md" /><Icon name="kanban" size="md" /><Icon className="rotate-90" name="ellipsis" size="md" />
      </div>
      <div className="mt-3 flex-1 px-5">
        <div className="flex h-12 items-center gap-2">
          <h2 className="font-semibold">{empty ? '🔥 In progress' : '🧭 Planning'}</h2>
          {!empty && <span className="text-meta text-muted">{tasks.length}</span>}
          <Icon className="ms-auto rotate-90" name="ellipsis" size="md" />
        </div>
        <div className="space-y-2">
          {tasks.map((title) => <div key={title} className="flex min-h-11 items-center gap-3 rounded-[10px] border border-default bg-surface px-3.5 text-body dark:border-[#404040] dark:bg-[#282828]">
            <span className="size-5 rounded-full border-2 border-muted" />{title}
          </div>)}
          <div className="flex h-9 items-center justify-center gap-2 rounded-[10px] bg-sunken text-body dark:bg-[#404040]"><Icon name="plus" size="sm" />Add task</div>
        </div>
      </div>
      <div className="flex h-12 items-center justify-center gap-2">
        {[0, 1, 2, 3, 4].map((n) => <span key={n} className={`size-2 rounded-full bg-current ${n === (empty ? 2 : 1) ? '' : 'opacity-30'}`} />)}
        <Icon name="plus" size="xs" />
      </div>
      <div className="flex h-16 items-center bg-surface dark:bg-[#262626]">
        {(['inbox', 'calendar-check', 'calendar-days', 'browse-active'] as const).map((icon, i) => (
          <div key={icon} className={`flex flex-1 flex-col items-center gap-1 text-xs ${i === 3 ? 'text-accent' : 'text-muted'}`}>
            <Icon name={icon} size={22} />{['Inbox', 'Today', 'Upcoming', 'Browse'][i]}
          </div>
        ))}
      </div>
    </div>
  )
}

export const Populated: StoryObj = { render: () => <PortraitBoard /> }
export const Empty: StoryObj = { render: () => <PortraitBoard empty /> }
