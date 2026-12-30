import type { Meta, StoryObj } from '@storybook/react-vite'
import { Icon } from '../ui'

const meta: Meta = { title: 'Proposals/phone-task-cards', tags: ['no-visual'], parameters: { layout: 'centered' } }
export default meta

export const PriorityColumn: StoryObj = {
  render: () => <div className="h-[720px] w-[min(100vw,390px)] bg-canvas px-5 py-4 text-strong">
    <h1 className="text-lg font-semibold">Today</h1>
    <p className="text-meta text-muted">3 tasks</p>
    <h2 className="mt-8 mb-4 font-semibold">P4 <span className="ms-1 text-meta font-normal text-muted">3</span></h2>
    <ul className="space-y-2">
      {['Review release notes', 'Book a test device', 'Check translations'].map((title, i) =>
        <li key={title} className="flex gap-3 rounded-xl border border-soft bg-surface px-3.5 py-2.5">
          <span className="mt-0.5 size-5 rounded-full border-2 border-input" />
          <div className="min-w-0 flex-1">
            <p>{title}</p>
            <div className="mt-1 flex items-center justify-between text-meta">
              <span className="text-danger">Dec {11 + i * 6}</span>
              <span className="flex items-center gap-1 text-muted">{i ? 'Inbox' : 'Work / Quality'} <Icon name={i ? 'inbox' : 'hash'} size="xs" /></span>
            </div>
          </div>
        </li>)}
    </ul>
    <div className="mt-2 rounded-xl bg-sunken py-2 text-center text-sm">+　 Add task</div>
  </div>,
}
