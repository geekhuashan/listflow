import type { Meta, StoryObj } from '@storybook/react-vite'
import { Icon } from '../ui'

const meta: Meta = { title: 'Proposals/phone-android-flow', tags: ['no-visual'], parameters: { layout: 'centered' } }
export default meta

export const Capture: StoryObj = {
  render: () => <div className="relative flex h-[720px] w-[min(100vw,390px)] flex-col bg-canvas text-strong">
    <h1 className="flex items-center justify-between p-5 text-lg font-semibold">Inbox <Icon name="kanban" /></h1>
    <div className="flex-1 px-5">
      <h2 className="py-3 font-semibold">Planning</h2>
      <div className="rounded-xl bg-surface p-4">Review itinerary</div>
      <div className="mt-2 rounded-xl bg-sunken py-3 text-center">+ Add task</div>
    </div>
    <div className="absolute inset-0 bg-black/45" />
    <div className="relative m-2 rounded-3xl bg-surface p-4">
      <div className="mx-auto mb-3 h-1 w-6 rounded-full bg-sunken" />
      <p><mark>Next Monday</mark> buy tickets</p>
      <div className="mt-4 flex items-center gap-3 text-meta">+　 Date　 Priority　 Reminder
        <span className="ms-auto rounded-xl bg-accent p-2 text-white">↑</span>
      </div>
    </div>
  </div>,
}
