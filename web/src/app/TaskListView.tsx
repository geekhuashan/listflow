// The task list (Inbox, Today, Upcoming, Someday, Anytime, Completed, Assigned to me,
// projects and labels) as the desktop draws it. The list's wiring is the hook
// useListScreen (./task-list/useListScreen, OpenSpec changes web-component-structure
// and phone-lists D1), shared with the phone list; this file draws the header, the add
// row, the rows (TaskRow) and the bodies for the list, the board and the timeline.
import { Suspense, useRef, useState, type CSSProperties } from 'react'
import { dayGroup } from '../lib/dayGroup'
import { lazy, preloadable } from '../lib/lazy'
import { ProjectCalendarLayout } from './task-list/listExtras'
import { t } from '../lib/i18n'
import { completedOpenKey, flatRow, subProjectLead } from '../lib/listGroups'
import { canEditTasks, roleOf } from '../lib/sharing'
import { LOGBOOK_PAGE } from '../lib/logbook'
import { setCompletedDisplay } from '../lib/completedDisplay'
import type { AccountRole, Task } from '../lib/types'
import { DESKTOP_HEADER_QUERY, frameKind, hueFor, Icon, PAGE_FRAME, Skeleton, useFinePointer, useMediaQuery, useWide, WeekStrip } from '../ui'
import { UrgencyContext } from './useUrgency'
import { BulkActionsMenu, ListReorderContext, SelectionBar } from './bulk/BulkActions'
import { EarlierActions } from './task-list/EarlierActions'
import { setPanelTaskId as setOpenId } from './panel'
import { ProjectHeader } from './ProjectHeader'
import { ProjectNote } from './ProjectNote'
import { LinkedRefs } from './Markdown'
import { useListSwipe } from './task-list/RowSwipe'
import { QuickAdd } from './QuickAdd'
import { QUICK_ADD_DRAFT_KEYS } from './quickadd/draft'
import { AddSection } from './Sections'
import { INBOX_HOME } from '../lib/sections'
import { SubProjectsGroup } from './SubProjects'
import { CompleteParentPrompt, EmptyState, FilteredEmpty, HiddenNote, ListPageActions, MissingTarget, phoneGroups, placeholderFor, ReadOnlyQuickAdd, RowPickerDialogs } from './task-list/ListChrome'
import { GroupedList, LogbookMore, useRowRenderer } from './task-list/ListGroups'
import { STICKY_QUICK_ADD, useStickyQuickAdd } from './task-list/stickyQuickAdd'
import { useAddLines } from './task-list/belowLine'
import type { ListRoute } from './task-list/useListModel'
import { useListScreen } from './task-list/useListScreen'
import { ListHeader } from './task-list/ListHeader'
import { TodayAgenda } from './calendar/TodayAgenda'
import { UpcomingEventsNote } from './calendar/UpcomingAgenda'
import { RoutinesInboxSlot } from './routines/InboxSlot'
import { isReusable } from '../lib/reusable'



/**
 * The list's frame (page-rhythm D3): a project is a layout page (one 80 rem frame for
 * list, board and timeline; its list spans 72 rem); every other list is standalone.
 * Both start at the column's left edge, so opening the panel moves neither (list-stays-still).
 */
function useListFrame(layoutPage: boolean, full: boolean, fieldColumns: boolean) {
  const width = full ? 'full' as const : fieldColumns || layoutPage ? 'wide' as const : 'list' as const
  // A list of rows reads in a 64 rem column on a very wide surface (wide-screen-list D1); a board, a timeline and Columns keep the surface.
  return { width, kind: frameKind(width, layoutPage ? 'layout' : 'standalone'), read: !full && !fieldColumns }
}

/** Today's Earlier group header actions (page-rhythm D6). */
const earlierActions = (ids: readonly string[]) => <EarlierActions ids={ids} />


/** With the Completed group on (project-completed-section), sections offer no "n completed" of their own. */
const NO_DONE: Map<string, Task[]> = new Map()

