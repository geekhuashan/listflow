import { t } from '../lib/i18n'
import { useSubtasks } from '../lib/localData'
import { PRIORITY_RING } from '../lib/priority'
import { Icon } from '../ui'
import { setPanelTaskId } from './panel'
import { completeWithUndo } from './undoable'

/**
 * Todoist-style inline subtasks rendered inside the lower body of a Board card,
 * separated by full-width hairlines with interactive priority checkboxes.
 */
export default function CardSubtasks({ taskId, readOnly }: { taskId: string; readOnly: boolean }) {
  const subtasks = useSubtasks(taskId)
  const open = subtasks.filter((s) => !s.deleted_at && !s.completed_at)
  if (open.length === 0) return null
  return (
    <ul
      data-card-subtasks
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className="-mx-2.5 -mb-2.5 mt-2 basis-[calc(100%+1.25rem)] divide-y divide-soft border-t border-soft"
    >
      {open.map((sub) => {
        const name = sub.title || t('Untitled')
        return (
          <li key={sub.id} data-card-subtask={sub.id} className="flex min-h-9 items-center gap-2.5 px-2.5 py-1.5 hover:bg-hover/60">
            <button
              type="button"
              disabled={readOnly}
              aria-label={t('Complete {title}', { title: name })}
              onClick={() => void completeWithUndo(sub.id, true)}
              className="group/subcheck inline-flex size-5 shrink-0 items-center justify-center rounded-full"
            >
              <span className={`flex size-4.5 items-center justify-center rounded-full border-2 transition-colors ${PRIORITY_RING[sub.priority]} group-hover/subcheck:bg-success-soft`}>
                <Icon name="check" size={10} className="text-muted opacity-0 transition-opacity group-hover/subcheck:opacity-100" />
              </span>
            </button>
            <button
              type="button"
              onClick={() => setPanelTaskId(sub.id)}
              className="user-text min-w-0 flex-1 truncate text-start text-body text-default hover:text-strong"
            >
              {name}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
