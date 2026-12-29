// Todoist-style phone Display sheet: Layout (List / Board / Calendar), Completed tasks,
// Sort (Grouping / Sorting), Filter (Date / Priority), and the Reset all / Done footer.
// Opened by the phone headers and the native lists through mobileDisplay.ts; its host
// (MobileDisplaySheetHost) is mounted in the Shell and loads this file on first use.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { INBOX_SHOW_COMPLETED_META, saveInboxShowCompleted, saveQueryFilter } from '../../lib/deviceFilters'
import { canPage, savePagedList } from '../../lib/phoneLayout'
import { openHelp } from '../../lib/helpRequest'
import { t } from '../../lib/i18n'
import { DISPLAY_KINDS, listDisplayOf, listSortOptions, setListDisplay, type DisplayScope, type ListDisplay, type ListGroupBy } from '../../lib/listDisplay'
import { useAllLabels, useProjectPrefsRow, useProjectSectionRows, useProjectViewMode, useShowCompletedPref } from '../../lib/liveData'
import { useMeta, useUserPrefsRow } from '../../lib/localData'
import { useAccountRowLayout } from '../../lib/rowLayout'
import { INBOX_HOME, saveShowCompleted, saveViewMode } from '../../lib/sections'
import type { SortBy } from '../../lib/types'
import { Icon, isolate, useOverlay, useOverlayRoot, usePagedList } from '../../ui'
import { act } from '../actionError'
import { navigate, routePath, type Route } from '../router'
import { GROUP_LABEL, hasDisplayPanel, openDisplayPanel, orderPatch, SORT_LABEL } from './DisplayPanel'
import { buildQuickQuery, DATE_FILTERS, filterKeyFromScope, parseQuickQuery, PRIORITY_FILTERS, resetDisplay, type DateFilterId, type PriorityFilterId } from './mobileDisplay'

type Layout = 'list' | 'board' | 'calendar'
type SubPicker = 'grouping' | 'sorting' | 'date' | 'priority'

const EXIT_MS = 210
const PICKER_TITLE: Record<SubPicker, () => string> = { grouping: () => t('Grouping'), sorting: () => t('Sorting'), date: () => t('Date'), priority: () => t('Priority') }
const sortName = (s: SortBy): string => (s === 'position' ? t('Manual') : SORT_LABEL[s] ?? s)

/** What the sheet shows for a list: its display, layout, completed tasks and quick filter. */
function useDisplayModel(scope: DisplayScope) {
  const projectId = scope.kind === 'project' ? scope.id : null
  const userPrefs = useUserPrefsRow()
  const projectPrefs = useProjectPrefsRow(projectId)
  const labels = useAllLabels()
  const labelRow = scope.kind === 'label' ? labels.find((l) => l.id === scope.id) : undefined
  const accountRow = useAccountRowLayout()
  const inboxSections = useProjectSectionRows(scope.kind === 'inbox' ? INBOX_HOME : null)
  const hasInboxSections = inboxSections.some((s) => !s.deleted_at)
  const sourceRow = scope.kind === 'project' ? projectPrefs : scope.kind === 'label' ? labelRow : userPrefs
  const display = useMemo(() => listDisplayOf(scope.kind, sourceRow, accountRow), [scope.kind, sourceRow, accountRow])
  const viewMode = useProjectViewMode(projectId)
  const projectCompleted = useShowCompletedPref(projectId)
  const inboxCompleted = useMeta<boolean>(INBOX_SHOW_COMPLETED_META, false) === true
  const filterKey = filterKeyFromScope(scope)
  const query = useMeta<string>(filterKey ?? '__unused_filter__', '')
  const paged = usePagedList(scope.kind)
  const layout: Layout = projectId && (viewMode === 'board' || viewMode === 'calendar') ? viewMode : paged ? 'board' : 'list'
  const completed = projectId ? projectCompleted : scope.kind === 'today' ? !!display.showCompleted : scope.kind === 'inbox' ? inboxCompleted : null
  /** The Inbox groups by its sections, which reads as no grouping while it has none. */
  const plainSection = scope.kind === 'inbox' && !hasInboxSections
  return { projectId, display, layout, completed, plainSection, filterKey, filters: parseQuickQuery(query || '') }
}

