import { setMeta, getMeta } from './db'
import { createStore } from './store'
import { t } from './i18n'
import { projectPath } from './projects'
import type { Project } from './types'

/** A missing project can still be arriving via sync. Only unassigned tasks belong to Inbox. */
export function phoneDestination(id: string | null | undefined, projects: ReadonlyMap<string, Project>) {
  if (!id) return t('Inbox')
  const project = projects.get(id)
  if (!project) return undefined
  return project.parent_id ? projectPath(project, projects, ' / ') ?? project.name : project.name
}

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
