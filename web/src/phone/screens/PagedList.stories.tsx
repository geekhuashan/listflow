import type { Meta, StoryObj } from '@storybook/react-vite'
import { navigate } from '../../app/router'
import { seedInbox, seedToday, storyUser, withSeed } from '../../app/stories/fixtures'
import { savePagedList } from '../../lib/phoneLayout'
import { PhoneFrame, StoryChrome, StoryScroller } from '../stories/frame'
import { noop } from '../stories/sample'
import { PagedList } from './PagedList'
import { PhoneList } from './PhoneList'

const meta: Meta = { title: 'Phone/Screens/Paged list', component: PagedList }
export default meta

// Exercise the real switch, group controls and quick-add defaults through the screen.
const page = (view: 'today' | 'inbox'): StoryObj => ({
  ...withSeed(async () => {
    if (view === 'today') await seedToday()
    else await seedInbox()
    await savePagedList(view, true)
    navigate({ view })
  }),
  render: () => <PhoneFrame><StoryScroller chrome><PhoneList route={{ view }} userId={storyUser.id} onMenu={noop} /></StoryScroller><StoryChrome /></PhoneFrame>,
})

export const Today = page('today')
export const Inbox = page('inbox')