export function MobileDisplaySheet({ scope, route, onClose }: { scope: DisplayScope; route: Route; onClose: () => void }) {
  const panelRef = useRef<HTMLDivElement>(null)
  const overlayRoot = useOverlayRoot()
  const [entered, setEntered] = useState(false)
  const [closing, setClosing] = useState(false)
  const [picker, setPicker] = useState<SubPicker | null>(null)
  const model = useDisplayModel(scope)
  const drag = useRef<{ y: number; time: number } | null>(null)
  const [pending, chooseLayout] = useState<Layout | null>(null)
  const requestClose = () => {
    if (closing) return
    setClosing(true)
    setEntered(false)
    window.setTimeout(onClose, EXIT_MS)
  }
  useEffect(() => {
    const id = requestAnimationFrame(() => setEntered(true))
    return () => cancelAnimationFrame(id)
  }, [])
  useOverlay({ panel: panelRef, onClose: requestClose, modal: true, blocking: true })

  const { projectId } = model
  const confirm = () => {
    if (pending && pending !== model.layout) {
      if (projectId) act(saveViewMode(projectId, pending))
      else if (pending === 'calendar') navigate({ view: scope.kind === 'today' ? 'day' : scope.kind === 'upcoming' ? 'week' : 'month' })
      else if (canPage(scope.kind)) act(savePagedList(scope.kind, pending === 'board'))
    }
    requestClose()
  }
  const setCompleted = (next: boolean) => {
    if (projectId) act(saveShowCompleted(projectId, next))
    else if (scope.kind === 'today') act(setListDisplay({ kind: 'today' }, { showCompleted: next }))
    else if (scope.kind === 'inbox') void saveInboxShowCompleted(next)
  }
  const shown = entered && !closing

  return createPortal(
    <div
      {...isolate}
      data-overlay-root
      data-mobile-display-sheet
      data-route={routePath(route)}
      className={`fixed inset-0 z-overlay flex flex-col justify-end transition-colors duration-220 ease-out motion-reduce:transition-none ${shown ? 'bg-scrim' : 'bg-transparent'}`}
      onClick={(e) => { if (e.target === e.currentTarget) requestClose() }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('Display')}
        tabIndex={-1}
        className={`flex h-[calc(100dvh-2.25rem)] max-h-[95dvh] w-full flex-col overflow-hidden rounded-t-[24px] bg-canvas text-strong shadow-3 outline-none transition-transform duration-280 ease-[cubic-bezier(0.18,0.9,0.22,1)] motion-reduce:transition-none ${shown ? 'translate-y-0' : 'translate-y-full'}`}
      >
        <div data-display-grip data-drag-id="phone-display-dismiss" className="flex touch-none justify-center py-2.5"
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
          <div className="h-1 w-9 rounded-full bg-(--ot-line-strong)" />
        </div>
        <SheetHeader picker={picker} onBack={() => setPicker(null)} onHelp={() => { onClose(); openHelp(route.view === 'project' ? 'sections-and-boards' : 'views') }} />
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-5">
          {picker
            ? <PickerBody picker={picker} scope={scope} model={model} onDone={() => setPicker(null)} />
            : <MainBody scope={scope} model={{ ...model, layout: pending ?? model.layout }} onPick={setPicker} onLayout={chooseLayout} onCompleted={setCompleted}
                onMore={hasDisplayPanel() ? () => { onClose(); openDisplayPanel() } : undefined} />}
        </div>
        <div className="flex items-center justify-between border-t border-soft bg-canvas px-4 pt-2.5 pb-[max(0.75rem,var(--safe-bottom))]">
          <button type="button" data-display-reset-all style={{ minHeight: 40 }} onClick={() => { chooseLayout(null); act(resetDisplay(scope)); setPicker(null) }}
            className="rounded-surface bg-hover px-4 py-2 text-h3 text-accent transition-colors active:bg-selected">{t('Reset all')}</button>
          <button type="button" data-display-done style={{ minHeight: 40 }} onClick={confirm}
            className="rounded-surface bg-accent px-5 py-2 text-h3 text-on-accent transition-colors active:bg-accent-hover">{t('Done')}</button>
        </div>
      </div>
    </div>,
    overlayRoot ?? document.body,
  )
}

