// Todoist-style mobile Display bottom sheet: Layout (List / Board / Calendar),
// Completed tasks toggle, Sort (Grouping / Sorting), Filter (Date / Priority),
// and sticky Reset all / Done footer. Mounted globally in Shell so both native
// Android/iOS surfaces (via ShellChannelHost `sheet: 'display'`) and mobile web
// headers open it immediately with `useOverlay` (`covered: true`).
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { canPage, savePagedList } from '../../lib/phoneLayout'
import { usePagedList } from '../../ui/usePagedList'
import { prefersReducedMotion } from '../motion'
import { openHelp } from '../../lib/helpRequest'
import { t } from '../../lib/i18n'
import {
  DISPLAY_KINDS,
  listDisplayOf,
  listSortOptions,
  resetListDisplay,
  setListDisplay,
  type DisplayScope,
  type ListGroupBy,
} from '../../lib/listDisplay'
import {
  INBOX_FILTER_KEY,
  projectFilterKey,
  saveQueryFilter,
  TODAY_FILTER_KEY,
  UPCOMING_FILTER_KEY,
} from '../../lib/deviceFilters'
import { useAllLabels, useProjectPrefsRow, useProjectSectionRows, useProjectViewMode, useShowCompletedPref } from '../../lib/liveData'
import { useMeta, useUserPrefsRow } from '../../lib/localData'
import { useAccountRowLayout } from '../../lib/rowLayout'
import { INBOX_HOME, saveShowCompleted, saveViewMode } from '../../lib/sections'
import { sheetStore, closeMobileDisplaySheet, INBOX_SHOW_COMPLETED_META, saveInboxCompleted, readDisplayFilter } from '../../lib/phoneLayout'
import type { SortBy } from '../../lib/types'
import { isolate, useOverlay } from '../../ui/overlay/useOverlay'
import { useOverlayRoot } from '../../ui/overlay/overlayRoot'
import { act } from '../actionError'
import { navigate, parseRoute, routePath, type Route } from '../router'
import { GROUP_LABEL, orderPatch, SORT_LABEL } from './DisplayPanel'

export { openMobileDisplaySheet, closeMobileDisplaySheet, INBOX_SHOW_COMPLETED_META } from '../../lib/phoneLayout'

type DateFilterId = 'all' | 'today' | 'overdue' | 'next7' | 'nodate'
type PriorityFilterId = 'all' | 'p1' | 'p2' | 'p3' | 'p4'

const DATE_FILTERS: readonly { id: DateFilterId; label: () => string; term: string }[] = [
  { id: 'all', label: () => t('All'), term: '' },
  { id: 'today', label: () => t('Today'), term: 'today' },
  { id: 'overdue', label: () => t('Overdue'), term: 'overdue' },
  { id: 'next7', label: () => t('Next 7 days'), term: 'due <= 7 days' },
  { id: 'nodate', label: () => t('No date'), term: 'no date' },
]

const PRIORITY_FILTERS: readonly { id: PriorityFilterId; label: () => string; term: string }[] = [
  { id: 'all', label: () => t('All'), term: '' },
  { id: 'p1', label: () => 'Priority 1', term: 'p1' },
  { id: 'p2', label: () => 'Priority 2', term: 'p2' },
  { id: 'p3', label: () => 'Priority 3', term: 'p3' },
  { id: 'p4', label: () => 'Priority 4', term: 'p4' },
]

function parseQuickQuery(raw: string): { date: DateFilterId; priority: PriorityFilterId } {
  const parts = raw
    .split('&')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
  let date: DateFilterId = 'all'
  let priority: PriorityFilterId = 'all'
  for (const p of parts) {
    const df = DATE_FILTERS.find((d) => d.term && d.term === p)
    if (df) date = df.id
    const pf = PRIORITY_FILTERS.find((x) => x.term && x.term === p)
    if (pf) priority = pf.id
  }
  return { date, priority }
}

function buildQuickQuery(date: DateFilterId, priority: PriorityFilterId): string {
  const dTerm = DATE_FILTERS.find((d) => d.id === date)?.term ?? ''
  const pTerm = PRIORITY_FILTERS.find((p) => p.id === priority)?.term ?? ''
  return [dTerm, pTerm].filter(Boolean).join(' & ')
}

