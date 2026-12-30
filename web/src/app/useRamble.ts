// The voice capture dialog's recording and its reading by the server (Google Gemini through
// /api/v1/voice/ramble): one recording at a time, at most 85 seconds, or typed text.
import { useCallback, useEffect, useRef, useState } from 'react'
import { formatDateParts, logicalToday, viewerZone } from '../lib/dates'
import { t } from '../lib/i18n'
import type { Label, Project, Section } from '../lib/types'

export interface ParsedRambleTask {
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
    reader.onerror = () => reject(new Error(t('The recorded audio could not be read.')))
    reader.readAsDataURL(blob)
  })
}

export function useRamble({ projects, sections, labels, defaultProjectId, autoRecord }: {
  projects: readonly Project[]
  sections: readonly Section[]
  labels: readonly Label[]
  defaultProjectId: string | null
  autoRecord: boolean
}) {
  const [phase, setPhase] = useState<'record' | 'parsing' | 'review'>('record')
  const [paused, setPaused] = useState(false)
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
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
      const weekday = formatDateParts(today, { weekday: 'long' }, 'en-US')
      const timezone = viewerZone()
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
        setError(res.transcript ? t('Heard “{text}”, but found no clear task in it. Try again or add detail.', { text: res.transcript }) : t('No clear speech was heard. Speak closer to the microphone, or type below.'))
        return
      }
      setClip(null)
      setTasks(mapped)
      setPhase('review')
    } catch (err) {
      setPhase('record')
      setError(err instanceof Error ? err.message : String(err))
    }
  }, [defaultProjectId, labels, projects, sections])

  const sendClip = useCallback(async (blob: Blob) => {
    // Keep the clip for an explicit retry if encoding or the request fails.
    const request = pendingRequest.current
    setClip(blob)
    setPhase('parsing')
    try {
      const audio = await blobToBase64(blob)
      if (request !== pendingRequest.current) return
      await parseWithGemini({ audio_base64: audio, mime_type: blob.type })
    } catch {
      setError(t('The recorded audio could not be read.'))
      setPhase('record')
    }
  }, [parseWithGemini])

  const startRecording = useCallback(async () => {
    if (mediaRef.current) return
    const request = ++pendingRequest.current
    setClip(null)
    setError(null)
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError(t('This browser cannot record from the microphone. Type or paste your text below instead.'))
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
          setError(t('The recording was too short. Try again, or type below.'))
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
      setError(t('The microphone is not available. Check the browser’s microphone permission, or type below.'))
    }
  }, [sendClip, stopStream])

  const discardRecording = useCallback(() => {
    const recorder = mediaRef.current?.recorder
    // Invalidate pending permission and stop callbacks before stopping the recorder.
    stopStream()
    if (recorder && recorder.state !== 'inactive') recorder.stop()
    setClip(null)
  }, [stopStream])

  useEffect(() => {
    if (autoRecord) void startRecording()
    return discardRecording
    // Only start on mount. Refreshes of project data must not restart the microphone.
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

  /** Reads typed text instead of a recording; one still running is dropped. */
  const submitText = (text: string) => {
    discardRecording()
    void parseWithGemini({ text })
  }

  const restart = () => { setPhase('record'); setTasks([]) }

  return { phase, recording, paused, togglePause, clip, sendClip, seconds, error, setError, transcript, tasks, setTasks, startRecording, finishRecording, discardRecording, submitText, restart }
}
