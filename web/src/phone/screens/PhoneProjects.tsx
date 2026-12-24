// The Browse tab on a phone follows Todoist's Browse screen: user profile header
// (avatar, name, notifications, settings), primary utility card (Search, Filters &
// Labels, Reporting), Favorites card, and My Projects tree card with open task counts.
import { useMemo, useState } from 'react'
import { t } from '../../lib/i18n'
import { useFeature } from '../../lib/features'
import { useOpenTasks } from '../../lib/liveTasks'
import { useProjects, useProjectsLoaded } from '../../lib/localData'
import { createProject } from '../../lib/ops'
import { buildProjectTree, visibleProjects, type ProjectNode } from '../../lib/projects'
import type { Project, User } from '../../lib/types'
import { Button, EmptyState, Icon, Skeleton } from '../../ui'
import { NamePrompt } from '../../app/NamePrompt'
import { NotificationBell } from '../../app/NotificationBell'
import { ProjectMark } from '../../app/ProjectMark'
import { navigate } from '../../app/router'
import { useFavourites } from '../../app/useFavourites'
import { openPhoneSearch, useOwnBar } from '../chrome'

interface ProjectListRow {
  project: Project
  depth: number
  hasChildren: boolean
}

/** Todoist shows the active project tree as one flat, indented list on mobile. */
export function projectListRows(projects: readonly Project[]): ProjectListRow[] {
  const tree = buildProjectTree(visibleProjects(projects))
  const rows: ProjectListRow[] = []
  const visit = (node: ProjectNode, depth: number) => {
    rows.push({ project: node.item, depth, hasChildren: node.children.length > 0 })
    for (const child of node.children) visit(child, depth + 1)
  }
  for (const root of tree.roots) visit(root, 0)
  return rows
}

