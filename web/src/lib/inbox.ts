// Listflow Inbox contains open, live tasks without a project on the task
// or a known ancestor. Scheduling does not move a task into a project.
// The rule uses only synced fields. The Go twin in internal/inbox and
// this module share web/src/lib/inbox.vectors.json.
import type { Task } from './types'

export type InboxFields = Pick<Task, 'project_id' | 'due' | 'completed_at' | 'deleted_at'> & { start?: string | null; parent_id?: string | null; sector?: string }

/** Finds a task by id, to walk a subtask's parents; undefined when it is not known here. */
export type InboxParentOf = (id: string) => InboxFields | undefined

/** Parents deeper than this are not walked (a guard against a cycle in synced data). */
const MAX_DEPTH = 64

/** A do-on date, a start date, Someday or a time sector. */
export function isScheduled(task: Pick<Task, 'due'> & { start?: string | null; sector?: string }): boolean {
  return !!task.due || !!(task.start ?? null) || !!task.sector
}

/** A project places the task outside the Inbox (Todoist container model: tasks without a project remain in Inbox even when scheduled). */
export function isPlaced(task: Pick<InboxFields, 'project_id' | 'due' | 'start' | 'sector'>): boolean {
  return task.project_id !== null
}

/**
 * Whether the task is in the Inbox. With `parentOf`, a subtask is left out when
 * any parent it can find is placed (whether that parent is open, done or deleted);
 * a parent that is not found ends the walk.
 */
export function isInboxTask(task: InboxFields, parentOf?: InboxParentOf): boolean {
  if (task.completed_at || task.deleted_at || isPlaced(task)) return false
  let parent = task.parent_id ?? null
  for (let depth = 0; parent && parentOf && depth < MAX_DEPTH; depth++) {
    const p = parentOf(parent)
    if (!p) break
    if (isPlaced(p)) return false
    parent = p.parent_id ?? null
  }
  return true
}

/** A parent lookup over `tasks` for isInboxTask. */
export function inboxParents(tasks: readonly (InboxFields & { id: string })[]): InboxParentOf {
  const byId = new Map(tasks.map((task) => [task.id, task]))
  return (id) => byId.get(id)
}

/** The tasks of `tasks` that are in the Inbox; parents are looked up in `known` (default: `tasks`). */
export function inboxTasks<T extends InboxFields & { id: string }>(tasks: readonly T[], known: readonly (InboxFields & { id: string })[] = tasks): T[] {
  const parentOf = inboxParents(known)
  return tasks.filter((task) => isInboxTask(task, parentOf))
}

/**
 * Whether picking `projectId` in a project field moves the task: another project, or
 * "No project" for a task without one that is not in the Inbox, which a move to the
 * Inbox then unschedules (OpenSpec change inbox-drop-unplaces).
 */
export function pickMoves(task: InboxFields, projectId: string | null, parentOf?: InboxParentOf): boolean {
  return projectId !== (task.project_id ?? null) || (projectId === null && !isInboxTask(task, parentOf))
}