function scopeFromRoute(r: Route): DisplayScope | null {
  switch (r.view) {
    case 'inbox':
    case 'today':
    case 'upcoming':
      return { kind: r.view }
    case 'project':
      return { kind: 'project', id: r.id }
    case 'label':
      return { kind: 'label', id: r.id }
    default:
      return null
  }
}

function filterKeyFromScope(scope: DisplayScope): string | null {
  switch (scope.kind) {
    case 'inbox':
      return INBOX_FILTER_KEY
    case 'today':
      return TODAY_FILTER_KEY
    case 'upcoming':
      return UPCOMING_FILTER_KEY
    case 'project':
      return projectFilterKey(scope.id)
    default:
      return null
  }
}

export function encodeDisplayState(opts: {
  layout?: string
  completed?: boolean
  groupBy?: string
  sortBy?: string
  sortDir?: string
  query?: string
}): string {
  const { date, priority } = parseQuickQuery(opts.query ?? '')
  return [
    `layout=${opts.layout ?? 'list'}`,
    `completed=${opts.completed ? '1' : '0'}`,
    `group=${opts.groupBy ?? 'none'}`,
    `sort=${opts.sortBy ?? 'position'}`,
    `dir=${opts.sortDir ?? 'asc'}`,
    `date=${date}`,
    `prio=${priority}`,
  ].join(';')
}

export async function applyNativeDisplayPatch(
  routeStr: string | undefined,
  viewKind: string | undefined,
  rawPatch: string,
): Promise<boolean> {
  const fallbackPath = viewKind === 'today' ? '/today' : viewKind === 'upcoming' ? '/upcoming' : '/'
  const r = parseRoute(routeStr || fallbackPath)
  const scope = scopeFromRoute(r) ?? { kind: 'inbox' as const }
  const projectId = scope.kind === 'project' ? scope.id : null
  const filterKey = filterKeyFromScope(scope)

  const kv = new Map<string, string>()
  for (const part of rawPatch.split(';')) {
    const idx = part.indexOf('=')
    if (idx > 0) kv.set(part.slice(0, idx).trim(), part.slice(idx + 1).trim())
  }
  if (kv.size === 0) return false

  if (kv.get('reset') === '1') {
    if (canPage(scope.kind)) await savePagedList(scope.kind, false)
    if (scope.kind === 'today' || scope.kind === 'upcoming' || scope.kind === 'inbox') {
      await resetListDisplay({ kind: scope.kind })
    } else {
      const def = DISPLAY_KINDS[scope.kind]
      await setListDisplay(scope, { groupBy: def.groupBy, sortBy: def.sortBy, sortDir: 'asc' })
    }
    if (projectId) {
      await saveViewMode(projectId, 'list')
      await saveShowCompleted(projectId, false)
    }
    if (scope.kind === 'inbox') {
      await saveInboxCompleted(false)
    }
    if (filterKey) {
      await saveQueryFilter(filterKey, '')
    }
    return true
  }

  if (kv.has('completed')) {
    const on = kv.get('completed') === '1'
    if (projectId) await saveShowCompleted(projectId, on)
    else if (scope.kind === 'today') await setListDisplay({ kind: 'today' }, { showCompleted: on })
    else if (scope.kind === 'inbox') await saveInboxCompleted(on)
  }

  if (kv.has('group')) {
    await setListDisplay(scope, { groupBy: kv.get('group') as ListGroupBy })
  }

  if (kv.has('sort')) {
    const s = kv.get('sort') as SortBy
    const patch = orderPatch(s)
    if (kv.has('dir')) patch.sortDir = kv.get('dir') === 'desc' ? 'desc' : 'asc'
    await setListDisplay(scope, patch)
  } else if (kv.has('dir')) {
    await setListDisplay(scope, { sortDir: kv.get('dir') === 'desc' ? 'desc' : 'asc' })
  }

  if (filterKey && (kv.has('date') || kv.has('prio'))) {
    const existing = await readDisplayFilter(filterKey)
    const cur = parseQuickQuery(existing)
    const nextDate = (kv.get('date') as DateFilterId | undefined) ?? cur.date
    const nextPrio = (kv.get('prio') as PriorityFilterId | undefined) ?? cur.priority
    await saveQueryFilter(filterKey, buildQuickQuery(nextDate, nextPrio))
  }

  const layout = kv.get('layout')
  if (canPage(scope.kind) && (layout === 'list' || layout === 'board')) {
    await savePagedList(scope.kind, layout === 'board')
  }
  if (projectId && kv.has('layout')) {
    const mode = kv.get('layout')
    if (mode === 'list' || mode === 'board' || mode === 'calendar') {
      await saveViewMode(projectId, mode)
    }
  }
  return true
}

