import { setMeta } from './db'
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

export const canPage = (view: string) => view === 'inbox' || view === 'today'
export const phoneBoardKey = (view: string) => 'phone-board:' + view

export function savePagedList(view: string, board: boolean) {
  return setMeta(phoneBoardKey(view), board ? view : '')
}
