// Phone Browse keeps common destinations above the project tree.
// - Full-width top profile bar with avatar, display name, matched 22px bell & settings icons, and bottom hairline
// - Segmented rounded-xl card stacks with 2px canvas gaps between rows (#282828 rows on #202020 canvas in dark mode)
// - Primary utility card: Search, Filters & Labels (2x2 grid), Notes, Reporting (ECG squircle) in Todoist coral red
// - Favorites card supporting all pinned item kinds (projects, filters/views, labels, built-in lists, notes)
// - My Projects tree card with collapsible parent projects (chevron beside open task count)
import { useMemo, useState } from 'react'
import { builtinViewName, BUILTIN_VIEW_ICON } from '../../app/builtinViews'
import { requestTemplateDialog } from '../../app/TemplateDialogHost'
import { NamePrompt } from '../../app/NamePrompt'
import { NotificationBell } from '../../app/NotificationBell'
import { ProjectMark } from '../../app/ProjectMark'
import { ViewMark } from '../../app/ViewMark'
import { useWorkspaceUpdates, WorkspaceMenuItems } from '../../app/WorkspaceMenuItems'
import { navigate, type Route } from '../../app/router'
import { useFavourites } from '../../app/useFavourites'
import type { Favourite } from '../../lib/favourites'
import { useFeature } from '../../lib/features'
import { t } from '../../lib/i18n'
import { useOpenTasks } from '../../lib/liveTasks'
import { useProjects, useProjectsLoaded } from '../../lib/localData'
import { createProject } from '../../lib/ops'
import { buildProjectTree, rollUpCounts, visibleProjects, type ProjectNode } from '../../lib/projects'
import type { Project, User } from '../../lib/types'
import { Button, EmptyState, hueFor, Icon, type IconName, Menu, MenuItem, PageActions, Skeleton, StatusDot } from '../../ui'
import { openPhoneSearch, useOwnBar } from '../chrome'

export interface ProjectListRow {
  project: Project
  depth: number
  hasChildren: boolean
}

/** Flattens the visible project tree, respecting folded parent ids when provided. */
export function projectListRows(
  projects: readonly Project[],
  foldedParents?: ReadonlySet<string>,
): ProjectListRow[] {
  const tree = buildProjectTree(visibleProjects(projects))
  const rows: ProjectListRow[] = []
  const visit = (node: ProjectNode, depth: number) => {
    const hasChildren = node.children.length > 0
    rows.push({ project: node.item, depth, hasChildren })
    if (!hasChildren || !foldedParents?.has(node.id)) {
      for (const child of node.children) visit(child, depth + 1)
    }
  }
  for (const root of tree.roots) visit(root, 0)
  return rows
}

const CARD_STACK_CLASS =
  'flex flex-col gap-[2px] overflow-hidden rounded-[12px] bg-[#ECEAE6] shadow-1 dark:bg-transparent dark:shadow-none'
const CARD_ROW_BG_CLASS = 'bg-white dark:bg-[#282828]'
const UTILITY_ICON_CLASS = 'flex size-6 shrink-0 items-center justify-center text-[#DC4C3E] dark:text-[#E2554F]'

/** The workspace switcher beside the account name on Browse. */
function PhoneWorkspaceMenu() {
  const updates = useWorkspaceUpdates()
  return (
    <Menu kind="menu" label={updates ? `${t('Workspaces')}, ${updates}` : t('Workspaces')} triggerProps={{ 'data-workspace-menu': true }}
      triggerClassName="touch-target relative flex size-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-hover hover:text-strong"
      trigger={<><Icon name="chevron-down" size={21} />{updates && <span className="absolute end-0.5 top-0.5 flex"><StatusDot label={updates} /></span>}</>}>
      <WorkspaceMenuItems route={{ view: 'projects' }} />
    </Menu>
  )
}

