import type { Project } from '../lib/types'
import { hueFor } from '../ui'

const MARK_SIZE = { xs: 'text-hint', sm: 'text-meta', md: 'text-body' }

/** The project's Todoist-style # prefix, in the theme's shade of the project's colour. */
export function ProjectMark({ project, size = 'sm' }: { project: Pick<Project, 'color' | 'icon'>; size?: keyof typeof MARK_SIZE }) {
  const hue = project.color ? hueFor(project.color) : undefined
  return <span aria-hidden="true" data-hue={hue} className={`inline-flex shrink-0 items-center justify-center font-semibold leading-none text-hue-solid ${MARK_SIZE[size]}`}>#</span>
}
