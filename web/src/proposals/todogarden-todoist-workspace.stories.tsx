import type { Meta, StoryObj } from '@storybook/react-vite'
import { useEffect, useState, type ReactNode } from 'react'
import { BrandMark, Button, Icon, IconButton, type IconName } from '../ui'

const meta: Meta = {
  title: 'Proposals/TodoGarden Todoist workspace',
  tags: ['no-visual'],
}
export default meta

type Task = { id: string; title: string; date?: string; project?: string; label?: string; priority?: 1 | 2 | 3 }

const TASKS: Task[] = [
  { id: '1', title: 'Prepare the weekly family plan', date: 'Today', project: 'Personal', label: 'planning', priority: 1 },
  { id: '2', title: 'Review the TodoGarden API checklist', date: 'Today', project: 'TodoGarden', priority: 2 },
  { id: '3', title: 'Pick up groceries for dinner', date: 'Tomorrow', project: 'Home', label: 'errands' },
]

function Check({ done, onClick }: { done: boolean; onClick: () => void }) {
  return <button type="button" aria-label={done ? 'Reopen task' : 'Complete task'} onClick={onClick} className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${done ? 'border-accent bg-accent text-on-accent' : 'border-p1 text-transparent hover:bg-accent-soft'}`}><Icon name="check" size="xs" /></button>
}

function TaskLine({ task, done, onToggle }: { task: Task; done: boolean; onToggle: () => void }) {
  return <div className="group flex min-w-0 items-start gap-3 rounded-control px-2 py-2 hover:bg-hover">
    <Check done={done} onClick={onToggle} />
    <button type="button" className="min-w-0 flex-1 text-start">
      <span className={`block text-body ${done ? 'text-faint line-through' : 'text-strong'}`}>{task.title}</span>
      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-meta text-muted">
        {task.date && <span className={task.date === 'Today' ? 'text-accent' : ''}>{task.date}</span>}
        {task.project && <span className="inline-flex items-center gap-1"><span className="size-1.5 rounded-full bg-hue-solid" data-hue="blue" />{task.project}</span>}
        {task.label && <span className="text-hue" data-hue="orange">@{task.label}</span>}
      </span>
    </button>
    {task.priority && <span className={`text-meta font-semibold ${task.priority === 1 ? 'text-p1' : task.priority === 2 ? 'text-p2' : 'text-p3'}`}>P{task.priority}</span>}
  </div>
}

function SidebarLink({ icon, children, active, count }: { icon: IconName; children: ReactNode; active?: boolean; count?: number }) {
  return <button type="button" className={`flex min-h-9 w-full items-center gap-2 rounded-control px-2 text-start text-body ${active ? 'bg-selected text-strong font-medium' : 'text-muted hover:bg-hover hover:text-default'}`}><Icon name={icon} size="sm" /><span className="min-w-0 flex-1 truncate">{children}</span>{count !== undefined && <span className="text-meta text-faint">{count}</span>}</button>
}

function useNarrowViewport() {
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 640)
  useEffect(() => {
    const update = () => setNarrow(window.innerWidth <= 640)
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  return narrow
}

function Workspace({ phone = false, dark = false }: { phone?: boolean; dark?: boolean }) {
  const [done, setDone] = useState<string[]>([])
  const narrow = useNarrowViewport()
  const compact = phone || narrow
  const toggle = (id: string) => setDone((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
  return <div data-theme={dark ? 'dark' : 'light'} className={`flex min-h-[680px] overflow-hidden bg-canvas text-default ${compact ? 'w-[390px] rounded-[28px]' : 'w-full rounded-surface border border-default'}`}>
    {!compact && <aside className="w-64 shrink-0 border-e border-default bg-sidebar p-4">
      <div className="mb-5 flex items-center gap-2 px-2 text-strong"><BrandMark size={24} /><span className="font-semibold">TodoGarden</span></div>
      <Button variant="primary" icon="plus" className="mb-4 w-full justify-center">Add task</Button>
      <nav className="space-y-0.5" aria-label="Primary navigation">
        <SidebarLink icon="inbox" count={4}>Inbox</SidebarLink>
        <SidebarLink icon="calendar-check" active count={6}>Today</SidebarLink>
        <SidebarLink icon="calendar-days">Upcoming</SidebarLink>
        <SidebarLink icon="search">Search</SidebarLink>
      </nav>
      <div className="mt-7 px-2 text-hint font-semibold uppercase tracking-wide text-faint">Projects</div>
      <nav className="mt-1 space-y-0.5"><SidebarLink icon="folder">TodoGarden</SidebarLink><SidebarLink icon="folder">Personal</SidebarLink><SidebarLink icon="folder">Home</SidebarLink></nav>
      <div className="mt-7 px-2 text-hint font-semibold uppercase tracking-wide text-faint">Labels</div>
      <nav className="mt-1 space-y-0.5"><SidebarLink icon="tag">planning</SidebarLink><SidebarLink icon="tag">errands</SidebarLink></nav>
    </aside>}
    <main className="min-w-0 flex-1 bg-surface px-5 py-5 sm:px-8">
      <header className="mb-5 flex items-center gap-3"><div className="min-w-0 flex-1"><div className="text-meta text-muted">Wednesday, December 21</div><h1 className="text-h1 font-semibold text-strong">Today</h1></div><IconButton icon="search" label="Search" size="sm" /><IconButton icon="ellipsis" label="More actions" size="sm" /></header>
      <div className="quick-add-surface mb-6 flex items-center gap-2"><Icon name="plus" size="sm" className="text-accent" /><span className="text-body text-faint">Add a task</span><span className="ms-auto text-meta text-faint">⌘ K</span></div>
      <section aria-labelledby="today-tasks"><div className="mb-2 flex items-center gap-2"><h2 id="today-tasks" className="text-h3 font-semibold text-strong">Today</h2><span className="text-meta text-faint">6 tasks</span></div><div className="space-y-0.5">{TASKS.map((task) => <TaskLine key={task.id} task={task} done={done.includes(task.id)} onToggle={() => toggle(task.id)} />)}</div></section>
      <section className="mt-7" aria-labelledby="upcoming"><div className="mb-2 flex items-center gap-2"><h2 id="upcoming" className="text-h3 font-semibold text-strong">Upcoming</h2><span className="text-meta text-faint">Tomorrow</span></div><TaskLine task={TASKS[2]} done={false} onToggle={() => {}} /></section>
    </main>
  </div>
}

export const DesktopLight: StoryObj = { render: () => <Workspace /> }
export const DesktopDark: StoryObj = { render: () => <Workspace dark /> }
export const PhoneLight: StoryObj = { render: () => <Workspace phone /> }
