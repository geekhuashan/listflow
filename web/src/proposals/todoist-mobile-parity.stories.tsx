import type { Meta, StoryObj } from '@storybook/react-vite'
import { BrandMark, Icon, type IconName } from '../ui'

const meta: Meta = {
  title: 'Proposals/todoist-mobile-parity',
  tags: ['no-visual'],
  parameters: { layout: 'centered' },
}
export default meta

const tasks = [
  { title: 'Prepare the weekly family plan', time: '09:30', project: 'Personal', color: '#7c3aed' },
  { title: 'Review the Listflow API checklist', project: 'Listflow', color: '#2563eb' },
  { title: 'Pick up groceries for dinner', time: '18:00', project: 'Home', color: '#16a34a' },
]

function Row({ title, time, project, color }: (typeof tasks)[number]) {
  return (
    <div className="flex min-h-12 items-start border-b border-soft px-4">
      <button type="button" aria-label={`Complete ${title}`} className="flex h-12 w-12 shrink-0 items-center justify-center">
        <span className="size-5 rounded-full border-2 border-p1" />
      </button>
      <button type="button" className="flex min-w-0 flex-1 items-center justify-between gap-3 py-2 text-start">
        <span className="min-w-0">
          <span className="block truncate text-body text-strong">{title}</span>
          <span className="mt-0.5 flex items-center gap-1.5 text-meta text-muted"><span className="size-1.5 rounded-full" style={{ background: color }} />{project}</span>
        </span>
        {time && <span className="shrink-0 text-meta text-muted">{time}</span>}
      </button>
    </div>
  )
}

function Tab({ icon, label, active }: { icon: IconName; label: string; active?: boolean }) {
  return <span className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-meta ${active ? 'text-accent' : 'text-muted'}`}><Icon name={icon} size="sm" /><span>{label}</span></span>
}

export const PhoneLight: StoryObj = {
  render: () => (
    <div className="w-[390px] overflow-hidden rounded-[24px] border border-default bg-canvas text-default">
      <div className="flex h-12 items-center justify-between border-b border-soft px-3"><div className="flex items-center gap-2"><BrandMark size={20} /><span className="sr-only">Listflow</span></div><Icon name="ellipsis" size="md" className="text-muted" /></div>
      <main>
        <div className="px-4 pb-4 pt-5"><h1 className="text-display text-strong">Today</h1><p className="mt-1 text-prose text-muted">December 22 · Tuesday</p></div>
        <div className="border-t border-soft">{tasks.map((task) => <Row key={task.title} {...task} />)}</div>
      </main>
      <button type="button" aria-label="Add task" className="mx-auto my-4 flex size-14 items-center justify-center rounded-full bg-accent text-on-accent shadow-3"><Icon name="plus" size="lg" /></button>
      <nav aria-label="Primary destinations" className="flex border-t border-soft bg-surface px-2"><Tab icon="calendar-check" label="Today" active /><Tab icon="calendar-days" label="Upcoming" /><Tab icon="search" label="Search" /><Tab icon="list" label="Browse" /></nav>
    </div>
  ),
}
