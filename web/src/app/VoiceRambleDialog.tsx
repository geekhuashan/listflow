import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { composing } from '../lib/composeKey'
import { logicalToday } from '../lib/dates'
import { t } from '../lib/i18n'
import { useLabels, useLiveSections, useProjects } from '../lib/localData'
import { createSubtask, createTask } from '../lib/ops'
import { PRIORITY_RING } from '../lib/priority'
import { visibleProjects } from '../lib/projects'
import type { Due } from '../lib/types'
import { Button, Dialog, DialogFooter, Icon, Notice } from '../ui'
import { showBulkToast } from './bulk/toastStore'
import { ProjectMark } from './ProjectMark'
import { navigate, type Route } from './router'

export interface RambleOpenOptions {
  projectId?: string | null
  autoRecord?: boolean
}

type Listener = (opts: RambleOpenOptions) => void
let listener: Listener | null = null

/** Opens the online Google Gemini Voice-to-TodoList (Todoist Ramble) dialog from any surface. */
export function openVoiceRamble(opts: RambleOpenOptions = {}): void {
  listener?.({ autoRecord: true, ...opts })
}

interface ParsedRambleTask {
  id: string
  checked: boolean
  title: string
  description: string
  due_date: string
  due_time: string
  priority: 1 | 2 | 3 | 4
  project_id: string
  section_id: string
  labels: string[]
  subtasks: string[]
}

interface RambleApiResponse {
  transcript: string
  tasks: {
    title: string
    description?: string
    due_date?: string
    due_time?: string
    priority?: number
    project_id?: string
    section_id?: string
    labels?: string[]
    subtasks?: string[]
  }[]
  model?: string
}

function pickRecorderMime(): string {
  if (typeof MediaRecorder === 'undefined') return ''
  for (const m of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/ogg']) {
    if (typeof MediaRecorder.isTypeSupported !== 'function' || MediaRecorder.isTypeSupported(m)) return m
  }
  return ''
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : ''
      const comma = res.indexOf(',')
      resolve(comma >= 0 ? res.slice(comma + 1) : res)
    }
    reader.onerror = () => reject(new Error('Failed to read recorded audio'))
    reader.readAsDataURL(blob)
  })
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export function VoiceRambleHost({ route }: { route: Route }) {
  const [open, setOpen] = useState(false)
  const [opts, setOpts] = useState<RambleOpenOptions>({})

  useEffect(() => {
    listener = (next) => {
      setOpts(next)
      setOpen(true)
    }
    return () => {
      listener = null
    }
  }, [])

  // Support launching directly from Android Home Widget or deep link (`/?ramble=1`).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('ramble') === '1') {
      params.delete('ramble')
      const clean = window.location.pathname + (params.toString() ? `?${params.toString()}` : '') + window.location.hash
      window.history.replaceState(null, '', clean)
      setOpts({ autoRecord: true, projectId: route.view === 'project' ? route.id : null })
      setOpen(true)
    }
  }, [route])

  if (!open) return null
  const defaultProjectId = opts.projectId !== undefined ? opts.projectId : route.view === 'project' ? route.id : null
  return <VoiceRambleDialog defaultProjectId={defaultProjectId} autoRecord={opts.autoRecord !== false} onClose={() => setOpen(false)} />
}

interface RambleDialogProps {
  defaultProjectId: string | null
  autoRecord: boolean
  onClose: () => void
}

