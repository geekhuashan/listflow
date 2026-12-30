// The voice capture dialog (Todoist's Ramble): say or type several things at once, Google
// Gemini splits them into tasks, and you check them before they are added.
import { useMemo, useState } from 'react'
import { composing } from '../lib/composeKey'
import { t } from '../lib/i18n'
import { useLabels, useLiveSections, useProjects } from '../lib/localData'
import { createSubtask, createTask } from '../lib/ops'
import { PRIORITY_RING } from '../lib/priority'
import { visibleProjects } from '../lib/projects'
import type { Due, Project, Section } from '../lib/types'
import { Button, Dialog, DialogFooter, Icon, Notice } from '../ui'
import { showBulkToast } from './bulk/toastStore'
import { ProjectMark } from './ProjectMark'
import { navigate } from './router'
import { useRamble, type ParsedRambleTask } from './useRamble'

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export function VoiceRambleDialog({ defaultProjectId, autoRecord, onClose }: {
  defaultProjectId: string | null
  autoRecord: boolean
  onClose: () => void
}) {
  const allProjects = useProjects()
  const projects = useMemo(() => visibleProjects(allProjects), [allProjects])
  const sections = useLiveSections()
  const labels = useLabels()
  const ramble = useRamble({ projects, sections, labels, defaultProjectId, autoRecord })
  const { phase, error, tasks } = ramble
  const [saving, setSaving] = useState(false)
  // Kept here, so typed text is still there when reading it fails.
  const [manualText, setManualText] = useState('')
  const labelIdByName = useMemo(() => {
    const map = new Map<string, string>()
    for (const l of labels) if (!l.deleted_at) map.set(l.name.toLowerCase(), l.id)
    return map
  }, [labels])

  const cancelAndClose = () => { ramble.discardRecording(); onClose() }
  const selectedCount = tasks.filter((tk) => tk.checked && tk.title.trim()).length

  const confirmCreate = async () => {
    const chosen = tasks.filter((tk) => tk.checked && tk.title.trim())
    if (chosen.length === 0 || saving) return
    setSaving(true)
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
      for (const tk of chosen) {
        let due: Due | null = null
        if (tk.due_date) {
          due = tk.due_time ? { date: tk.due_date, time: tk.due_time, ...(timezone ? { tz: timezone } : {}) } : { date: tk.due_date }
        }
        const labelIds = tk.labels.map((name) => labelIdByName.get(name.toLowerCase())).filter((id): id is string => !!id)
        const parentId = await createTask({
          title: tk.title.trim(),
          description: tk.description || undefined,
          due,
          priority: tk.priority,
          project_id: tk.project_id || null,
          section_id: tk.project_id && tk.section_id ? tk.section_id : null,
          labels: labelIds,
        })
        for (const sub of tk.subtasks) {
          if (sub.trim()) await createSubtask(parentId, sub.trim())
        }
      }
      showBulkToast(t('{n, plural, one {# task added} other {# tasks added}}', { n: chosen.length }), null)
      onClose()
    } catch (err) {
      ramble.setError(err instanceof Error ? err.message : String(err))
      setSaving(false)
    }
  }

  return (
    <Dialog title={t('Voice to Todo List')} onClose={cancelAndClose} size="md" testId="voice-ramble-dialog">
      <div className="space-y-4" data-voice-ramble-modal data-listening={ramble.recording || undefined} data-paused={ramble.paused || undefined}>
        {error && (
          <Notice tone="danger">
            <span data-ramble-error>{error}</span>
            {error.includes('Settings') && (
              <> <button type="button" className="underline font-medium" onClick={() => { cancelAndClose(); navigate({ view: 'settings', section: 'ai', page: 'assistant' }) }}>{t('Open AI settings')}</button></>
            )}
          </Notice>
        )}
        {phase === 'record' && <RecordStep ramble={ramble} text={manualText} onText={setManualText} />}
        {phase === 'parsing' && <ReadingStep />}
        {phase === 'review' && <ReviewStep ramble={ramble} projects={projects} sections={sections} />}
      </div>

      <DialogFooter className="mt-4">
        {phase === 'review' ? (
          <>
            <Button variant="ghost" onClick={ramble.restart} disabled={saving}>{t('Record again')}</Button>
            <Button variant="primary" onClick={() => void confirmCreate()} disabled={selectedCount === 0 || saving} data-ramble-confirm>
              {saving ? t('Adding…') : t('{n, plural, one {Add # task} other {Add # tasks}}', { n: selectedCount })}
            </Button>
          </>
        ) : <Button variant="ghost" onClick={cancelAndClose}>{t('Cancel')}</Button>}
      </DialogFooter>
    </Dialog>
  )
}