type Model = ReturnType<typeof useDisplayModel>

function SheetHeader({ picker, onBack, onHelp }: { picker: SubPicker | null; onBack: () => void; onHelp: () => void }) {
  return (
    <div className="flex items-center justify-between px-5 pt-1 pb-3">
      {picker
        ? (
          <button type="button" onClick={onBack} data-display-back className="flex items-center gap-2 text-h2 text-strong">
            <Glyph size={23}><path d="M19 12H5M12 19l-7-7 7-7" /></Glyph>
            <span>{PICKER_TITLE[picker]()}</span>
          </button>
        )
        : <h2 className="text-h2 text-strong">{t('Display')}</h2>}
      <button type="button" aria-label={t('Help')} style={{ minHeight: 38, minWidth: 38 }} onClick={onHelp}
        className="flex size-9.5 items-center justify-center rounded-full text-muted transition-colors hover:bg-hover">
        <Glyph>
          <circle cx="12" cy="12" r="9.8" />
          <path d="M9.3 9.1a2.8 2.8 0 0 1 5.3 0.95c0 1.85-2.6 2.25-2.6 3.7" />
          <circle cx="12" cy="17.2" r="0.7" fill="currentColor" />
        </Glyph>
      </button>
    </div>
  )
}

/** The choices behind one row of the sheet. */
function PickerBody({ picker, scope, model, onDone }: { picker: SubPicker; scope: DisplayScope; model: Model; onDone: () => void }) {
  const { display, filterKey, filters } = model
  const write = (patch: Partial<ListDisplay>) => { act(setListDisplay(scope, patch)); onDone() }
  const filter = (date: DateFilterId, priority: PriorityFilterId) => {
    if (!filterKey) return
    void saveQueryFilter(filterKey, buildQuickQuery(date, priority))
    onDone()
  }
  if (picker === 'grouping') {
    const label = (g: ListGroupBy) => (g === 'section' && model.plainSection ? `${GROUP_LABEL[g]} (${t('None')})` : GROUP_LABEL[g])
    return <Choices options={DISPLAY_KINDS[scope.kind].groups} value={display.groupBy} label={label} onChoose={(groupBy) => write({ groupBy })} />
  }
  if (picker === 'date') return <Choices options={DATE_FILTERS.map((d) => d.id)} value={filters.date} label={(id) => DATE_FILTERS.find((d) => d.id === id)!.label()} onChoose={(d) => filter(d, filters.priority)} />
  if (picker === 'priority') return <Choices options={PRIORITY_FILTERS.map((p) => p.id)} value={filters.priority} label={(id) => PRIORITY_FILTERS.find((p) => p.id === id)!.label()} onChoose={(p) => filter(filters.date, p)} />
  const direction = (dir: 'asc' | 'desc') => {
    if (display.sortBy !== 'priority') return dir === 'asc' ? t('Ascending') : t('Descending')
    return dir === 'desc' ? t('Priority 1 to 4') : t('Priority 4 to 1')
  }
  return (
    <div className="space-y-4">
      <Choices options={listSortOptions(scope.kind)} value={display.sortBy} label={sortName} onChoose={(s) => write(orderPatch(s))} />
      {display.sortBy !== 'position' && <Choices options={['asc', 'desc'] as const} value={display.sortDir} label={direction} onChoose={(sortDir) => write({ sortDir })} />}
    </div>
  )
}