export function PhoneProjects({ user, onSearch }: { user?: Pick<User, 'name' | 'email'>; onSearch?: () => void }) {
  useOwnBar()
  const notesOn = useFeature('notes')
  const projects = useProjects()
  const loaded = useProjectsLoaded() !== undefined
  const openTasks = useOpenTasks()
  const favourites = useFavourites()
  const [creating, setCreating] = useState(false)
  const [favOpen, setFavOpen] = useState(true)
  const [projectsOpen, setProjectsOpen] = useState(true)

  const rows = useMemo(() => projectListRows(projects), [projects])
  const projectCounts = useMemo(() => {
    const map = new Map<string, number>()
    for (const task of openTasks) {
      if (!task.project_id) continue
      map.set(task.project_id, (map.get(task.project_id) ?? 0) + 1)
    }
    return map
  }, [openTasks])
  const favProjects = useMemo(
    () => favourites.filter((f) => f.kind === 'project'),
    [favourites],
  )

  const displayName = user?.name?.trim() || user?.email?.split('@')[0] || 'Listflow'
  const initial = displayName.slice(0, 1).toUpperCase()

  const triggerSearch = onSearch ?? openPhoneSearch

  return (
      <div
        data-testid="projects-page"
        data-phone-projects
        data-phone-screen="browse"
        className="min-h-full bg-canvas px-4 pb-32 pt-[max(0.75rem,var(--safe-top))]"
      >
        {/* Top profile bar: avatar + name on the left, notifications + settings on the right */}
        <header className="mb-4 flex min-h-12 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-body font-semibold text-accent ring-2 ring-accent/30"
            >
              {initial}
            </span>
            <h1 className="truncate text-[1.125rem] font-semibold leading-6 text-strong" data-page-title>
              {displayName}
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <NotificationBell always />
            <button
              type="button"
              aria-label={t('Settings')}
              onClick={() => navigate({ view: 'settings' })}
              className="touch-target flex size-10 items-center justify-center rounded-full text-default transition-colors hover:bg-hover"
            >
              <Icon name="settings" size="md" />
            </button>
          </div>
        </header>

        {/* Primary utility card: Search, Filters & Labels, Reporting */}
        <section aria-label={t('Browse')} className="mb-5 overflow-hidden rounded-2xl bg-surface shadow-1">
          <ul className="divide-y divide-soft">
            <li>
              <button
                type="button"
                data-browse-destination-row="search"
                onClick={triggerSearch}
                className="flex min-h-13 w-full items-center gap-3.5 px-4 text-start text-body text-strong transition-colors active:bg-hover"
              >
                <span className="flex size-5 shrink-0 items-center justify-center text-accent" aria-hidden="true">
                  <Icon name="search" size="md" />
                </span>
                <span className="min-w-0 flex-1 truncate">{t('Search')}</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                data-browse-destination-row="views"
                onClick={() => navigate({ view: 'views' })}
                className="flex min-h-13 w-full items-center gap-3.5 px-4 text-start text-body text-strong transition-colors active:bg-hover"
              >
                <span className="flex size-5 shrink-0 items-center justify-center text-accent" aria-hidden="true">
                  <Icon name="rows-3" size="md" />
                </span>
                <span className="min-w-0 flex-1 truncate">{t('Filters & Labels')}</span>
              </button>
            </li>
            {notesOn && (
              <li>
                <button
                  type="button"
                  data-browse-destination-row="notes"
                  onClick={() => navigate({ view: 'notes' })}
                  className="flex min-h-13 w-full items-center gap-3.5 px-4 text-start text-body text-strong transition-colors active:bg-hover"
                >
                  <span className="flex size-5 shrink-0 items-center justify-center text-accent" aria-hidden="true">
                    <Icon name="notebook-pen" size="md" />
                  </span>
                  <span className="min-w-0 flex-1 truncate">{t('Notes')}</span>
                </button>
              </li>
            )}
            <li>
              <button
                type="button"
                data-browse-destination-row="stats"
                onClick={() => navigate({ view: 'stats' })}
                className="flex min-h-13 w-full items-center gap-3.5 px-4 text-start text-body text-strong transition-colors active:bg-hover"
              >
                <span className="flex size-5 shrink-0 items-center justify-center text-accent" aria-hidden="true">
                  <Icon name="chart-column" size="md" />
                </span>
                <span className="min-w-0 flex-1 truncate">{t('Reporting')}</span>
              </button>
            </li>
          </ul>
        </section>

        {/* Favorites group */}
        {favProjects.length > 0 && (
          <section aria-label={t('Favorites')} className="mb-5">
            <button
              type="button"
              onClick={() => setFavOpen((v) => !v)}
              aria-expanded={favOpen}
              className="mb-2 flex min-h-9 w-full items-center justify-between px-1 text-start"
            >
              <span className="text-[1rem] font-semibold text-strong">{t('Favorites')}</span>
              <Icon
                name="chevron-down"
                size="sm"
                className={`text-muted transition-transform duration-(--duration-ui) ${favOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {favOpen && (
              <ul className="divide-y divide-soft overflow-hidden rounded-2xl bg-surface shadow-1">
                {favProjects.map((fav) => {
                  const count = projectCounts.get(fav.id) ?? 0
                  return (
                    <li key={fav.id}>
                      <button
                        type="button"
                        onClick={() => navigate({ view: 'project', id: fav.id })}
                        className="flex min-h-13 w-full items-center gap-3.5 px-4 text-start text-body text-strong transition-colors active:bg-hover"
                      >
                        <ProjectMark project={fav.item} size="md" />
                        <span className="user-text min-w-0 flex-1 truncate">{fav.item.name}</span>
                        {count > 0 && <span className="text-meta tabular-nums text-faint">{count}</span>}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )}

        {/* My Projects group */}
        <section aria-label={t('My Projects')}>
          <div className="mb-2 flex min-h-9 items-center justify-between px-1">
            <button
              type="button"
              onClick={() => setProjectsOpen((v) => !v)}
              aria-expanded={projectsOpen}
              className="flex min-w-0 flex-1 items-center gap-2 text-start"
            >
              <span className="text-[1rem] font-semibold text-strong">{t('My Projects')}</span>
            </button>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                aria-label={t('Add project')}
                onClick={() => setCreating(true)}
                className="touch-target flex size-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-hover hover:text-strong"
              >
                <Icon name="plus" size="sm" />
              </button>
              <button
                type="button"
                aria-label={projectsOpen ? t('Collapse') : t('Expand')}
                aria-expanded={projectsOpen}
                onClick={() => setProjectsOpen((v) => !v)}
                className="touch-target flex size-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-hover hover:text-strong"
              >
                <Icon
                  name="chevron-down"
                  size="sm"
                  className={`transition-transform duration-(--duration-ui) ${projectsOpen ? 'rotate-180' : ''}`}
                />
              </button>
            </div>
          </div>

          {!loaded && <Skeleton shape="row" count={5} label={t('Loading the list…')} />}
          {loaded && projectsOpen && rows.length === 0 && (
            <div className="overflow-hidden rounded-2xl bg-surface p-4 shadow-1">
              <EmptyState
                icon="folder"
                title={t('No projects yet')}
                body={t('Projects hold tasks; labels describe them. Create a project to group work in the sidebar.')}
                control={<Button size="sm" variant="primary" icon="plus" onClick={() => setCreating(true)}>{t('New project')}</Button>}
              />
            </div>
          )}
          {loaded && projectsOpen && rows.length > 0 && (
            <ul role="tree" aria-label={t('Projects')} className="divide-y divide-soft overflow-hidden rounded-2xl bg-surface shadow-1">
              {rows.map((row) => (
                <ProjectRow key={row.project.id} {...row} count={projectCounts.get(row.project.id) ?? 0} />
              ))}
            </ul>
          )}
        </section>

        {creating && (
          <NamePrompt
            title={t('New project')}
            label={t('Project name')}
            confirm={t('Create')}
            onCancel={() => setCreating(false)}
            onSubmit={async (name) => {
              const id = await createProject({ name })
              setCreating(false)
              navigate({ view: 'project', id })
            }}
          />
        )}
      </div>
  )
}

function ProjectRow({ project, depth, hasChildren, count }: ProjectListRow & { count: number }) {
  return (
    <li
      role="treeitem"
      aria-level={depth + 1}
      data-project-row={project.id}
    >
      <button
        type="button"
        onClick={() => navigate({ view: 'project', id: project.id })}
        style={{ paddingInlineStart: `${1 + depth * 1.25}rem` }}
        className="flex min-h-13 w-full items-center gap-3.5 pe-4 text-start text-body text-strong transition-colors active:bg-hover"
      >
        <ProjectMark project={project} size="md" />
        <span className="user-text min-w-0 flex-1 truncate">{project.name}</span>
        {count > 0 && <span className="text-meta tabular-nums text-faint">{count}</span>}
        {hasChildren && <span className="sr-only">{t('Contains sub-projects')}</span>}
      </button>
    </li>
  )
}