function shortSortName(s: SortBy): string {
  if (s === 'position') return t('Manual order')
  return SORT_LABEL[s] ?? s
}

export function MobileDisplaySheetHost({ route }: { route: Route }) {
  const state = sheetStore.use()
  if (!state.open) return null
  const targetRoute = state.path ? parseRoute(state.path) : route
  const scope = scopeFromRoute(targetRoute) ?? scopeFromRoute(route) ?? { kind: 'inbox' }
  return <MobileDisplaySheet key={routePath(targetRoute)} scope={scope} route={targetRoute} onClose={closeMobileDisplaySheet} />
}

type SubPicker = null | 'grouping' | 'sorting' | 'date' | 'priority'

function MobileDisplaySheet({ scope, route, onClose }: { scope: DisplayScope; route: Route; onClose: () => void }) {
  const panelRef = useRef<HTMLDivElement>(null)
  const overlayRoot = useOverlayRoot()
  const [entered, setEntered] = useState(false)
  const [closing, setClosing] = useState(false)
  const drag = useRef<{ y: number; time: number } | null>(null)
  const exit = useRef<number | undefined>(undefined)
  const requestClose = () => {
    if (closing) return
    setClosing(true)
    setEntered(false)
    exit.current = window.setTimeout(onClose, prefersReducedMotion() ? 0 : 230)
  }
  useEffect(() => {
    const id = requestAnimationFrame(() => setEntered(true))
    return () => { cancelAnimationFrame(id); clearTimeout(exit.current) }
  }, [])
  useOverlay({ panel: panelRef, onClose: requestClose, modal: true, blocking: true })

  const [picker, setPicker] = useState<SubPicker>(null)

  const projectId = scope.kind === 'project' ? scope.id : null
  const userPrefs = useUserPrefsRow()
  const projectPrefs = useProjectPrefsRow(projectId)
  const labels = useAllLabels()
  const labelRow = scope.kind === 'label' ? labels.find((l) => l.id === scope.id) : undefined
  const accountRow = useAccountRowLayout()
  const inboxSections = useProjectSectionRows(scope.kind === 'inbox' ? INBOX_HOME : null)
  const hasInboxSections = useMemo(() => inboxSections.some((s) => !s.deleted_at), [inboxSections])

  const sourceRow = scope.kind === 'project' ? projectPrefs : scope.kind === 'label' ? labelRow : userPrefs
  const display = useMemo(() => listDisplayOf(scope.kind, sourceRow, accountRow), [scope.kind, sourceRow, accountRow])

  const projectViewMode = useProjectViewMode(projectId)
  const projectShowCompleted = useShowCompletedPref(projectId)
  const inboxShowCompleted = useMeta<boolean>(INBOX_SHOW_COMPLETED_META, false) === true

  const filterKey = filterKeyFromScope(scope)
  const storedQuery = useMeta<string>(filterKey ?? '__unused_filter__', '')
  const { date: dateFilter, priority: priorityFilter } = useMemo(() => parseQuickQuery(storedQuery || ''), [storedQuery])

  const paged = usePagedList(scope.kind)
  const [pending, chooseLayout] = useState<'list' | 'board' | 'calendar' | null>(null)
  const savedLayout: 'list' | 'board' | 'calendar' = projectId
    ? projectViewMode === 'board'
      ? 'board'
      : projectViewMode === 'calendar'
        ? 'calendar'
        : 'list'
    : paged ? 'board' : 'list'
  const currentLayout = pending ?? savedLayout

  const completedChecked = projectId
    ? projectShowCompleted
    : scope.kind === 'today'
      ? !!display.showCompleted
      : scope.kind === 'inbox'
        ? inboxShowCompleted
        : false

  const completedSupported = !!projectId || scope.kind === 'today' || scope.kind === 'inbox'

  const groupChoices = DISPLAY_KINDS[scope.kind].groups
  const sortChoices = listSortOptions(scope.kind)

  const groupingText = useMemo(() => {
    if (groupChoices.length === 0) return t('Day')
    if (scope.kind === 'inbox' && display.groupBy === 'section' && !hasInboxSections) return t('None')
    return GROUP_LABEL[display.groupBy] ?? display.groupBy
  }, [groupChoices.length, scope.kind, display.groupBy, hasInboxSections])

  const sortingText = shortSortName(display.sortBy)
  const dateText = DATE_FILTERS.find((d) => d.id === dateFilter)?.label() ?? t('All')
  const priorityText = PRIORITY_FILTERS.find((p) => p.id === priorityFilter)?.label() ?? t('All')

  const confirm = () => {
    if (pending && pending !== savedLayout) {
      if (projectId) act(saveViewMode(projectId, pending))
      else if (pending === 'calendar') {
        navigate({ view: scope.kind === 'today' ? 'day' : scope.kind === 'upcoming' ? 'week' : 'month' })
      } else if (canPage(scope.kind)) act(savePagedList(scope.kind, pending === 'board'))
    }
    requestClose()
  }

  const toggleCompleted = (next: boolean) => {
    if (projectId) {
      act(saveShowCompleted(projectId, next))
    } else if (scope.kind === 'today') {
      act(setListDisplay({ kind: 'today' }, { showCompleted: next }))
    } else if (scope.kind === 'inbox') {
      void saveInboxCompleted(next)
    }
  }

  const setDate = (next: DateFilterId) => {
    if (!filterKey) return
    void saveQueryFilter(filterKey, buildQuickQuery(next, priorityFilter))
    setPicker(null)
  }

  const setPriority = (next: PriorityFilterId) => {
    if (!filterKey) return
    void saveQueryFilter(filterKey, buildQuickQuery(dateFilter, next))
    setPicker(null)
  }

  const resetAll = () => {
    chooseLayout('list')
    if (canPage(scope.kind)) act(savePagedList(scope.kind, false))
    if (scope.kind === 'today' || scope.kind === 'upcoming' || scope.kind === 'inbox') {
      act(resetListDisplay({ kind: scope.kind }))
    } else {
      const def = DISPLAY_KINDS[scope.kind]
      act(setListDisplay(scope, { groupBy: def.groupBy, sortBy: def.sortBy, sortDir: 'asc' }))
    }
    if (projectId) {
      act(saveViewMode(projectId, 'list'))
      act(saveShowCompleted(projectId, false))
    }
    if (scope.kind === 'inbox') {
      void saveInboxCompleted(false)
    }
    if (filterKey) {
      void saveQueryFilter(filterKey, '')
    }
    setPicker(null)
  }

  const helpScreen = route.view === 'project' ? 'sections-and-boards' : 'views'

  return createPortal(
    <div
      {...isolate}
      data-overlay-root
      data-mobile-display-sheet
      data-route={routePath(route)}
      className={`fixed inset-0 z-dialog flex flex-col justify-end transition-colors duration-220 ease-out motion-reduce:transition-none ${entered && !closing ? 'bg-black/45' : 'bg-black/0'}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('Display')}
        tabIndex={-1}
        className={`flex h-[calc(100dvh-2.25rem)] max-h-[95dvh] w-full flex-col overflow-hidden rounded-t-[24px] bg-[#F9F7F4] text-[#202020] shadow-2xl outline-none transition-transform duration-230 ease-[cubic-bezier(0.18,0.9,0.22,1)] motion-reduce:transition-none dark:bg-[#202020] dark:text-[#F5F5F5] ${entered && !closing ? 'translate-y-0' : 'translate-y-full'}`}
      >
        {/* Drag handle */}
        <div data-display-grip className="flex touch-none justify-center py-2.5"
          onPointerDown={e => {
            if (!e.isPrimary || e.button !== 0 || closing) return
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { y: e.clientY, time: e.timeStamp }
          }}
          onPointerMove={e => {
            const panel = panelRef.current
            if (!panel || !drag.current || !e.isPrimary) return
            panel.style.transition = 'none'
            panel.style.transform = `translateY(${Math.max(0, e.clientY - drag.current.y)}px)`
          }}
          onLostPointerCapture={() => {
            drag.current = null
            panelRef.current?.style.removeProperty('transition')
            panelRef.current?.style.removeProperty('transform')
          }}
          onPointerUp={e => {
            if (!drag.current || !e.isPrimary) return
            const distance = e.clientY - drag.current.y
            const speed = distance / Math.max(1, e.timeStamp - drag.current.time)
            if (distance > 112 || (distance > 36 && speed > 0.65)) requestClose()
          }}>
          <div className="h-1 w-9 rounded-full bg-[#D8D5D0] dark:bg-[#484848]" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-1 pb-3">
          {picker ? (
            <button
              type="button"
              onClick={() => setPicker(null)}
              className="flex items-center gap-2 text-[18px] font-bold text-[#202020] dark:text-[#F5F5F5]"
            >
              <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
              <span>
                {picker === 'grouping'
                  ? t('Group by')
                  : picker === 'sorting'
                    ? t('Order by')
                    : picker === 'date'
                      ? t('Date')
                      : t('Priority')}
              </span>
            </button>
          ) : (
            <h2 className="text-[20px] font-bold tracking-[-0.01em] text-[#202020] dark:text-[#F5F5F5]">{t('Display')}</h2>
          )}
          <button
            type="button"
            aria-label={t('Help')}
            style={{ minHeight: 38, minWidth: 38 }}
            onClick={() => {
              onClose()
              openHelp(helpScreen)
            }}
            className="flex size-9.5 items-center justify-center rounded-full text-[#666666] transition-colors hover:bg-black/5 dark:text-[#B8B8B8] dark:hover:bg-white/10"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9.8" />
              <path d="M9.3 9.1a2.8 2.8 0 0 1 5.3 0.95c0 1.85-2.6 2.25-2.6 3.7" />
              <circle cx="12" cy="17.2" r="0.7" fill="currentColor" />
            </svg>
          </button>
        </div>

        {/* Sub-picker list or Main Todoist Display sheet body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-5">
          {picker === 'grouping' && (
            <div className="flex flex-col gap-[2px] overflow-hidden rounded-[14px]">
              {groupChoices.map((g) => {
                const selected = display.groupBy === g
                const label = scope.kind === 'inbox' && g === 'section' && !hasInboxSections ? `${GROUP_LABEL[g]} (${t('None')})` : GROUP_LABEL[g]
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      act(setListDisplay(scope, { groupBy: g as ListGroupBy }))
                      setPicker(null)
                    }}
                    className="flex min-h-[50px] w-full items-center justify-between bg-white px-4 text-start text-[15.5px] dark:bg-[#282828]"
                  >
                    <span className={selected ? 'font-semibold text-[#D1453B] dark:text-[#FF7A70]' : 'text-[#202020] dark:text-[#F5F5F5]'}>{label}</span>
                    {selected && <CheckMark />}
                  </button>
                )
              })}
            </div>
          )}

          {picker === 'sorting' && (
            <div className="space-y-4">
              <div className="flex flex-col gap-[2px] overflow-hidden rounded-[14px]">
                {sortChoices.map((s) => {
                  const selected = display.sortBy === s
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        act(setListDisplay(scope, orderPatch(s)))
                        setPicker(null)
                      }}
                      className="flex min-h-[50px] w-full items-center justify-between bg-white px-4 text-start text-[15.5px] dark:bg-[#282828]"
                    >
                      <span className={selected ? 'font-semibold text-[#D1453B] dark:text-[#FF7A70]' : 'text-[#202020] dark:text-[#F5F5F5]'}>{shortSortName(s)}</span>
                      {selected && <CheckMark />}
                    </button>
                  )
                })}
              </div>
              {display.sortBy !== 'position' && (
                <div className="flex flex-col gap-[2px] overflow-hidden rounded-[14px]">
                  {(['asc', 'desc'] as const).map((dir) => {
                    const selected = display.sortDir === dir
                    const label =
                      display.sortBy === 'priority'
                        ? dir === 'desc'
                          ? 'Priority 1 → 4'
                          : 'Priority 4 → 1'
                        : dir === 'asc'
                          ? t('Ascending')
                          : t('Descending')
                    return (
                      <button
                        key={dir}
                        type="button"
                        onClick={() => {
                          act(setListDisplay(scope, { sortDir: dir }))
                          setPicker(null)
                        }}
                        className="flex min-h-[48px] w-full items-center justify-between bg-white px-4 text-start text-[15px] dark:bg-[#282828]"
                      >
                        <span className={selected ? 'font-semibold text-[#D1453B] dark:text-[#FF7A70]' : 'text-[#202020] dark:text-[#F5F5F5]'}>{label}</span>
                        {selected && <CheckMark />}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {picker === 'date' && (
            <div className="flex flex-col gap-[2px] overflow-hidden rounded-[14px]">
              {DATE_FILTERS.map((d) => {
                const selected = dateFilter === d.id
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDate(d.id)}
                    className="flex min-h-[50px] w-full items-center justify-between bg-white px-4 text-start text-[15.5px] dark:bg-[#282828]"
                  >
                    <span className={selected ? 'font-semibold text-[#D1453B] dark:text-[#FF7A70]' : 'text-[#202020] dark:text-[#F5F5F5]'}>{d.label()}</span>
                    {selected && <CheckMark />}
                  </button>
                )
              })}
            </div>
          )}

          {picker === 'priority' && (
            <div className="flex flex-col gap-[2px] overflow-hidden rounded-[14px]">
              {PRIORITY_FILTERS.map((p) => {
                const selected = priorityFilter === p.id
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPriority(p.id)}
                    className="flex min-h-[50px] w-full items-center justify-between bg-white px-4 text-start text-[15.5px] dark:bg-[#282828]"
                  >
                    <span className={selected ? 'font-semibold text-[#D1453B] dark:text-[#FF7A70]' : 'text-[#202020] dark:text-[#F5F5F5]'}>{p.label()}</span>
                    {selected && <CheckMark />}
                  </button>
                )
              })}
            </div>
          )}

          {!picker && (
            <div className="space-y-3.5">
              {/* Layout card */}
              <section>
                <h3 className="mb-2 px-1 text-[14.5px] font-bold text-[#202020] dark:text-[#F5F5F5]">{t('Layout')}</h3>
                <div className="grid grid-cols-3 gap-2 rounded-[14px] bg-white px-4 py-3.5 dark:bg-[#282828]">
                  <LayoutCard
                    kind="list"
                    label={t('List')}
                    active={currentLayout === 'list'}
                    enabled
                    onClick={() => chooseLayout('list')}
                  />
                  <LayoutCard
                    kind="board"
                    label={t('Board')}
                    active={currentLayout === 'board'}
                    enabled={!!projectId || scope.kind === 'inbox' || scope.kind === 'today'}
                    onClick={() => chooseLayout('board')}
                  />
                  <LayoutCard
                    kind="calendar"
                    label={t('Calendar')}
                    active={currentLayout === 'calendar'}
                    enabled={!!projectId || scope.kind === 'today' || scope.kind === 'upcoming' || scope.kind === 'inbox'}
                    onClick={() => chooseLayout('calendar')}
                  />
                </div>
              </section>

              {/* Completed tasks toggle card */}
              {completedSupported && (
                <div className="flex min-h-[54px] items-center justify-between rounded-[14px] bg-white px-4 py-2 dark:bg-[#282828]">
                  <div className="flex items-center gap-3.5">
                    <span className="text-[#666666] dark:text-[#B8B8B8]" aria-hidden="true">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="9.8" />
                        <path d="m8.2 12.2 2.5 2.5 5.1-5.2" />
                      </svg>
                    </span>
                    <span className="text-[15.5px] font-medium text-[#202020] dark:text-[#F5F5F5]">{t('Completed tasks')}</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={completedChecked}
                    aria-label={t('Completed tasks')}
                    data-display-completed-switch
                    style={{ minHeight: 32, height: 32, minWidth: 52, width: 52 }}
                    onClick={() => toggleCompleted(!completedChecked)}
                    className={`relative inline-flex shrink-0 items-center rounded-full border-2 p-0 transition-colors ${
                      completedChecked
                        ? 'border-[#D1453B] bg-[#D1453B]'
                        : 'border-[#73726E] bg-transparent dark:border-[#8E8E8E]'
                    }`}
                  >
                    <span
                      className={`inline-block rounded-full transition-transform ${
                        completedChecked
                          ? 'size-[22px] translate-x-[23px] bg-white'
                          : 'size-[15px] translate-x-[5px] bg-[#605F5B] dark:bg-[#9E9E9E]'
                      }`}
                    />
                  </button>
                </div>
              )}

              {/* Sort section */}
              <section>
                <h3 className="mb-2 px-1 text-[14.5px] font-bold text-[#202020] dark:text-[#F5F5F5]">{t('Sort')}</h3>
                <div className="flex flex-col gap-[2px] overflow-hidden rounded-[14px]">
                  {groupChoices.length > 0 && (
                    <button
                      type="button"
                      data-display-row="grouping"
                      onClick={() => setPicker('grouping')}
                      className="flex min-h-[58px] w-full items-center gap-3.5 bg-white px-4 py-2 text-start transition-colors active:bg-black/5 dark:bg-[#282828] dark:active:bg-white/5"
                    >
                      <span className="text-[#666666] dark:text-[#B8B8B8]" aria-hidden="true">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="2.8" y="6.8" width="13.2" height="13.2" rx="3" />
                          <path d="M7.5 6.8V4.8A1.8 1.8 0 0 1 9.3 3h9.9A1.8 1.8 0 0 1 21 4.8v9.9a1.8 1.8 0 0 1-1.8 1.8h-2" />
                        </svg>
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-[15.5px] font-medium text-[#202020] dark:text-[#F5F5F5]">{t('Group by')}</span>
                        <span className="text-[13.5px] text-[#73726E] dark:text-[#A3A3A3]">{groupingText}</span>
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    data-display-row="sorting"
                    onClick={() => setPicker('sorting')}
                    className="flex min-h-[58px] w-full items-center gap-3.5 bg-white px-4 py-2 text-start transition-colors active:bg-black/5 dark:bg-[#282828] dark:active:bg-white/5"
                  >
                    <span className="text-[#666666] dark:text-[#B8B8B8]" aria-hidden="true">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M7.2 4.5v15M3.2 15.5l4 4 4-4" />
                        <path d="M16.8 19.5v-15m-4 4 4-4 4 4" />
                      </svg>
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-[15.5px] font-medium text-[#202020] dark:text-[#F5F5F5]">{t('Order by')}</span>
                      <span className="text-[13.5px] text-[#73726E] dark:text-[#A3A3A3]">{sortingText}</span>
                    </span>
                  </button>
                </div>
              </section>

              {/* Filter section */}
              {filterKey && (
                <section>
                  <h3 className="mb-2 px-1 text-[14.5px] font-bold text-[#202020] dark:text-[#F5F5F5]">{t('Filter')}</h3>
                  <div className="flex flex-col gap-[2px] overflow-hidden rounded-[14px]">
                    <button
                      type="button"
                      data-display-row="date"
                      onClick={() => setPicker('date')}
                      className="flex min-h-[58px] w-full items-center gap-3.5 bg-white px-4 py-2 text-start transition-colors active:bg-black/5 dark:bg-[#282828] dark:active:bg-white/5"
                    >
                      <span className="text-[#666666] dark:text-[#B8B8B8]" aria-hidden="true">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="3" y="3.5" width="18" height="17.5" rx="4" />
                          <circle cx="8" cy="15.5" r="1.35" fill="currentColor" stroke="none" />
                        </svg>
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-[15.5px] font-medium text-[#202020] dark:text-[#F5F5F5]">{t('Date')}</span>
                        <span className="text-[13.5px] text-[#73726E] dark:text-[#A3A3A3]">{dateText}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      data-display-row="priority"
                      onClick={() => setPicker('priority')}
                      className="flex min-h-[58px] w-full items-center gap-3.5 bg-white px-4 py-2 text-start transition-colors active:bg-black/5 dark:bg-[#282828] dark:active:bg-white/5"
                    >
                      <span className="text-[#666666] dark:text-[#B8B8B8]" aria-hidden="true">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M4.8 3.5v17" />
                          <path d="M4.8 4.5h13.7l-2.7 4.6 2.7 4.7H4.8" />
                        </svg>
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-[15.5px] font-medium text-[#202020] dark:text-[#F5F5F5]">{t('Priority')}</span>
                        <span className="text-[13.5px] text-[#73726E] dark:text-[#A3A3A3]">{priorityText}</span>
                      </span>
                    </button>
                  </div>
                </section>
              )}
            </div>
          )}
        </div>

        {/* Sticky Reset all + Done footer */}
        <div className="flex items-center justify-between border-t border-[#ECEAE6] bg-[#F9F7F4] px-4 pt-2.5 pb-[max(0.75rem,var(--safe-bottom))] dark:border-[#2F2F2F] dark:bg-[#202020]">
          <button
            type="button"
            data-display-reset-all
            style={{ minHeight: 40 }}
            onClick={resetAll}
            className="rounded-[10px] bg-[#EFECE8] px-4 py-2 text-[14.5px] font-semibold text-[#D1453B] transition-opacity active:opacity-80 dark:bg-[#2F2F2F] dark:text-[#FF7A70]"
          >
            {t('Reset')}
          </button>
          <button
            type="button"
            data-display-done
            style={{ minHeight: 40 }}
            onClick={confirm}
            className="rounded-[10px] bg-[#D1453B] px-5 py-2 text-[14.5px] font-semibold text-white transition-opacity active:opacity-85"
          >
            {currentLayout === savedLayout ? t('Done') : t('Save')}
          </button>
        </div>
      </div>
    </div>,
    overlayRoot ?? document.body,
  )
}

function LayoutCard({
  kind,
  label,
  active,
  enabled,
  onClick,
}: {
  kind: 'list' | 'board' | 'calendar'
  label: string
  active: boolean
  enabled: boolean
  onClick: () => void
}) {
  const stroke = active ? '#D1453B' : '#B5B3AE'
  return (
    <button
      type="button"
      disabled={!enabled}
      data-display-layout={kind}
      onClick={onClick}
      className={`flex flex-col items-center gap-2 ${enabled ? '' : 'opacity-45'}`}
    >
      <svg width="54" height="82" viewBox="0 0 54 82" fill="none">
        <rect
          x="3"
          y="3"
          width="48"
          height="76"
          rx="8"
          fill={active ? 'rgba(209, 69, 59, 0.08)' : 'transparent'}
          stroke={stroke}
          strokeWidth="1.9"
        />
        {kind === 'list' && (
          <>
            <rect x="9" y="10" width="14" height="3.2" rx="1.6" fill={stroke} />
            {[20, 27, 34, 41].map((y) => (
              <g key={y}>
                <circle cx="11" cy={y} r="1.6" fill={stroke} />
                <rect x="16" y={y - 1.4} width="26" height="2.8" rx="1.4" fill={stroke} />
              </g>
            ))}
          </>
        )}
        {kind === 'board' && (
          <>
            <rect x="9" y="10" width="14" height="3.2" rx="1.6" fill={stroke} />
            <rect x="9" y="18" width="24" height="8" rx="2.5" fill={stroke} fillOpacity="0.65" />
            <rect x="9" y="29" width="24" height="11" rx="2.5" fill={stroke} fillOpacity="0.65" />
            <rect x="9" y="43" width="24" height="8" rx="2.5" fill={stroke} fillOpacity="0.65" />
            <rect x="36" y="18" width="11" height="11" rx="2.5" fill={stroke} fillOpacity="0.45" />
            <rect x="36" y="32" width="11" height="8" rx="2.5" fill={stroke} fillOpacity="0.45" />
            <circle cx="23" cy="70" r="1.3" fill={stroke} />
            <circle cx="27" cy="70" r="1.3" fill={stroke} />
            <circle cx="31" cy="70" r="1.3" fill={stroke} />
          </>
        )}
        {kind === 'calendar' && (
          <>
            <rect x="9" y="10" width="14" height="3.2" rx="1.6" fill={stroke} />
            {[11, 18, 25, 32, 39].map((x) => (
              <circle key={x} cx={x} cy="20" r="1.7" fill={stroke} />
            ))}
            {[28, 35, 42, 49].map((y) => (
              <rect key={y} x="9" y={y} width="32" height="2.8" rx="1.4" fill={stroke} fillOpacity="0.7" />
            ))}
          </>
        )}
      </svg>
      <span className={`text-[13px] font-medium ${active ? 'text-[#D1453B] dark:text-[#FF7A70]' : 'text-[#666666] dark:text-[#A8A8A8]'}`}>
        {label}
      </span>
      <span
        className={`flex size-[22px] items-center justify-center rounded-full border-2 ${
          active ? 'border-[#D1453B]' : 'border-[#73726E] dark:border-[#8E8E8E]'
        }`}
      >
        {active && <span className="size-[11px] rounded-full bg-[#D1453B]" />}
      </span>
    </button>
  )
}

function CheckMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#D1453B" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  )
}