function MainBody({ scope, model, onPick, onLayout, onCompleted, onMore }: {
  scope: DisplayScope
  model: Model
  onPick: (p: SubPicker) => void
  onLayout: (l: Layout) => void
  onCompleted: (on: boolean) => void
  /** Opens the page's whole panel: rows, what they show, the rest of the options. */
  onMore?: () => void
}) {
  const { projectId, display, layout, completed, filters } = model
  const grouping = model.plainSection && display.groupBy === 'section' ? t('None') : GROUP_LABEL[display.groupBy] ?? display.groupBy
  return (
    <div className="space-y-3.5">
      <section>
        <SheetHeading>{t('Layout')}</SheetHeading>
        <div className="grid grid-cols-3 gap-2 rounded-[14px] bg-surface px-4 py-3.5">
          <LayoutCard kind="list" label={t('List')} active={layout === 'list'} enabled onClick={() => onLayout('list')} />
          <LayoutCard kind="board" label={t('Board')} active={layout === 'board'} enabled={!!projectId || scope.kind === 'inbox' || scope.kind === 'today'} onClick={() => onLayout('board')} />
          <LayoutCard kind="calendar" label={t('Calendar')} active={layout === 'calendar'} enabled={scope.kind !== 'label'} onClick={() => onLayout('calendar')} />
        </div>
      </section>
      {completed !== null && <CompletedRow on={completed} onChange={onCompleted} />}
      <section>
        <SheetHeading>{t('Sort')}</SheetHeading>
        <div className="flex flex-col gap-[2px] overflow-hidden rounded-[14px]">
          {DISPLAY_KINDS[scope.kind].groups.length > 0 && (
            <SheetRow id="grouping" label={t('Grouping')} value={grouping} onClick={() => onPick('grouping')}>
              <rect x="2.8" y="6.8" width="13.2" height="13.2" rx="3" /> <path d="M7.5 6.8V4.8A1.8 1.8 0 0 1 9.3 3h9.9A1.8 1.8 0 0 1 21 4.8v9.9a1.8 1.8 0 0 1-1.8 1.8h-2" />
            </SheetRow>
          )}
          <SheetRow id="sorting" label={t('Sorting')} value={sortName(display.sortBy)} onClick={() => onPick('sorting')}>
            <path d="M7.2 4.5v15M3.2 15.5l4 4 4-4" /> <path d="M16.8 19.5v-15m-4 4 4-4 4 4" />
          </SheetRow>
        </div>
      </section>
      {model.filterKey && (
        <section>
          <SheetHeading>{t('Filter')}</SheetHeading>
          <div className="flex flex-col gap-[2px] overflow-hidden rounded-[14px]">
            <SheetRow id="date" label={t('Date')} value={DATE_FILTERS.find((d) => d.id === filters.date)!.label()} onClick={() => onPick('date')}>
              <rect x="3" y="3.5" width="18" height="17.5" rx="4" /> <circle cx="8" cy="15.5" r="1.35" fill="currentColor" stroke="none" />
            </SheetRow>
            <SheetRow id="priority" label={t('Priority')} value={PRIORITY_FILTERS.find((p) => p.id === filters.priority)!.label()} onClick={() => onPick('priority')}>
              <path d="M4.8 3.5v17" /> <path d="M4.8 4.5h13.7l-2.7 4.6 2.7 4.7H4.8" />
            </SheetRow>
          </div>
        </section>
      )}
      {onMore && (
        <button type="button" onClick={onMore} data-display-more
          className="flex min-h-[54px] w-full items-center gap-3.5 rounded-[14px] bg-surface px-4 py-2 text-start text-prose font-medium text-strong transition-colors active:bg-hover">
          <span className="text-muted"><Icon name="sliders-horizontal" size={24} /></span>{t('More options')}
        </button>
      )}
    </div>
  )
}