export function PhoneProjects({ user, onSearch, destinations = [] }: {
  user?: Pick<User, 'name' | 'email'>
  onSearch?: () => void
  destinations?: readonly { id: string; route: Route; label: string; icon: IconName }[]
}) {
  useOwnBar()
  const [more, setMore] = useState(false)
  const primary = ['calendar', 'completed', 'views']
  const notesOn = useFeature('notes')
  const projects = useProjects()
  const loaded = useProjectsLoaded() !== undefined
  const openTasks = useOpenTasks()
  const favourites = useFavourites()
  const [creating, setCreating] = useState(false)
  const [favOpen, setFavOpen] = useState(true)
  const [projectsOpen, setProjectsOpen] = useState(true)
  const [foldedParents, setFoldedParents] = useState<Set<string>>(() => new Set())

  const toggleParent = (id: string) => {
    setFoldedParents((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const tree = useMemo(() => buildProjectTree(visibleProjects(projects)), [projects])
  const rows = useMemo(() => projectListRows(projects, foldedParents), [projects, foldedParents])

  const ownProjectCounts = useMemo(() => {
    const map = new Map<string, number>()
    for (const task of openTasks) {
      if (!task.project_id) continue
      map.set(task.project_id, (map.get(task.project_id) ?? 0) + 1)
    }
    return map
  }, [openTasks])

  // Folded parent projects roll up their children's counts; Favorites always shows the full subtree count.
  const projectCounts = useMemo(
    () => rollUpCounts(ownProjectCounts, tree, foldedParents),
    [ownProjectCounts, tree, foldedParents],
  )
  const favProjectCounts = useMemo(
    () => rollUpCounts(ownProjectCounts, tree, new Set(tree.nodes.keys())),
    [ownProjectCounts, tree],
  )

  const labelCounts = useMemo(() => {
    const map = new Map<string, number>()
    for (const task of openTasks) {
      for (const lid of task.labels ?? []) {
        map.set(lid, (map.get(lid) ?? 0) + 1)
      }
    }
    return map
  }, [openTasks])

  const displayName = user?.name?.trim() || user?.email?.split('@')[0] || 'Listflow'
  const initial = displayName.slice(0, 1).toUpperCase()
  const triggerSearch = onSearch ?? openPhoneSearch

  const utilityItems: { id: string; label: string; icon: IconName; onClick: () => void }[] = [
    { id: 'search', label: t('Search'), icon: 'search', onClick: triggerSearch },
    { id: 'labels', label: t('Filters & Labels'), icon: 'layout-grid', onClick: () => navigate({ view: 'labels' }) },
    { id: 'stats', label: t('Reporting'), icon: 'reporting', onClick: () => navigate({ view: 'stats' }) },
    ...destinations.filter(({ id }) => primary.includes(id) && id !== 'stats').map(({ id, label, icon, route }) => ({ id, label, icon, onClick: () => navigate(route) })),
    ...(notesOn ? [{ id: 'notes', label: t('Notes'), icon: 'notebook-pen' as IconName, onClick: () => navigate({ view: 'notes' }) }] : []),
    ...(more ? destinations.filter(({ id }) => !primary.includes(id) && id !== 'stats')
      .map(({ id, label, icon, route }) => ({ id, label, icon, onClick: () => navigate(route) })) : []),
  ]

  return (
    <div
      data-testid="projects-page"
      data-phone-projects
      data-phone-screen="browse"
      className="min-h-full bg-[#FCFAF8] px-3.5 pb-32 pt-[max(0.5rem,var(--safe-top))] dark:bg-[#202020]"
    >
      {/* Top profile bar: avatar + name on the left, matched 22px notifications + settings on the right, full-bleed bottom hairline */}
      <header className="-mx-3.5 mb-4 flex min-h-13 items-center justify-between gap-3 border-b border-[#ECEAE6] px-4 pb-2.5 pt-1 dark:border-[#333333]">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="grid size-8.5 shrink-0 place-items-center rounded-full bg-[#FFEFE5] text-[0.9375rem] font-semibold text-[#DC4C3E] ring-1 ring-[#DC4C3E]/30 dark:bg-[#3D2322] dark:text-[#FF7A70] dark:ring-[#E2554F]/40"
          >
            {initial}
          </span>
          <h1 className="truncate text-[1.125rem] font-bold leading-6 tracking-[-0.01em] text-strong" data-page-title>
            {displayName}
          </h1>
          <PhoneWorkspaceMenu />
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <NotificationBell always phoneHeader />
          <button
            type="button"
            aria-label={t('Settings')}
            onClick={() => navigate({ view: 'settings' })}
            className="touch-target flex size-10 items-center justify-center rounded-full text-strong transition-colors hover:bg-hover"
          >
            <Icon name="settings" size={24} />
          </button>
        </div>
      </header>

      {/* Primary utilities and enabled destinations */}
      <section aria-label={t('Browse')} className="mb-5">
        <ul className={CARD_STACK_CLASS}>
          {utilityItems.map((u) => (
            <li key={u.id} className={CARD_ROW_BG_CLASS}>
              <button
                type="button"
                data-browse-destination-row={u.id}
                onClick={u.onClick}
                className="flex min-h-[50px] w-full items-center gap-4 px-4 text-start text-[0.96875rem] text-strong transition-colors active:bg-hover"
              >
                <span className={UTILITY_ICON_CLASS} aria-hidden="true">
                  <Icon name={u.icon} size={24} />
                </span>
                <span className="min-w-0 flex-1 truncate">{u.label}</span>
              </button>
            </li>
          ))}
          <li className={CARD_ROW_BG_CLASS}>
            <button type="button" data-browse-more aria-expanded={more} onClick={() => setMore(!more)}
              className="flex min-h-12 w-full items-center gap-4 px-4 text-start text-muted active:bg-hover">
              <Icon name="chevron-down" className={more ? 'rotate-180' : ''} size={24} />
              {more ? t('Show less') : t('More')}
            </button>
          </li>
        </ul>
      </section>

      {/* Favorites group */}
      {favourites.length > 0 && (
        <section aria-label={t('Favorites')} className="mb-5">
          <button
            type="button"
            onClick={() => setFavOpen((v) => !v)}
            aria-expanded={favOpen}
            className="mb-2 flex min-h-9 w-full items-center justify-between px-1 text-start"
          >
            <span className="text-[0.96875rem] font-bold text-strong">{t('Favorites')}</span>
            <Icon
              name="chevron-down"
              size={21}
              className={`text-muted transition-transform duration-(--duration-ui) ${favOpen ? 'rotate-180' : ''}`}
            />
          </button>
          {favOpen && (
            <ul className={CARD_STACK_CLASS} data-browse-favorites>
              {favourites.map((fav) => (
                <FavouriteRow
                  key={`${fav.kind}:${fav.id}`}
                  fav={fav}
                  projectCounts={favProjectCounts}
                  labelCounts={labelCounts}
                />
              ))}
            </ul>
          )}
        </section>
      )}

      {/* My Projects group */}
      <section aria-label={t('My Projects')} data-browse-projects>
        <div className="mb-2 flex min-h-9 items-center justify-between px-1">
          <button
            type="button"
            onClick={() => setProjectsOpen((v) => !v)}
            aria-expanded={projectsOpen}
            className="flex min-w-0 flex-1 items-center gap-2 text-start"
          >
            <span className="text-[0.96875rem] font-bold text-strong">{t('My Projects')}</span>
          </button>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              aria-label={t('Add project')}
              onClick={() => setCreating(true)}
              className="touch-target flex size-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-hover hover:text-strong"
            >
              <Icon name="plus" size={22} />
            </button>
            <PageActions help="projects" helpInMenu overflow={<>
              <MenuItem label={t('From a template…')} icon="copy" onSelect={requestTemplateDialog} />
              <MenuItem label={t('Archived projects')} icon="archive" onSelect={() => navigate({ view: 'projects', archived: true })} />
            </>} />
            <button
              type="button"
              aria-label={projectsOpen ? t('Collapse') : t('Expand')}
              aria-expanded={projectsOpen}
              onClick={() => setProjectsOpen((v) => !v)}
              className="touch-target flex size-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-hover hover:text-strong"
            >
              <Icon
                name="chevron-down"
                size={21}
                className={`transition-transform duration-(--duration-ui) ${projectsOpen ? 'rotate-180' : ''}`}
              />
            </button>
          </div>
        </div>

        {!loaded && <Skeleton shape="row" count={5} label={t('Loading the list…')} />}
        {loaded && projectsOpen && rows.length === 0 && (
          <div className="overflow-hidden rounded-[12px] bg-white p-4 shadow-1 dark:bg-[#282828] dark:shadow-none">
            <EmptyState
              icon="folder"
              title={t('No projects yet')}
              body={t('Projects hold tasks; labels describe them. Create a project to group work in the sidebar.')}
              control={<Button size="sm" variant="primary" icon="plus" onClick={() => setCreating(true)}>{t('New project')}</Button>}
            />
          </div>
        )}
        {loaded && projectsOpen && rows.length > 0 && (
          <ul role="tree" aria-label={t('Projects')} className={CARD_STACK_CLASS}>
            {rows.map((row) => (
              <ProjectRow
                key={row.project.id}
                {...row}
                folded={foldedParents.has(row.project.id)}
                onToggleFold={() => toggleParent(row.project.id)}
                count={projectCounts.get(row.project.id) ?? 0}
              />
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

function FavouriteRow({
  fav,
  projectCounts,
  labelCounts,
}: {
  fav: Favourite
  projectCounts: ReadonlyMap<string, number>
  labelCounts: ReadonlyMap<string, number>
}) {
  if (fav.kind === 'project') {
    const count = projectCounts.get(fav.id) ?? 0
    return (
      <li className={CARD_ROW_BG_CLASS}>
        <button
          type="button"
          onClick={() => navigate({ view: 'project', id: fav.id })}
          className="flex min-h-[50px] w-full items-center gap-4 px-4 text-start text-[0.96875rem] text-strong transition-colors active:bg-hover"
        >
          <ProjectMark project={fav.item} size="sm" />
          <span className="user-text min-w-0 flex-1 truncate">{fav.item.name}</span>
          {count > 0 && <span className="text-[0.875rem] tabular-nums text-muted">{count}</span>}
        </button>
      </li>
    )
  }
  if (fav.kind === 'label') {
    const count = labelCounts.get(fav.id) ?? 0
    const hue = fav.item.color ? hueFor(fav.item.color) : undefined
    return (
      <li className={CARD_ROW_BG_CLASS}>
        <button
          type="button"
          onClick={() => navigate({ view: 'label', id: fav.id })}
          className="flex min-h-[50px] w-full items-center gap-4 px-4 text-start text-[0.96875rem] text-strong transition-colors active:bg-hover"
        >
          <span aria-hidden="true" data-hue={hue} className="inline-flex size-6 shrink-0 items-center justify-center text-hue-solid">
            <Icon name="tag" size={22} />
          </span>
          <span className="user-text min-w-0 flex-1 truncate">{fav.item.name}</span>
          {count > 0 && <span className="text-[0.875rem] tabular-nums text-muted">{count}</span>}
        </button>
      </li>
    )
  }
  if (fav.kind === 'view') {
    const hue = fav.item.color ? hueFor(fav.item.color) : 'yellow'
    return (
      <li className={CARD_ROW_BG_CLASS}>
        <button
          type="button"
          onClick={() => navigate({ view: 'view', id: fav.id })}
          className="flex min-h-[50px] w-full items-center gap-4 px-4 text-start text-[0.96875rem] text-strong transition-colors active:bg-hover"
        >
          <span aria-hidden="true" data-hue={hue} className="inline-flex size-6 shrink-0 items-center justify-center text-hue-solid">
            <ViewMark view={fav.item} size={22} />
          </span>
          <span className="user-text min-w-0 flex-1 truncate">{fav.item.name}</span>
        </button>
      </li>
    )
  }
  if (fav.kind === 'list') {
    return (
      <li className={CARD_ROW_BG_CLASS}>
        <button
          type="button"
          onClick={() => navigate({ view: fav.id })}
          className="flex min-h-[50px] w-full items-center gap-4 px-4 text-start text-[0.96875rem] text-strong transition-colors active:bg-hover"
        >
          <span aria-hidden="true" className={UTILITY_ICON_CLASS}>
            <Icon name={BUILTIN_VIEW_ICON[fav.id]} size={23} />
          </span>
          <span className="min-w-0 flex-1 truncate">{builtinViewName(fav.id)}</span>
        </button>
      </li>
    )
  }
  const title = fav.item.title?.trim() || t('Untitled note')
  return (
    <li className={CARD_ROW_BG_CLASS}>
      <button
        type="button"
        onClick={() => navigate({ view: 'notes', id: fav.id })}
        className="flex min-h-[50px] w-full items-center gap-4 px-4 text-start text-[0.96875rem] text-strong transition-colors active:bg-hover"
      >
        <span aria-hidden="true" className={UTILITY_ICON_CLASS}>
          <Icon name="notebook-pen" size={23} />
        </span>
        <span className="user-text min-w-0 flex-1 truncate">{title}</span>
      </button>
    </li>
  )
}

function ProjectRow({
  project,
  depth,
  hasChildren,
  folded,
  onToggleFold,
  count,
}: ProjectListRow & { folded: boolean; onToggleFold: () => void; count: number }) {
  return (
    <li
      role="treeitem"
      aria-level={depth + 1}
      aria-expanded={hasChildren ? !folded : undefined}
      data-project-row={project.id}
      className={`flex min-h-[50px] items-center ${CARD_ROW_BG_CLASS}`}
    >
      <button
        type="button"
        onClick={() => navigate({ view: 'project', id: project.id })}
        style={{ paddingInlineStart: `${1 + depth * 1.5}rem` }}
        className={`flex min-h-[50px] min-w-0 flex-1 items-center gap-4 text-start text-[0.96875rem] text-strong transition-colors active:bg-hover ${hasChildren ? 'pe-2' : 'pe-4'}`}
      >
        <ProjectMark project={project} size="sm" />
        <span className="user-text min-w-0 flex-1 truncate">{project.name}</span>
        {count > 0 && <span className="text-[0.875rem] tabular-nums text-muted">{count}</span>}
      </button>
      {hasChildren && (
        <button
          type="button"
          aria-label={folded ? t('Expand sub-projects') : t('Collapse sub-projects')}
          aria-expanded={!folded}
          onClick={onToggleFold}
          className="touch-target me-1.5 flex size-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-hover hover:text-strong"
        >
          <Icon
            name="chevron-down"
            size={21}
            className={`transition-transform duration-(--duration-ui) ${folded ? '' : 'rotate-180'}`}
          />
        </button>
      )}
    </li>
  )
}
