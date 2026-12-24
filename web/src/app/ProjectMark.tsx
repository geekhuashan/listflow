import type { Project } from '../lib/types'
import { hueFor, Icon } from '../ui'

const MARK_PX = { xs: 14, sm: 20, md: 22 } as const

/** The project's Todoist-style # prefix, in the theme's shade of the project's colour. */
export function ProjectMark({ project, size = 'sm' }: { project: Pick<Project, 'color' | 'icon'>; size?: keyof typeof MARK_PX }) {
  const hue = project.color ? hueFor(project.color) : undefined
  return (
    <span aria-hidden="true" data-hue={hue} className="inline-flex shrink-0 items-center justify-center text-hue-solid">
      <Icon name="hash" size={MARK_PX[size]} />
    </span>
  )
}
