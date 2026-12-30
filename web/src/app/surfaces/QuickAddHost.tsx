// The `quick-add` view's and intent's engine (native-quick-add D1, D2): mounted by the channel
// host at the first question from the native sheet and kept, it holds what the web sheet's
// parse needs (the projects, labels, the person's parse settings and date formats) and
// answers each line at once, as the sheet's own field does on each keystroke. Its own chunk.
import { useEffect, useState } from 'react'
import type { ShellIntentResult, ShellQuickAdd, ShellQuickAddLine, ShellQuickAddPreview } from '../../generated/bridge'
import { logicalToday } from '../../lib/dates'
import { useEncryption } from '../../lib/e2ee'
import { t } from '../../lib/i18n'
import { useLabels, useProjects } from '../../lib/localData'
import { loadQuickAddSettings, onQuickAddSettingsChange, toTaskInput } from '../../lib/nlp'
import { useCurrentUserId } from '../../lib/sharing'
import { setQuickAddPrefill } from '../../lib/shellActions'
import { useDateTimeFormat } from '../DateTimePrefsProvider'
import { createLabelByName, pastedInputs, useAssignable, useParseContext } from '../QuickAdd'
import { addLine, addLines, requestQuickAddSheet, withListDefaults } from '../QuickAddSheet'
import { parseRoute, routePath } from '../router'
import { channelState } from '../../lib/shellChannelState'
import type { ParseResult } from '../../lib/nlp/parse'
import { dismissedSpans, parseLine, quickAddPreview, REMINDER_TOOL_SINCE } from './quickAddView'

export interface QuickAddEngine {
  preview: (line: ShellQuickAddLine) => ShellQuickAddPreview
  add: (args: ShellQuickAdd) => Promise<ShellIntentResult | { error: 'invalid' | 'locked' | 'not-found'; message?: string }>
}

export interface QuickAddFeed {
  /** Null until the host has read the person's projects and labels. */
  engine: QuickAddEngine | null
  /** Questions asked before the engine was there, answered once it is. */
  waiting: (() => void)[]
}

export default function QuickAddHost({ feed }: { feed: QuickAddFeed }): null {
  const projects = useProjects()
  const labels = useLabels()
  const [settings, setSettings] = useState(loadQuickAddSettings)
  useEffect(() => onQuickAddSettingsChange(() => setSettings(loadQuickAddSettings())), [])
  const members = useAssignable(projects)
  const context = useParseContext(settings, projects, null, members)
  const { resolved } = useDateTimeFormat()
  const enc = useEncryption()
  const locked = enc.enabled && !enc.unlocked
  const userId = useCurrentUserId() ?? undefined

  useEffect(() => {
    // The line's own list: its project answers `&name` (QuickAdd's `projectId`).
    const contextOf = (line: ShellQuickAddLine) => {
      const c = context()
      if (!c) return null
      const r = parseRoute(line.route)
      return { ...c, projectId: r.view === 'project' ? r.id : null }
    }
    // The list the line is added to; a section's "+" (`section:<id>`, "No section" without one)
    // opens as a section's add does on the web.
    const placeOf = (line: ShellQuickAddLine) => {
      const route = parseRoute(line.route)
      const section = line.section !== undefined && route.view === 'project'
        ? { projectId: route.id, sectionId: line.section.replace(/^section:/, '') || null, sectionName: '' }
        : undefined
      return { route, section }
    }
    // What the add below gives this line, so the chips and the saved task cannot differ.
    const saved = (line: ShellQuickAddLine, r: ParseResult | null) => {
      const { route, section } = placeOf(line)
      const start = r?.startDate ?? r?.start
      return withListDefaults({ title: '', ...(r?.due ? { due: r.due } : {}), ...(start ? { start } : {}), ...(r?.projectId ? { project_id: r.projectId } : {}) }, route, userId, section)
    }
    // The words of the date choices, worked out once while these settings hold.
    const phrases = new Map<string, string>()
    feed.engine = {
      preview: (line) => quickAddPreview({ line, context: contextOf(line), projects, labels, today: logicalToday(), dateTime: resolved, locked, phrases, saved: (r) => saved(line, r), reminder: (channelState().schema ?? 0) >= REMINDER_TOOL_SINCE }),
      add: async ({ line, lines, open }) => {
        if (locked) return { error: 'locked' }
        const { route, section } = placeOf(line)
        // More options: the web sheet with the line as typed (D3).
        if (open) {
          setQuickAddPrefill(line.text, dismissedSpans(line))
          return requestQuickAddSheet() ? { status: 'applied' } : { error: 'not-found', message: 'no quick-add sheet' }
        }
        if (lines && lines.length > 0) {
          const added = await addLines(await pastedInputs(lines, contextOf(line), labels), route, userId, section)
          return { status: status(), ...(added?.undoId ? { undo: added.undoId } : {}), ...(added ? { message: added.label } : {}) }
        }
        const text = line.text.trim()
        const parsed = parseLine(line, contextOf(line))
        // Only attributes so far, or nothing: the web sheet waits for a title too.
        if (!text || (parsed && !parsed.title)) return { error: 'invalid', message: 'no title' }
        const input = parsed ? await toTaskInput(parsed, { labels, createLabel: createLabelByName }) : { title: text }
        const { undo, taskId } = await addLine(input, route, userId, section)
        return { status: status(), ...(undo ? { undo } : {}), openTask: routePath({ view: 'task', id: taskId }), message: t('Added') }
      },
    }
    const waiting = feed.waiting.splice(0)
    for (const answer of waiting) answer()
  }, [feed, context, projects, labels, resolved, locked, userId])
  useEffect(() => () => { feed.engine = null }, [feed])
  return null
}

const status = () => (navigator.onLine === false ? 'queued' as const : 'applied' as const)
