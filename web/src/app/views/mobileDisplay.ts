// The phone Display sheet's state and writes, without its drawing: which list it is for,
// the quick filters, and the string the native lists show and send back. The list views
// and the native channel read this; the sheet itself loads when it opens.
import {
  DISPLAY_KINDS,
  resetListDisplay,
  setListDisplay,
  type DisplayScope,
  type ListGroupBy,
} from '../../lib/listDisplay'
import {
  INBOX_FILTER_KEY,
  projectFilterKey,
  readQueryFilter,
  saveInboxShowCompleted,
  saveQueryFilter,
  TODAY_FILTER_KEY,
  UPCOMING_FILTER_KEY,
} from '../../lib/deviceFilters'
import { t } from '../../lib/i18n'
import { priorityName } from '../../lib/priority'
import { saveShowCompleted, saveViewMode } from '../../lib/sections'
import { createStore } from '../../lib/store'
import type { SortBy } from '../../lib/types'
import { parseRoute, type Route } from '../router'
import { canPage, savePagedList } from '../../lib/phoneLayout'
import { orderPatch } from './DisplayPanel'

/** The lists whose phone bar has the Display button; their pages draw no second one. */
export const PHONE_DISPLAY_VIEWS: ReadonlySet<Route['view']> = new Set(['inbox', 'today', 'upcoming', 'project', 'label'])

interface SheetState {
  open: boolean
  path?: string
}

export const sheetStore = createStore<SheetState>('mobileDisplaySheet', { open: false })

export function openMobileDisplaySheet(path?: string): void {
  sheetStore.set({ open: true, path })
}

export function closeMobileDisplaySheet(): void {
  sheetStore.set({ open: false })
}

export type DateFilterId = 'all' | 'today' | 'overdue' | 'next7' | 'nodate'
export type PriorityFilterId = 'all' | 'p1' | 'p2' | 'p3' | 'p4'

export const DATE_FILTERS: readonly { id: DateFilterId; label: () => string; term: string }[] = [
  { id: 'all', label: () => t('All'), term: '' },
  { id: 'today', label: () => t('Today'), term: 'today' },
  { id: 'overdue', label: () => t('Overdue'), term: 'overdue' },
  { id: 'next7', label: () => t('Next 7 days'), term: 'due <= 7 days' },
  { id: 'nodate', label: () => t('No date'), term: 'no date' },
]

export const PRIORITY_FILTERS: readonly { id: PriorityFilterId; label: () => string; term: string }[] = [
  { id: 'all', label: () => t('All'), term: '' },
  { id: 'p1', label: () => priorityName(1), term: 'p1' },
  { id: 'p2', label: () => priorityName(2), term: 'p2' },
  { id: 'p3', label: () => priorityName(3), term: 'p3' },
  { id: 'p4', label: () => priorityName(4), term: 'p4' },
]

export function parseQuickQuery(raw: string): { date: DateFilterId; priority: PriorityFilterId } {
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

export function buildQuickQuery(date: DateFilterId, priority: PriorityFilterId): string {
  const dTerm = DATE_FILTERS.find((d) => d.id === date)?.term ?? ''
  const pTerm = PRIORITY_FILTERS.find((p) => p.id === priority)?.term ?? ''
  return [dTerm, pTerm].filter(Boolean).join(' & ')
}

export function scopeFromRoute(r: Route): DisplayScope | null {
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

export function filterKeyFromScope(scope: DisplayScope): string | null {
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

/** Puts a list's display back: grouping, order, layout, completed tasks and the quick filter. */
export async function resetDisplay(scope: DisplayScope): Promise<void> {
  if (canPage(scope.kind)) await savePagedList(scope.kind, false)
  if (scope.kind === 'today' || scope.kind === 'upcoming' || scope.kind === 'inbox') {
    await resetListDisplay({ kind: scope.kind })
  } else {
    const def = DISPLAY_KINDS[scope.kind]
    await setListDisplay(scope, { groupBy: def.groupBy, sortBy: def.sortBy, sortDir: 'asc' })
  }
  if (scope.kind === 'project') {
    await saveViewMode(scope.id, 'list')
    await saveShowCompleted(scope.id, false)
  }
  if (scope.kind === 'inbox') await saveInboxShowCompleted(false)
  const filterKey = filterKeyFromScope(scope)
  if (filterKey) await saveQueryFilter(filterKey, '')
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
    await resetDisplay(scope)
    return true
  }

  if (kv.has('completed')) {
    const on = kv.get('completed') === '1'
    if (projectId) await saveShowCompleted(projectId, on)
    else if (scope.kind === 'today') await setListDisplay({ kind: 'today' }, { showCompleted: on })
    else if (scope.kind === 'inbox') await saveInboxShowCompleted(on)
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
    const existing = await readQueryFilter(filterKey)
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