type Ramble = ReturnType<typeof useRamble>

/** Say it, or type it. */
function RecordStep({ ramble, text, onText }: { ramble: Ramble; text: string; onText: (text: string) => void }) {
  const { recording, paused, seconds, clip } = ramble
  const submit = () => { if (text.trim()) ramble.submitText(text.trim()) }
  return (
    <>
      <div data-ramble-stage className="flex flex-col items-center justify-center rounded-card border border-soft bg-canvas px-5 py-6 text-center">
        <div data-ramble-meter className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-accent">
          {recording ? (
            <div className="flex items-center gap-1" aria-hidden="true" data-ramble-wave>
              <span className="h-3 w-1 animate-pulse rounded-full bg-accent" />
              <span className="h-6 w-1 animate-bounce rounded-full bg-accent [animation-delay:120ms]" />
              <span className="h-8 w-1 animate-pulse rounded-full bg-accent [animation-delay:240ms]" />
              <span className="h-5 w-1 animate-bounce rounded-full bg-accent [animation-delay:180ms]" />
              <span className="h-3.5 w-1 animate-pulse rounded-full bg-accent [animation-delay:90ms]" />
            </div>
          ) : (
            <Icon name="audio-lines" size="lg" />
          )}
        </div>
        <div className="text-title font-semibold text-strong">
          {paused ? t('Paused {time}', { time: formatTimer(seconds) })
            : recording ? t('Listening… {time}', { time: formatTimer(seconds) })
              : clip ? t('Recording stopped. It hasn’t been sent.') : t('Say what you need to do')}
        </div>
        <p data-ramble-example className="order-first mb-3 max-w-sm text-meta text-muted">
          {t('For example: “Call the dentist tomorrow at nine, send the handbook to the team by Friday, and buy bananas.”')}
        </p>
        <p className="mt-1 max-w-sm text-meta text-muted">
          {t('Record up to 85 seconds. When you send, Gemini receives the recording or text along with project and label names. You can review the tasks before adding them.')}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          {clip ? (
            <>
              <Button variant="ghost" onClick={() => void ramble.startRecording()}>{t('Record again')}</Button>
              <Button variant="primary" data-ramble-send onClick={() => void ramble.sendClip(clip)}>{t('Send recording')}</Button>
            </>
          ) : recording ? (
            <>
              <Button variant="ghost" data-ramble-pause onClick={ramble.togglePause}>
                {paused ? t('Resume recording') : t('Pause recording')}
              </Button>
              <Button variant="primary" icon="arrow-up" onClick={ramble.finishRecording} data-ramble-finish>
                {t('Send recording')}
              </Button>
            </>
          ) : (
            <Button variant="primary" icon="mic" onClick={() => void ramble.startRecording()} data-ramble-start>
              {t('Start recording')}
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-2 border-t border-soft pt-3">
        <label htmlFor="ramble-manual-input" className="block text-hint font-medium text-muted">
          {t('Or type or paste text. Google Gemini splits it into tasks.')}
        </label>
        <div className="flex gap-2">
          <textarea
            id="ramble-manual-input"
            data-ramble-text-input
            rows={2}
            value={text}
            onChange={(e) => onText(e.target.value)}
            placeholder={t('Several things to do, with dates and projects…')}
            className="ui-input min-h-14 flex-1 resize-none py-2 text-body"
            onKeyDown={(e) => {
              if (composing(e)) return
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); submit() }
            }}
          />
          <Button
            variant="secondary"
            disabled={!text.trim()}
            data-ramble-text-submit
            onClick={submit}
          >
            {t('Send text')}
          </Button>
        </div>
      </div>
    </>
  )
}

