// The workspace switcher (OpenSpec change workspaces, design D6): the account's workspaces with
// their Inbox and Today counts, Activity, "New workspace" and "Manage workspaces". The items open
// in the account menu at the sidebar's lower left, and from the name on the phone's Browse page.
// Switching is device state.
import { useMemo } from 'react'
import { MenuGroup, MenuItem, StatusDot } from '../ui'
import { t } from '../lib/i18n'
import { archivedIds, assignedToSomeoneElse, listed } from '../lib/dayLists'
import { countLookups, inboxRow } from '../lib/sidebarCounts'
import { useTasksOfEveryWorkspace } from '../lib/liveTasks'
import { useMe } from '../lib/sharing'
import { useSettledValue } from '../lib/useSettledValue'
import { useProjectsOfEveryWorkspace, useWorkspaceState } from '../lib/localData'
import { useUnreadCounts } from '../lib/feed'
import { inToday } from '../lib/views'
import { ALL_WORKSPACES, Partition } from '../lib/workspaces'
import { requestNewWorkspace } from './NewWorkspaceDialog'
import { navigate, type Route } from './router'
import { useToday } from './useViews'
import type { Workspace } from '../lib/types'
import { switchWorkspace, workspaceLabel } from './workspaceNav'

/** The current workspace and its shown name, for the sidebar header's picture; `all` in All workspaces. */
export function useCurrentWorkspace(): { workspace: Workspace | undefined; name: string; all: boolean } {
  const state = useWorkspaceState()
  if (state.all) return { workspace: undefined, name: t('All workspaces'), all: true }
  const workspace = state.list.find((w) => w.id === state.current)
  return { workspace, name: workspace ? workspaceLabel(workspace.name, workspace.default) : t('Personal'), all: false }
}

/** The ids of the workspaces other than the current one that hold unread updates. */
function useUnreadElsewhere(): Set<string> {
  const state = useWorkspaceState()
  const projects = useProjectsOfEveryWorkspace()
  const unread = useUnreadCounts()
  return useMemo(() => {
    const out = new Set<string>()
    if (state.list.length < 2) return out
    const p = new Partition(state.defaultId, state.list.map((w) => w.id), projects)
    for (const [pid, n] of unread.byProject) if (n > 0) out.add(p.project(pid))
    if (!state.all) out.delete(state.current)
    return out
  }, [state, projects, unread])
}

/** "Updates in Work", for the dot on the control that opens the switcher; empty with none. */
export function useWorkspaceUpdates(): string {
  const state = useWorkspaceState()
  const elsewhere = useUnreadElsewhere()
  const names = state.list.filter((w) => elsewhere.has(w.id)).map((w) => workspaceLabel(w.name, w.default))
  return names.length > 0 ? t('Updates in {names}', { names: names.join(', ') }) : ''
}

/** Inbox and Today counts per workspace, from every workspace's tasks: read only while the menu is open. */
function useWorkspaceCounts(): Map<string, { inbox: number; today: number }> {
  const state = useWorkspaceState()
  const projects = useProjectsOfEveryWorkspace()
  // Counted once the writes stop, as the sidebar's view counts (list-rendering-at-scale D6).
  const tasks = useSettledValue(useTasksOfEveryWorkspace())
  const today = useToday()
  const me = useMe()
  return useMemo(() => {
    const out = new Map(state.list.map((w) => [w.id, { inbox: 0, today: 0 }]))
    if (!tasks || state.list.length === 0) return out
    const p = new Partition(state.defaultId, state.list.map((w) => w.id), projects, tasks)
    const look = countLookups(tasks, archivedIds(projects))
    for (const task of tasks) {
      if (task.completed_at || !listed(task, look.archived)) continue
      const c = out.get(p.taskRow(task))
      if (!c) continue
      // Rows, as the sidebar and the list count them: a subtask is part of its parent's row.
      if (inboxRow(task, look)) c.inbox++
      if (inToday(task, today) && !assignedToSomeoneElse(task, me)) c.today++
    }
    return out
  }, [state, projects, tasks, today, me])
}

export function WorkspaceMenuItems({ route }: { route: Route }) {
  const state = useWorkspaceState()
  const counts = useWorkspaceCounts()
  const unread = useUnreadElsewhere()
  const all = !!state.all
  const isCurrent = (id: string) => !all && id === state.current
  // All workspaces' Today count: the sum of the counted workspaces' (D1).
  const allToday = (state.shown ?? state.list.map((w) => w.id)).reduce((n, id) => n + (counts.get(id)?.today ?? 0), 0)
  return (
    <MenuGroup label={t('Workspaces')}>
      {/* All workspaces first, with two or more workspaces (all-workspaces D1). */}
      {state.list.length > 1 && (
        <MenuItem label={t('All workspaces')} description={t('{today} today', { today: allToday })} checked={all}
          onSelect={() => { if (!all) void switchWorkspace(ALL_WORKSPACES, route, true) }} data-workspace-item={ALL_WORKSPACES} />
      )}
      {state.list.map((w) => {
        const c = counts.get(w.id)
        return (
          <MenuItem key={w.id} label={workspaceLabel(w.name, w.default)} checked={isCurrent(w.id)}
            description={t('{inbox} in Inbox · {today} today', { inbox: c?.inbox ?? 0, today: c?.today ?? 0 })}
            marker={unread.has(w.id) ? <StatusDot label={t('Updates')} /> : undefined}
            onSelect={() => { if (!isCurrent(w.id)) void switchWorkspace(w.id, route, true) }} data-workspace-item={w.id} />
        )
      })}
      <MenuItem icon="activity" label={t('Activity')} onSelect={() => navigate({ view: 'workspace-activity', id: state.current })} data-workspace-activity />
      <MenuItem icon="plus" label={t('New workspace')} onSelect={requestNewWorkspace} data-new-workspace />
      <MenuItem icon="sliders-horizontal" label={t('Manage workspaces')} onSelect={() => navigate({ view: 'settings', section: 'workspaces' })} data-manage-workspaces />
    </MenuGroup>
  )
}
