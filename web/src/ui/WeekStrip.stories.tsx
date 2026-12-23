import type { Meta, StoryObj } from '@storybook/react-vite'
import { WeekStrip } from './WeekStrip'

const meta = {
  title: 'UI/WeekStrip',
  component: WeekStrip,
  parameters: {
    layout: 'padded',
  },
} satisfies Meta<typeof WeekStrip>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: {
    today: '2026-12-22',
    counts: new Map([
      ['2026-12-23', 2],
      ['2026-12-25', 1],
    ]),
    onDay: () => {},
  },
}

export const Desktop: Story = {
  args: {
    ...Default.args,
    desktop: true,
  },
}