function SheetHeading({ children }: { children: ReactNode }) {
  return <h3 className="mb-2 px-1 text-h3 text-strong">{children}</h3>
}

/** One 24 px line icon of the sheet. */
function Glyph({ size = 24, children }: { size?: number; children: ReactNode }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
}

/** A row that opens its choices: icon, name and the value it has now. */
function SheetRow({ id, label, value, onClick, children }: { id: SubPicker; label: string; value: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" data-display-row={id} onClick={onClick}
      className="flex min-h-[58px] w-full items-center gap-3.5 bg-surface px-4 py-2 text-start transition-colors active:bg-hover">
      <span className="text-muted"><Glyph>{children}</Glyph></span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-prose font-medium text-strong">{label}</span>
        <span className="text-body text-muted">{value}</span>
      </span>
    </button>
  )
}

function Choices<T extends string>({ options, value, label, onChoose }: { options: readonly T[]; value: T; label: (option: T) => string; onChoose: (option: T) => void }) {
  return (
    <div className="flex flex-col gap-[2px] overflow-hidden rounded-[14px]">
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={o === value} onClick={() => onChoose(o)}
          className="flex min-h-[50px] w-full items-center justify-between bg-surface px-4 text-start text-prose">
          <span className={o === value ? 'font-semibold text-accent' : 'text-strong'}>{label(o)}</span>
          {o === value && <span className="text-accent"><Glyph size={18}><path d="M20 6 9 17l-5-5" strokeWidth="2.4" /></Glyph></span>}
        </button>
      ))}
    </div>
  )
}

function CompletedRow({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className="flex min-h-[54px] items-center justify-between rounded-[14px] bg-surface px-4 py-2">
      <div className="flex items-center gap-3.5">
        <span className="text-muted"><Glyph><circle cx="12" cy="12" r="9.8" /> <path d="m8.2 12.2 2.5 2.5 5.1-5.2" /></Glyph></span>
        <span className="text-prose font-medium text-strong">{t('Completed tasks')}</span>
      </div>
      <button type="button" role="switch" aria-checked={on} aria-label={t('Completed tasks')} data-display-completed-switch
        style={{ minHeight: 32, height: 32, minWidth: 52, width: 52 }} onClick={() => onChange(!on)}
        className={`relative inline-flex shrink-0 items-center rounded-full border-2 p-0 transition-colors ${on ? 'border-accent bg-accent' : 'border-muted bg-transparent'}`}>
        <span className={`inline-block rounded-full transition-transform ${on ? 'size-[22px] translate-x-[23px] rtl:-translate-x-[23px] bg-on-accent' : 'size-[15px] translate-x-[5px] rtl:-translate-x-[5px] bg-muted'}`} />
      </button>
    </div>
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
  const stroke = active ? 'var(--ot-accent)' : 'var(--ot-faint)'
  return (
    <button
      type="button"
      disabled={!enabled}
      data-display-layout={kind}
      aria-pressed={active}
      onClick={onClick}
      className="flex flex-col items-center gap-2 disabled:opacity-50"
    >
      <svg width="54" height="82" viewBox="0 0 54 82" fill="none" aria-hidden="true">
        <rect
          x="3"
          y="3"
          width="48"
          height="76"
          rx="8"
          fill={active ? 'var(--ot-accent-soft)' : 'transparent'}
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
      <span className={`text-meta font-medium ${active ? 'text-accent' : 'text-muted'}`}>
        {label}
      </span>
      <span
        className={`flex size-[22px] items-center justify-center rounded-full border-2 ${
          active ? 'border-accent' : 'border-muted'
        }`}
      >
        {active && <span className="size-[11px] rounded-full bg-accent" />}
      </span>
    </button>
  )
}