// The Completed view's controls load with the view (completed-view-review: bundle budget).
// A project's timeline layout loads with it (fetched ahead by the shell once idle).
// Only an account with Habits on needs it, so it stays out of the first load (bundle-budget).
const TodayStrip = lazy(() => import('./habits/TodayStrip').then((m) => ({ default: m.TodayStrip })))
const TimelineView = preloadable(() => import('./TimelineView').then((m) => ({ default: m.TimelineView })))
// A project's board layout loads with it too (fetched ahead by the shell once idle).
const BoardView = preloadable(() => import('./BoardView').then((m) => ({ default: m.BoardView })))
export const preloadLayouts = () => Promise.all([TimelineView.preload(), BoardView.preload()])

export function TaskListView({ route, userId, userRole }: { route: ListRoute; userId?: string; userRole?: AccountRole }) {
  const s = useListScreen(route, userId, userRole)
  const {
    m, workspaceName, rows, taskGroups, groups, columns, board, timeline, projectId, today, taskMap, isReadOnly, viewMode,
    upcomingCal, selectedId, setSelectedId, revealed, setRevealed, collapsedGroups, summarised,
    selection, ticked, contextIds, inline, renderInline, ui, actions, actionsFrom, selectMode, setSelectMode, addingTo, expandedId, rowMenu,
    quickAddRef, listRoot, toggleViewMode, chooseViewMode, toggleSection, dayOrderIds, ownOrder, manual, drag, onAdd, onAddAndOpen, onAddMany,
    setPrompt, acceptPrompt, rowActions, edgeOf, boardGroups, queryFilter, cardNotes, own, hiddenDone, showCompleted,
    displayControl, completedNarrowed, currentProject, currentLabel, currentPlace, phone, room, phoneActions, meta, methodSubtitle, title, agenda, ready, briefing,
  } = s
  const quickAddRow = useRef<HTMLDivElement>(null)
  const [dayAddDate, setDayAddDate] = useState<string | null>(null)
  const fine = useFinePointer()
  const desktop = useMediaQuery(DESKTOP_HEADER_QUERY)
  const phoneBoard = !useWide() && board
  const todoistToday = route.view === 'today'
  const renderRow = useRowRenderer({
    view: route.view, labelId: route.view === 'label' ? route.id : undefined, withSubProjectsOf: m.withSubProjects ? projectId ?? undefined : undefined, userId, projectMap: m.projectMap, labelMap: m.labelMap, memberMap: m.memberMap, selectedId, progress: m.progress, blocked: m.blocked, flow: m.flow,
    habits: m.habits, isReadOnly, board, manual, ownOrder: !!ownOrder, dayOrderIds, treeView: m.treeView || m.nested, dropAt: drag.dropAt, draggingId: drag.draggingId, ticked: selection.ticked,
    showCheckbox: selectMode || (fine && selection.ticked.size > 0), selectMode, fieldColumns: m.fieldColumns, projectFieldDefs: m.projectFieldDefs, siblingPos: m.siblingPos,
    timeColumn: false, slotsOff: m.slotsOff,
    // Todoist's desktop Today and project rows keep the date and time under the title unless
    // their Display options say One line (useListModel); the phone keeps its compact one-line rows.
    rowLayout: m.display?.rowLayout,
    hidden: m.rowHidden, actions: rowActions, ...useAddLines(rows, ui), edgeOf, cardNotes,
    inlineId: inline?.id ?? null, renderInline, expandedId, swipe: useListSwipe(listRoot, !fine && selection.ticked.size === 0 && !selectMode && !board, rows.length),
    swipeEditTitle: !timeline,
    editInPlace: !board && !timeline,
  })
  const pageActions = (
    <ListPageActions route={route} userRole={userRole} rowCount={own.length} extra={displayControl}
      selectMode={selectMode} onSelectMode={() => setSelectMode((v) => !v)} filterKey={m.filterKey} duration={m.duration} onDuration={m.chooseDuration} queryFilter={queryFilter} />
  )
  const frame = useListFrame(route.view === 'project', board || timeline, m.fieldColumns)
  const headerProject = route.view === 'project' ? currentProject : undefined
  const projectCalendar = headerProject && viewMode === 'calendar'
  // Sidebar navigation can replace the header while keeping the quick add row mounted (#2212).
  const quickAddTop = useStickyQuickAdd(quickAddRow, ready && route.view !== 'completed' && !projectCalendar && !todoistToday,
    headerProject ? `project:${headerProject.id}` : route.view)
  if (route.view === 'project' && m.projects.length > 0 && !currentProject) return <MissingTarget kind="project" />
  if (route.view === 'label' && m.labels.length > 0 && (!currentLabel || currentLabel.deleted_at)) return <MissingTarget kind="label" />
  if (route.view === 'place' && currentPlace !== undefined && (!currentPlace || currentPlace.deleted_at)) return <MissingTarget kind="place" />
  if (!ready) return <div className="min-w-0 px-page-gutter pt-page-top" data-list-loading />
  if (headerProject && projectCalendar) return <ProjectCalendarLayout project={headerProject} userId={userId} onCycle={toggleViewMode} onChoose={chooseViewMode} />

  return (
    <ListReorderContext.Provider value={s.listReorder}><UrgencyContext.Provider value={m.urgency}><div ref={room} className="min-w-0 px-page-gutter pb-6" data-list-room data-list-route={route.view}>
        <div className={PAGE_FRAME} data-page-body={frame.width} data-page-frame={frame.kind} data-page-gutter="outside" data-list-page
          data-page-read={frame.read ? '' : undefined}
          data-page-project={route.view === 'project' ? '' : undefined}>
          {headerProject ? (
            <ProjectHeader project={headerProject} userId={userId} actions={pageActions} extraGroups={boardGroups} print={!board && !timeline}
              phone={phone ? { board: phoneBoard, slots: phoneActions.slots, groups: phoneGroups(phoneActions.projectItems) } : undefined}
              menuGroups={phoneGroups(phoneActions.projectItems.filter((i) => !i.id.startsWith('layout-') && (i.id !== 'select' || !fine)))} />
          ) : (
            <ListHeader route={route} title={title} label={currentLabel}
              meta={todoistToday ? (
                <span className="flex items-center gap-1.5" data-todoist-task-count>
                  <Icon name="circle-check-big" size="xs" />
                  <span>{t('{n, plural, one {# task} other {# tasks}}', { n: own.length })}</span>
                </span>
              ) : meta}
              phoneMeta={undefined}
              subtitle={methodSubtitle}
              briefing={route.view === 'today' || route.view === 'upcoming' ? null : briefing}
              actions={pageActions} phone={phone ? phoneActions : null} phoneMenuItems={phoneActions.items} agenda={agenda.toggle} upcomingEvents={upcomingCal.toggle}
              secondary={route.view === 'upcoming' && desktop ? <div className="w-full"><WeekStrip today={today} desktop counts={new Map(groups.flatMap((g) => g.dropDay ? [[g.dropDay, g.count ?? g.rows.length] as const] : []))}
                onDay={(date) => {
                  const group = dayGroup(listRoot.current, date)
                  const strip = group?.ownerDocument.querySelector<HTMLElement>('[data-week-sticky]')
                  if (!group) return
                  group.style.scrollMarginTop = `${(strip?.offsetHeight ?? 0) + 24}px`
                  group.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }} /></div> : undefined} />
          )}

          {route.view !== 'completed' && !todoistToday && (route.view !== 'upcoming' || desktop) && (!headerProject || (desktop && !board && !timeline)) && (
            // Sticks under the page header from 768 px, so adding never needs a scroll back up (add-position D4).
            <div ref={quickAddRow} style={{ top: quickAddTop.top, '--below-head-gap': `${quickAddTop.gap}px` } as CSSProperties} className={`mb-3 pb-2 ${STICKY_QUICK_ADD}`} data-quick-add-row data-capture-hidden={route.view === 'upcoming' || headerProject ? '' : undefined}>
              {m.projectReadOnly ? <ReadOnlyQuickAdd /> : (
                <QuickAdd ref={quickAddRef} draftKey={QUICK_ADD_DRAFT_KEYS.list} onAdd={onAdd} onAddAndOpen={onAddAndOpen} onAddMany={onAddMany}
                  reuseProjectId={isReusable(currentProject) ? currentProject!.id : null} projectId={headerProject?.id ?? null}
                  projects={m.projects} labels={m.labels}
                  placeholder={headerProject && desktop ? t('Add task') : placeholderFor(route, currentProject, currentLabel, currentPlace ?? undefined, workspaceName, phone)} voiceShortcut />
              )}
            </div>
          )}
          {agenda.toggle && <TodayAgenda cal={agenda.cal} today={today} zone={m.zone} />}
          {/* Habits leave Today's rows for this strip (useListModel todayHabits): without it a habit due today is nowhere. */}
          {m.todayHabits && (
            // The strip's own height is held while it loads, so the list below stays put.
            <Suspense fallback={m.allTasks.some((x) => x.habit && !x.completed_at) ? <div aria-hidden className="mb-4 h-21" /> : null}>
              <TodayStrip tasks={m.allTasks} projects={m.projects} today={today} />
            </Suspense>
          )}

          <SelectionBar ids={ticked} onClear={selection.clear} menuOpen={actions.forTicked}
            onMenuOpenChange={actions.onOpenChange} startPicker={actions.picker} onDone={selectMode ? () => setSelectMode(false) : undefined} />
          {actions.forCursor && selectedId && ( // `.` with nothing ticked: the same menu for the cursor task.
            <BulkActionsMenu ids={[selectedId]} open onOpenChange={actions.onOpenChange} startPicker={actions.picker} anchor={actionsFrom}
              {...s.menuItems} expandedId={expandedId}
              trigger={<span className="sr-only">{t('Actions')}</span>} triggerClassName="sr-only" />
          )}
          {rowMenu.element}

          {route.view === 'project' && currentProject && <><ProjectNote project={currentProject} /><LinkedRefs kind="project" id={currentProject.id} folded /></>}
          {timeline && <SubProjectsGroup groups={subProjectLead(taskGroups) ?? []} projects={m.projects} toggle={m.toggleCollapsed} />}
          {own.length === 0 && !upcomingCal.hasEvents && !taskGroups.find((g) => g.key === 'all')?.folded && !(board || m.liveSections.length > 0) && (m.duration || m.queryFilter?.query || completedNarrowed
            ? <FilteredEmpty onClear={() => { m.chooseDuration(null); m.queryFilter?.setQuery(''); m.setCompletedQuery(''); if (completedNarrowed) setCompletedDisplay({ projects: [] }) }} />
            // A project led by its Sub-projects group has content at the top: no empty page above it (#3180).
            : subProjectLead(taskGroups) ? null
            : <EmptyState view={route.view} waiting={groups.find((g) => g.key === 'blocked')?.count ?? 0} readOnly={m.projectReadOnly}
                completed={hiddenDone} onShowCompleted={showCompleted} />)}

          {board && currentProject ? (
            <Suspense fallback={<Skeleton shape="row" count={4} />}><BoardView key={currentProject.id} project={currentProject} columns={columns} editable={m.projectEditable} addingTo={addingTo} setAddingTo={ui.setAddingTo}
              projects={m.projects} labels={m.labels} renderCard={(task) => renderRow(flatRow(task))} placeholder={drag.placeholder} onFold={toggleSection} /></Suspense>
          ) : timeline && currentProject ? (
            <Suspense fallback={<Skeleton shape="row" count={4} />}><TimelineView groups={upcomingCal.groups} today={today} zone={m.zone} editable={m.projectEditable} selectedId={selectedId}
              onSelect={setSelectedId} onOpen={(id) => { setSelectedId(id); setOpenId(id) }} byId={taskMap} hue={hueFor(currentProject.color)}
              add={m.sectionsEditable ? { project: currentProject, projects: m.projects, labels: m.labels } : undefined} /></Suspense>
          ) : (
            <GroupedList today={today} groups={groups} view={route.view} project={currentProject} fieldColumns={m.fieldColumns} projectFieldDefs={m.projectFieldDefs} siblingPos={(m.treeView || m.nested) && !board ? m.siblingPos : undefined} reveal={selectedId} todayDropTarget={ownOrder?.todayDrop?.canEdit} activeTodayDrop={drag.dropGroup}
              contextualDrag={!!drag.draggingId && contextIds.has(drag.draggingId)}
              editable={m.sectionsEditable} canEdit={(id) => canEditTasks(roleOf(id, m.memberMap))} renderRow={renderRow} addingTo={addingTo} setAddingTo={ui.setAddingTo} onToggleSection={toggleSection}
              doneBySection={m.showCompleted ? NO_DONE : m.doneBySection} revealed={revealed}
              completed={m.showCompleted && projectId ? { tasks: m.completedTasks, rows: m.completedTree, open: m.completedOpen, onToggle: () => m.toggleCollapsed(completedOpenKey(projectId)) } : undefined} toggleCollapsed={m.toggleCollapsed} collapsedGroups={collapsedGroups} projects={m.projects} labels={m.labels}
              earlierActions={route.view === 'today' || m.upcomingToday ? earlierActions : undefined}
              eventsFor={upcomingCal.eventsFor} summarised={summarised} dayAddDate={dayAddDate} onOpenDayAdd={setDayAddDate}
              renderDayAdd={(date) => <QuickAdd ref={quickAddRef} autoFocus draftKey={`${QUICK_ADD_DRAFT_KEYS.list}:${date}`} onAdd={async (input) => { await onAdd({ ...input, due: input.due ?? { date } }); setDayAddDate(null) }} onAddAndOpen={async (input) => { await onAddAndOpen({ ...input, due: input.due ?? { date } }); setDayAddDate(null) }} onAddMany={async (inputs) => { await onAddMany(inputs.map((input) => ({ ...input, due: input.due ?? { date } }))); setDayAddDate(null) }}
                projectId={headerProject?.id ?? null} projects={m.projects} labels={m.labels} hideHint placeholder={t('Add a task')} label={t('Add a task')} voiceShortcut day={date} />}
              onReveal={(key) => setRevealed((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n })} />
          )}
          {(todoistToday || (route.view === 'project' && !desktop && !phoneBoard && !timeline)) && !m.projectReadOnly && (
            <div className="todoist-inline-add mb-4" data-todoist-inline-add>
              <QuickAdd ref={quickAddRef} draftKey={QUICK_ADD_DRAFT_KEYS.list} onAdd={onAdd} onAddAndOpen={onAddAndOpen} onAddMany={onAddMany}
                projectId={currentProject?.id ?? null}
                projects={m.projects} labels={m.labels} hideHint placeholder={t('Add task')} label={t('Add task')} voiceShortcut />
            </div>
          )}
          {upcomingCal.hasEvents && <UpcomingEventsNote status={upcomingCal.status} fetchedAt={upcomingCal.fetchedAt} />}
          {own.length > 0 && hiddenDone > 0 && showCompleted && !board && !timeline && <HiddenNote count={hiddenDone} onShow={showCompleted} />}
          {route.view === 'inbox' && <RoutinesInboxSlot />}
          {m.logbook && <LogbookMore total={m.logbook.total} limit={m.logbookLimit} onMore={() => m.setLogbookLimit((n) => n + LOGBOOK_PAGE)} />}
          {/* Project sections own their Add section row. Keeping a second project-level row here
              made the list end with two identical Add section actions. */}
          {route.view === 'inbox' && <div className="mb-4"><AddSection projectId={INBOX_HOME} layout="list" /></div>}
        </div>
      {ui.prompt && <CompleteParentPrompt parent={ui.prompt} onAccept={acceptPrompt} onDismiss={() => setPrompt(null)} />}
      <RowPickerDialogs assignFor={ui.assignFor} pickerFor={ui.pickerFor} userId={userId} onCloseAssign={() => ui.setAssignFor(null)} onClosePicker={() => ui.setPickerFor(null)} />
    </div></UrgencyContext.Provider></ListReorderContext.Provider>
  )
}
