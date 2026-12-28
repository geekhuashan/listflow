import { setMeta, getMeta } from './db'
import { createStore } from './store'

export const INBOX_SHOW_COMPLETED_META = 'display.showCompleted.inbox'

interface SheetState {
  open: boolean
  path?: string
}

export const sheetStore = createStore<SheetState>('mobileDisplaySheet', { open: false })

export function openMobileDisplaySheet(path?: string): void {
  sheetStore.set({ open: true, path })
}

export function closeMobileDisplaySheet(): void {
  sheetStore.set({ open: false })
}

export const saveInboxCompleted = (value: boolean) => setMeta(INBOX_SHOW_COMPLETED_META, value)
export const readDisplayFilter = (key: string) => getMeta<string>(key, '')

export const canPage = (view: string) => view === 'inbox' || view === 'today'
export const phoneBoardKey = (view: string) => 'phone-board:' + view

export function savePagedList(view: string, board: boolean) {
  return setMeta(phoneBoardKey(view), board ? view : '')
}