function ReadingStep() {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center" data-ramble-parsing>
      <Icon name="loader-circle" size="lg" className="animate-spin text-accent" />
      <p className="mt-3 text-body font-medium text-strong">{t('Google Gemini is reading your tasks…')}</p>
      <p className="mt-1 text-meta text-muted">{t('It fills in projects, sections, dates, priorities and subtasks.')}</p>
    </div>
  )
}

/** The tasks that were read, each to check, rename or leave out. */
function ReviewStep({ ramble, projects, sections }: { ramble: Ramble; projects: readonly Project[]; sections: readonly Section[] }) {
  const { transcript, tasks, setTasks } = ramble
  return (
    <div className="space-y-3" data-ramble-review>
      {transcript && (
        <div className="rounded-card bg-canvas px-3 py-2 text-meta text-muted" data-ramble-transcript>
          <span className="font-medium text-strong">{t('Heard')}</span> “{transcript}”
        </div>
      )}
      <ul className="max-h-80 divide-y divide-soft overflow-y-auto rounded-card border border-default bg-surface" data-ramble-tasks>
        {tasks.map((task, index) => (
          <RambleTaskItem key={task.id} task={task} index={index}
            project={projects.find((p) => p.id === task.project_id)} section={sections.find((s) => s.id === task.section_id)}
            onChange={(patch) => setTasks((prev) => prev.map((x) => (x.id === task.id ? { ...x, ...patch } : x)))} />
        ))}
      </ul>
    </div>
  )
}

function RambleTaskItem({ task: tk, index, project, section, onChange }: {
  task: ParsedRambleTask
  index: number
  project?: Project
  section?: Section
  onChange: (patch: Partial<ParsedRambleTask>) => void
}) {
  return (
    <li data-ramble-task-item={index} className="flex items-start gap-2.5 px-3 py-2.5">
      <button
        type="button"
        aria-checked={tk.checked}
        role="checkbox"
        aria-label={tk.title}
        onClick={() => onChange({ checked: !tk.checked })}
        className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full"
      >
        <span className={`flex size-4.5 items-center justify-center rounded-full border-2 transition-colors ${tk.checked ? 'border-accent bg-accent text-on-accent' : PRIORITY_RING[tk.priority]}`}>
          {tk.checked && <Icon name="check" size={11} />}
        </span>
      </button>
      <div className="min-w-0 flex-1 space-y-1">
        <input
          type="text"
          value={tk.title}
          aria-label={t('Task title')}
          onChange={(e) => onChange({ title: e.target.value })}
          className="w-full bg-transparent text-body font-medium text-strong outline-none focus:underline"
        />
        {tk.description && <p className="text-meta text-muted">{tk.description}</p>}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-hint text-muted">
          {tk.due_date && (
            <span className="inline-flex items-center gap-1 text-accent" data-ramble-task-due>
              <Icon name="calendar-days" size={12} />
              <span>{tk.due_date}{tk.due_time ? ` ${tk.due_time}` : ''}</span>
            </span>
          )}
          {tk.priority < 4 && (
            <span className="font-semibold text-accent">P{tk.priority}</span>
          )}
          <span className="inline-flex items-center gap-1">
            {project ? (
              <>
                <ProjectMark project={project} size="xs" />
                <span>{project.name}{section ? ` / ${section.name}` : ''}</span>
              </>
            ) : (
              <>
                <Icon name="inbox" size={12} />
                <span>{t('Inbox')}</span>
              </>
            )}
          </span>
        </div>
        {tk.subtasks.length > 0 && (
          <ul className="mt-1.5 space-y-1 border-s-2 border-soft ps-2.5 text-meta text-muted">
            {tk.subtasks.map((sub, sIdx) => (
              <li key={sIdx} className="flex items-center gap-1.5">
                <Icon name="corner-down-right" size={11} />
                <span>{sub}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  )
}
