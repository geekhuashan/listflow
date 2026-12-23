// The Projects tab on a phone follows Todoist's Projects screen. The page keeps
// the same data and create flow as the desktop Projects page, while using the
// compact mobile chrome and flat project tree used by Todoist.
import { useMemo, useState } from 'react'
import { t } from '../../lib/i18n'
import { useProjects, useProjectsLoaded } from '../../lib/localData'
import { createProject } from '../../lib/ops'
import { buildProjectTree, type ProjectNode } from '../../lib/projects'
import type { Project } from '../../lib/types'
import { Button, EmptyState, Icon, Menu, MenuItem, PageBody, PageHeader, Skeleton } from '../../ui'
import { NamePrompt } from '../../app/NamePrompt'
import { ProjectMark } from '../../app/ProjectMark'
import { navigate } from '../../app/router'
import { requestTemplateDialog } from '../../app/TemplateDialogHost'

interface ProjectListRow {
  project: Project
  depth: number
  hasChildren: boolean
}

/** Todoist shows the active project tree as one flat, indented list on mobile. */
export function projectListRows(projects: readonly Project[]): ProjectListRow[] {
  const tree = buildProjectTree(projects)
  const rows: ProjectListRow[] = []
  const visit = (node: ProjectNode, depth: number) => {
    rows.push({ project: node.item, depth, hasChildren: node.children.length > 0 })
    for (const child of node.children) visit(child, depth + 1)
  }
  for (const root of tree.roots) visit(root, 0)
  return rows
}

export function PhoneProjects() {
  const projects = useProjects()
  const loaded = useProjectsLoaded() !== undefined
  const [creating, setCreating] = useState(false)
  const [query, setQuery] = useState('')
  const rows = useMemo(() => projectListRows(projects), [projects])
  const visibleRows = useMemo(() => {
    const value = query.trim().toLocaleLowerCase()
    return value ? rows.filter((row) => row.project.name.toLocaleLowerCase().includes(value)) : rows
  }, [query, rows])

  return (
    <PageBody width="list" data-testid="projects-page" data-phone-projects className="todoist-phone-projects">
      <PageHeader
        title={t('My Projects')}
        barActions
        actions={<Button variant="ghost" size="sm" icon="settings" onClick={() => navigate({ view: 'settings' })}>{t('Settings')}</Button>}
      />

      <div className="todoist-projects-content">
        <div className="todoist-projects-meta">
          <span className="text-meta text-muted">{t('Free')}</span>
        </div>

        <div className="todoist-projects-controls">
          <label className="todoist-projects-search-wrap">
            <Icon name="search" size="sm" aria-hidden="true" />
            <input
              className="ui-input todoist-projects-search"
              type="search"
              placeholder={t('Search projects')}
              aria-label={t('Search projects')}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoComplete="off"
            />
          </label>
          <div className="todoist-projects-actions">
            <button
              type="button"
              role="switch"
              aria-label={t('Archived projects only')}
              aria-checked="false"
              className="todoist-projects-archive-switch"
              onClick={() => navigate({ view: 'projects', archived: true })}
            >
              <span aria-hidden="true" className="todoist-projects-switch-track"><span /></span>
              <span>{t('Archived projects only')}</span>
            </button>
            <Menu
              kind="menu"
              label={t('Add')}
              namedByContent
              trigger={<><Icon name="plus" size="sm" /><span>{t('Add')}</span><Icon name="chevron-down" size="xs" /></>}
              triggerClassName="ui-btn ui-btn--secondary ui-btn--sm todoist-projects-add"
            >
              <MenuItem label={t('New project')} icon="plus" onSelect={() => setCreating(true)} />
              <MenuItem label={t('From a template…')} icon="copy" onSelect={requestTemplateDialog} />
            </Menu>
          </div>
        </div>

        {!loaded && <Skeleton shape="row" count={5} label={t('Loading the list…')} />}
        {loaded && visibleRows.length === 0 && (
          <EmptyState
            icon="folder"
            title={query ? t('Nothing matches.') : t('No projects yet')}
            body={query ? undefined : t('Projects hold tasks; labels describe them. Create a project to group work in the sidebar.')}
            control={!query ? <Button size="sm" variant="primary" icon="plus" onClick={() => setCreating(true)}>{t('New project')}</Button> : undefined}
          />
        )}
        {loaded && visibleRows.length > 0 && (
          <>
            <div className="todoist-projects-count">{t('{n, plural, one {# project} other {# projects}}', { n: rows.length })}</div>
            <ul role="tree" aria-label={t('Projects')} className="todoist-projects-tree">
              {visibleRows.map((row) => <ProjectRow key={row.project.id} {...row} />)}
            </ul>
            <button type="button" className="todoist-projects-add-project" onClick={() => setCreating(true)}>
              <Icon name="plus" size="sm" />
              <span>{t('Add project')}</span>
            </button>
          </>
        )}
      </div>

      {creating && (
        <NamePrompt title={t('New project')} label={t('Project name')} confirm={t('Create')} onCancel={() => setCreating(false)}
          onSubmit={async (name) => {
            const id = await createProject({ name })
            setCreating(false)
            navigate({ view: 'project', id })
          }} />
      )}
    </PageBody>
  )
}

function ProjectRow({ project, depth, hasChildren }: ProjectListRow) {
  return (
    <li role="treeitem" aria-level={depth + 1} data-project-row={project.id} className="todoist-project-row" style={{ paddingInlineStart: `${depth * 1.5}rem` }}>
      <button type="button" onClick={() => navigate({ view: 'project', id: project.id })}>
        <ProjectMark project={project} size="md" />
        <span className="user-text min-w-0 flex-1 truncate">{project.name}</span>
        {hasChildren && <span className="sr-only">{t('Contains sub-projects')}</span>}
      </button>
    </li>
  )
}