function useRambleCapture({ defaultProjectId, autoRecord, onClose }: RambleDialogProps) {
  const allProjects = useProjects()
  const projects = useMemo(() => visibleProjects(allProjects), [allProjects])
  const sections = useLiveSections()
  const labels = useLabels()

  const [phase, setPhase] = useState<'record' | 'parsing' | 'review'>('record')
  const [paused, setPaused] = useState(false)
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [manualText, setManualText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [transcript, setTranscript] = useState('')
  const [tasks, setTasks] = useState<ParsedRambleTask[]>([])

  const mediaRef = useRef<{ recorder: MediaRecorder; stream: MediaStream; chunks: Blob[]; mime: string } | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const submitOnStopRef = useRef(false)
  const pendingRequest = useRef(0)
  const [clip, setClip] = useState<Blob | null>(null)

  const stopStream = useCallback(() => {
    pendingRequest.current++
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    const cur = mediaRef.current
    if (cur) {
      for (const track of cur.stream.getTracks()) track.stop()
      mediaRef.current = null
    }
    setPaused(false)
    setRecording(false)
  }, [])

  const parseWithGemini = useCallback(async (payload: { audio_base64?: string; mime_type?: string; text?: string }) => {
    setPhase('parsing')
    setError(null)
    try {
      const today = logicalToday()
      const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(new Date())
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai'
      const projectList = projects.map((p) => ({
        id: p.id,
        name: p.name,
        sections: sections.filter((s) => !s.deleted_at && !s.archived_at && s.project_id === p.id).map((s) => ({ id: s.id, name: s.name })),
      }))
      const labelList = labels.filter((l) => !l.deleted_at).map((l) => l.name)

      const resp = await fetch('/api/v1/voice/ramble', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          today,
          weekday,
          timezone,
          default_project_id: defaultProjectId ?? '',
          projects: projectList,
          labels: labelList,
        }),
      })
      const data = await resp.json().catch(() => ({}))
      if (!resp.ok) {
        const msg = (data as { error?: { message?: string }; message?: string })?.error?.message || (data as { message?: string })?.message || `HTTP ${resp.status}`
        throw new Error(msg)
      }
      const res = data as RambleApiResponse
      setTranscript(res.transcript || '')
      const validProjectIds = new Set(projects.map((p) => p.id))
      const validSectionIds = new Set(sections.map((s) => s.id))
      const mapped: ParsedRambleTask[] = (res.tasks || []).map((item, idx) => {
        const pr = item.priority && item.priority >= 1 && item.priority <= 4 ? (item.priority as 1 | 2 | 3 | 4) : 4
        const pid = item.project_id && validProjectIds.has(item.project_id) ? item.project_id : defaultProjectId ?? ''
        const sid = item.section_id && validSectionIds.has(item.section_id) ? item.section_id : ''
        return {
          id: `ramble-${idx}-${Date.now()}`,
          checked: true,
          title: item.title.trim(),
          description: (item.description || '').trim(),
          due_date: (item.due_date || '').trim(),
          due_time: (item.due_time || '').trim(),
          priority: pr,
          project_id: pid,
          section_id: sid,
          labels: item.labels || [],
          subtasks: (item.subtasks || []).map((s) => s.trim()).filter(Boolean),
        }
      })
      if (mapped.length === 0) {
        setPhase('record')
        setError(res.transcript ? `已识别到：“${res.transcript}”，但未提取出明确的待办事项，请重试或补充。` : '未检测到清晰语音，请靠近麦克风再说一次，或在下方直接输入文字。')
        return
      }
      setTasks(mapped)
      setPhase('review')
    } catch (err) {
      setPhase('record')
      setError(err instanceof Error ? err.message : String(err))
    }
  }, [defaultProjectId, labels, projects, sections])

  const sendClip = useCallback(async (blob: Blob) => {
    setClip(null)
    setPhase('parsing')
    try {
      await parseWithGemini({ audio_base64: await blobToBase64(blob), mime_type: blob.type })
    } catch {
      setError('无法读取录音，请重新录制。')
      setPhase('record')
    }
  }, [parseWithGemini])

  const startRecording = useCallback(async () => {
    if (mediaRef.current) return
    const request = ++pendingRequest.current
    setClip(null)
    setError(null)
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('当前浏览器不支持麦克风录音，可直接在下方输入框粘贴或输入口述内容进行在线拆单。')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (pendingRequest.current !== request) {
        for (const track of stream.getTracks()) track.stop()
        return
      }
      const mime = pickRecorderMime()
      let recorder: MediaRecorder
      try {
        recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream)
      } catch (err) {
        for (const track of stream.getTracks()) track.stop()
        throw err
      }
      const chunks: Blob[] = []
      submitOnStopRef.current = false
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data)
      }
      recorder.onstop = () => {
        if (pendingRequest.current !== request) return
        const shouldSubmit = submitOnStopRef.current
        const finalMime = recorder.mimeType || mime || 'audio/webm'
        stopStream()
        const blob = new Blob(chunks, { type: finalMime })
        if (blob.size < 256) {
          setError('录音时间太短，请再说一次或在下方输入文字。')
          return
        }
        if (shouldSubmit) void sendClip(blob)
        else setClip(blob)
      }
      mediaRef.current = { recorder, stream, chunks, mime: recorder.mimeType || mime }
      setSeconds(0)
      recorder.start(250)
      setRecording(true)
      let elapsed = 0
      timerRef.current = setInterval(() => {
        if (recorder.state === 'paused') return
        setSeconds(++elapsed)
        if (elapsed >= 85 && recorder.state !== 'inactive') recorder.stop()
      }, 1000)
    } catch {
      if (pendingRequest.current !== request) return
      stopStream()
      setError('无法访问麦克风（请检查浏览器麦克风权限），你也可以直接在下方输入文字由 Gemini 在线拆单。')
    }
  }, [sendClip, stopStream])

  useEffect(() => {
    if (autoRecord) void startRecording()
    return () => {
      submitOnStopRef.current = false
      if (mediaRef.current && mediaRef.current.recorder.state !== 'inactive') {
        mediaRef.current.recorder.stop()
      }
      stopStream()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const togglePause = () => {
    const recorder = mediaRef.current?.recorder
    if (recorder?.state === 'recording') {
      recorder.pause()
      setPaused(true)
    } else if (recorder?.state === 'paused') {
      recorder.resume()
      setPaused(false)
    }
  }

  const finishRecording = () => {
    submitOnStopRef.current = true
    if (mediaRef.current && mediaRef.current.recorder.state !== 'inactive') {
      mediaRef.current.recorder.stop()
    }
  }

  const cancelAndClose = () => {
    submitOnStopRef.current = false
    if (mediaRef.current && mediaRef.current.recorder.state !== 'inactive') {
      mediaRef.current.recorder.stop()
    }
    stopStream()
    onClose()
  }

  const submitText = () => {
    if (!manualText.trim()) return
    const recorder = mediaRef.current?.recorder
    if (recorder && recorder.state !== 'inactive') recorder.stop()
    stopStream()
    setClip(null)
    void parseWithGemini({ text: manualText.trim() })
  }

  return {
    projects, sections, labels, tasks, setTasks, phase, setPhase, error, setError, transcript,
    manualText, setManualText, submitText, recording, paused, togglePause, seconds, clip, sendClip, startRecording, finishRecording, cancelAndClose,
  }
}

function VoiceRambleDialog(props: RambleDialogProps) {
  const { onClose } = props
  const {
    projects, sections, labels, tasks, setTasks, phase, setPhase, error, setError, transcript,
    manualText, setManualText, submitText, recording, paused, togglePause, seconds, clip, sendClip, startRecording, finishRecording, cancelAndClose,
  } = useRambleCapture(props)
  const [saving, setSaving] = useState(false)
  const projectById = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects])
  const sectionById = useMemo(() => new Map(sections.map((s) => [s.id, s])), [sections])
  const labelIdByName = useMemo(() => {
    const map = new Map<string, string>()
    for (const l of labels) if (!l.deleted_at) map.set(l.name.toLowerCase(), l.id)
    return map
  }, [labels])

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
      showBulkToast(`已通过语音智能创建 ${chosen.length} 条待办`, null)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setSaving(false)
    }
  }

  return (
    <Dialog title={t('Voice to Todo List')} onClose={cancelAndClose} size="md" testId="voice-ramble-dialog">
      <div className="space-y-4" data-voice-ramble-modal data-listening={recording || undefined} data-paused={paused || undefined}>
        {error && (
          <Notice tone="danger">
            <span data-ramble-error>{error}</span>
            {error.includes('Settings') && (
              <> <button type="button" className="underline font-medium" onClick={() => { cancelAndClose(); navigate({ view: 'settings', section: 'ai', page: 'assistant' }) }}>前往 AI 设置</button></>
            )}
          </Notice>
        )}

        {phase === 'record' && (
          <>
            <div data-ramble-stage className="flex flex-col items-center justify-center rounded-2xl border border-soft bg-canvas px-5 py-6 text-center">
              {recording && <div data-ramble-example className="hidden">试着说
                <p className="mt-2 text-2xl font-semibold">“下周一去公园，出门前记得带水和野餐垫”</p>
              </div>}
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
                {recording ? `${paused ? '已暂停' : '正在倾听…'} ${formatTimer(seconds)}` : clip ? '录音已结束，尚未发送' : '随口说出你的待办事项'}
              </div>
              <p className="mt-1 max-w-sm text-meta text-muted">
                录音最长 85 秒。点「发送录音」或「发送文字」后，服务器会把所选内容和项目、分组、标签信息交给 Gemini 解析。确认清单后才会创建任务。
              </p>
              <div className="mt-4 flex items-center gap-2.5">
                {clip ? (
                  <>
                    <Button variant="ghost" onClick={() => void startRecording()}>重新录制</Button>
                    <Button variant="primary" data-ramble-send onClick={() => void sendClip(clip)}>发送录音</Button>
                  </>
                ) : recording ? (
                  <>
                    <Button variant="ghost" onClick={togglePause} data-ramble-pause>{paused ? '继续录音' : '暂停录音'}</Button>
                    <Button variant="primary" icon="arrow-up" onClick={finishRecording} data-ramble-finish>
                      发送录音
                    </Button>
                  </>
                ) : (
                  <Button variant="primary" icon="mic" onClick={() => void startRecording()} data-ramble-start>
                    开始语音输入
                  </Button>
                )}
              </div>
            </div>

            <div className="space-y-2 border-t border-soft pt-3">
              <label htmlFor="ramble-manual-input" className="block text-hint font-medium text-muted">
                也可以输入文字，发送文字会丢弃当前录音。
              </label>
              <div className="flex gap-2">
                <textarea
                  id="ramble-manual-input"
                  data-ramble-text-input
                  rows={2}
                  value={manualText}
                  onChange={(e) => setManualText(e.target.value)}
                  placeholder="输入一段包含多件事、日期、项目的自然语言…"
                  className="ui-input min-h-14 flex-1 resize-none py-2 text-body"
                  onKeyDown={(e) => {
                    if (composing(e)) return
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && manualText.trim()) {
                      e.preventDefault()
                      submitText()
                    }
                  }}
                />
                <Button
                  variant="secondary"
                  disabled={!manualText.trim()}
                  data-ramble-text-submit
                  onClick={submitText}
                >
                  发送文字
                </Button>
              </div>
            </div>
          </>
        )}

        {phase === 'parsing' && (
          <div className="flex flex-col items-center justify-center py-10 text-center" data-ramble-parsing>
            <Icon name="loader-circle" size="lg" className="animate-spin text-accent" />
            <p className="mt-3 text-body font-medium text-strong">Google Gemini 正在云端识别并拆解待办清单…</p>
            <p className="mt-1 text-meta text-muted">自动匹配项目、分组、日期时间、优先级与子任务</p>
          </div>
        )}

        {phase === 'review' && (
          <div className="space-y-3" data-ramble-review>
            {transcript && (
              <div className="rounded-xl bg-canvas px-3 py-2 text-meta text-muted" data-ramble-transcript>
                <span className="font-medium text-strong">识别原文：</span>“{transcript}”
              </div>
            )}
            <ul className="max-h-80 divide-y divide-soft overflow-y-auto rounded-xl border border-default bg-surface" data-ramble-tasks>
              {tasks.map((tk, idx) => {
                const proj = tk.project_id ? projectById.get(tk.project_id) : undefined
                const sec = tk.section_id ? sectionById.get(tk.section_id) : undefined
                return (
                  <li key={tk.id} data-ramble-task-item={idx} className="flex items-start gap-2.5 px-3 py-2.5">
                    <button
                      type="button"
                      aria-checked={tk.checked}
                      role="checkbox"
                      onClick={() => setTasks((prev) => prev.map((x, i) => (i === idx ? { ...x, checked: !x.checked } : x)))}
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
                        onChange={(e) => setTasks((prev) => prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))}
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
                          {proj ? (
                            <>
                              <ProjectMark project={proj} size="xs" />
                              <span>{proj.name}{sec ? ` / ${sec.name}` : ''}</span>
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
              })}
            </ul>
          </div>
        )}
      </div>

      <DialogFooter className="mt-4">
        {phase === 'review' ? (
          <>
            <Button variant="ghost" onClick={() => { setPhase('record'); setTasks([]) }} disabled={saving}>
              重新录制
            </Button>
            <Button variant="primary" onClick={() => void confirmCreate()} disabled={selectedCount === 0 || saving} data-ramble-confirm>
              {saving ? '正在创建…' : `添加 ${selectedCount} 条待办`}
            </Button>
          </>
        ) : (
          <Button variant="ghost" onClick={cancelAndClose}>
            {t('Cancel')}
          </Button>
        )}
      </DialogFooter>
    </Dialog>
  )
}
