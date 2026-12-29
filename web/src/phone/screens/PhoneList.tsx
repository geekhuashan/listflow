// A task list on a phone (OpenSpec change phone-lists): the Inbox, Today, Upcoming,
// Anytime, Someday, Assigned to me, Completed, a label, a place and a project in its
// List layout. The list is the one the desktop screen wires (useListScreen), so the
// tasks, groups, order, selection, drag and every write are the same; this file
// draws it for a phone: the phone header, each list's own parts, the groups with the
// phone row, the selection bar and the prompts. No add line: the add button adds.
import { useEffect } from 'react'
import { dayGroup } from '../../lib/dayGroup'
import { setCompletedDisplay } from '../../lib/completedDisplay'
import { takeRowPickerRequest, takeSelectRequest, reportSelecting, useRowPickerRequest, useSelectRequest } from '../../lib/surfaceRequests'
import { completedOpenKey, subProjectLead } from '../../lib/listGroups'
import { LOGBOOK_PAGE } from '../../lib/logbook'
import { canEditTasks, roleOf } from '../../lib/sharing'
import type { AccountRole } from '../../lib/types'
import { Icon, PageHeader, useMediaQuery, WeekStrip, usePagedList } from '../../ui'
import { BulkActionsMenu, ListReorderContext, SelectionBar } from '../../app/bulk/BulkActions'
import { TodayAgenda } from '../../app/calendar/TodayAgenda'
import { UpcomingEventsNote } from '../../app/calendar/UpcomingAgenda'
import { LinkedRefs } from '../../app/Markdown'
import { ProjectHeader } from '../../app/ProjectHeader'
import { ProjectNote } from '../../app/ProjectNote'
import { RoutinesInboxSlot } from '../../app/routines/InboxSlot'
import { useAddLines } from '../../app/task-list/belowLine'
import { EarlierActions } from '../../app/task-list/EarlierActions'
import { CompleteParentPrompt, EmptyState, FilteredEmpty, HiddenNote, MissingTarget, phoneGroups, RowPickerDialogs } from '../../app/task-list/ListChrome'
import { GroupedList, LogbookMore, useRowRenderer } from '../../app/task-list/ListGroups'
import { ListHeader } from '../../app/task-list/ListHeader'
import { useListSwipe } from '../../app/task-list/RowSwipe'
import type { ListRoute } from '../../app/task-list/useListModel'
import { useListScreen } from '../../app/task-list/useListScreen'
import { UrgencyContext } from '../../app/useUrgency'
import { t } from '../../lib/i18n'
import { PhoneChrome } from '../PhoneChrome'
import { TodayHabitsRow } from '../components/TodayHabitsRow'
import { doneToday } from '../components/TodayGlance'
import { useDayClosed } from '../dayClosed'


const NO_DONE = new Map<string, never[]>()
const earlierActions = (ids: readonly string[]) => <EarlierActions ids={ids} compact />


import { PagedList } from './PagedList'

export function PhoneList({ route, userId, userRole, onMenu }: { route: ListRoute; userId?: string; userRole?: AccountRole; onMenu: () => void }) {
  const s = useListScreen(route, userId, userRole)
  const { m, rows, taskGroups, groups, projectId, today, isReadOnly, upcomingCal, selectedId, revealed, setRevealed, collapsedGroups, summarised,
    selection, ticked, contextIds, inline, ui, actions, actionsFrom, selectMode, setSelectMode, addingTo, rowMenu, ownOrder, manual, drag, own, hiddenDone, showCompleted,
    completedNarrowed, currentProject, currentLabel, currentPlace, phoneActions, agenda } = s
  const paged = usePagedList(route.view)
  const ListBody = paged ? PagedList : GroupedList
  const coarse = useMediaQuery('(pointer: coarse)')
  // The native Today's Select (native-today-android D5): this list starts selection mode.
  const selectAsk = useSelectRequest()
  useEffect(() => { if (selectAsk?.view === route.view) { setSelectMode(true); takeSelectRequest() } }, [selectAsk, route.view, setSelectMode])
  // A native list's Move to project (native-lists-android D4): the row's actions, opened into the picker.
  const pickerAsk = useRowPickerRequest()
  const { setSelectedId, ui: listUi } = s
  useEffect(() => {
    if (!pickerAsk) return
    takeRowPickerRequest()
    setSelectedId(pickerAsk.id)
    listUi.openActions(pickerAsk.picker)
  }, [pickerAsk, setSelectedId, listUi])
  // A native list over this one steps aside while it selects (native-today-android D5).
  useEffect(() => { reportSelecting(selectMode ? route.view : null); return () => reportSelecting(null) }, [selectMode, route.view])
  const renderRow = useRowRenderer({
    phone: true,
    view: route.view, labelId: route.view === 'label' ? route.id : undefined, withSubProjectsOf: m.withSubProjects ? m.projectId ?? undefined : undefined, userId, projectMap: m.projectMap, labelMap: m.labelMap, memberMap: m.memberMap, selectedId, progress: m.progress, blocked: m.blocked, flow: m.flow,
    habits: m.habits, isReadOnly, board: paged, manual, ownOrder: !!ownOrder, dayOrderIds: s.dayOrderIds, treeView: m.treeView || m.nested, dropAt: drag.dropAt, draggingId: drag.draggingId, ticked: selection.ticked,
    showCheckbox: selectMode, selectMode, fieldColumns: false, projectFieldDefs: m.projectFieldDefs, siblingPos: m.siblingPos,
    timeColumn: false, slotsOff: m.slotsOff, rowLayout: m.display?.rowLayout, hidden: m.rowHidden, actions: s.rowActions, ...useAddLines(rows, ui), edgeOf: s.edgeOf, cardNotes: s.cardNotes,
    inlineId: inline?.id ?? null, renderInline: s.renderInline, expandedId: null, swipe: useListSwipe(s.listRoot, coarse && !paged && selection.ticked.size === 0 && !selectMode, rows.length),
    swipeEditTitle: true,
  })

  const isToday = route.view === 'today'
  const doneNow = isToday ? doneToday(m.allTasks, today) : 0
  const openNow = isToday ? s.listedTasks.filter((x) => !x.completed_at).length : 0
  useDayClosed(isToday && s.ready, openNow, doneNow)

  const missing = route.view === 'project' && m.projects.length > 0 && !currentProject ? 'project' as const
    : route.view === 'label' && m.labels.length > 0 && (!currentLabel || currentLabel.deleted_at) ? 'label' as const
      : route.view === 'place' && currentPlace !== undefined && (!currentPlace || currentPlace.deleted_at) ? 'place' as const : null
  // What is gone is said inside the phone screen, under the phone header: its menu button is the way out.
  if (missing) return (
    <PhoneChrome onMenu={onMenu}>
      <div data-phone-screen="list" data-phone-list={route.view} data-phone-missing={missing} className="min-h-full bg-canvas">
        <div className="px-4"><PageHeader title={s.title} /></div>
        <MissingTarget kind={missing} />
      </div>
    </PhoneChrome>
  )
  if (!s.ready) return <div className="min-h-full bg-canvas" data-list-loading />

  return (
    <ListReorderContext.Provider value={s.listReorder}><UrgencyContext.Provider value={m.urgency}><PhoneChrome onMenu={onMenu} paged={paged}>
      <div ref={s.room} data-phone-screen="list" data-phone-list={route.view} data-page-project={route.view === 'project' ? '' : undefined} className="relative isolate min-h-full bg-canvas pb-6">
        <div className="px-4" data-phone-list-body>
        {route.view === 'project' && currentProject ? (
            <ProjectHeader project={currentProject} userId={userId} extraGroups={s.boardGroups} print
              phone={{ slots: phoneActions.slots, groups: phoneGroups(phoneActions.projectItems) }} />
          ) : (
            <ListHeader route={route} title={s.title} label={currentLabel}
              meta={route.view === 'inbox' ? undefined : route.view === 'today'
                ? <span className="flex items-center gap-1.5" data-todoist-task-count>
                    <Icon name="circle-check-big" size="xs" />
                    <span>{t('{n, plural, one {# task} other {# tasks}}', { n: openNow })}</span>
                  </span>
                : s.meta}
              subtitle={s.methodSubtitle}
              briefing={route.view === 'today' || route.view === 'upcoming' ? null : s.briefing}
              briefBriefing actions={null} phone={phoneActions} agenda={agenda.toggle} upcomingEvents={upcomingCal.toggle} />
          )}

          {route.view === 'upcoming' && <WeekStrip today={today} counts={new Map(groups.map((g) => [g.key, g.count ?? g.rows.length]))}
            onDay={(date) => {
              // The day's group lands under the bar and the strip, which stay at the top (calm-mobile).
              if (date === today) {
                s.listRoot.current?.scrollIntoView({ block: 'start' })
                return
              }
              const group = dayGroup(s.listRoot.current, date)
              const strip = group?.ownerDocument.querySelector<HTMLElement>('[data-week-sticky]')
              if (!group) return
              group.style.scrollMarginTop = `${(strip?.offsetHeight ?? 0) + 56}px`
              group.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }} />}
          {!paged && agenda.toggle && <TodayAgenda cal={agenda.cal} today={today} zone={m.zone} />}
          {m.todayHabits && <TodayHabitsRow tasks={m.allTasks} projects={m.projects} today={today} />}

          {/* Close ends the selection whole (phone-lists "Selecting tasks"): nothing stays ticked behind rows that show their checks again. */}
          <SelectionBar ids={ticked} onClear={selection.clear} menuOpen={actions.forTicked}
            onMenuOpenChange={actions.onOpenChange} startPicker={actions.picker} onDone={selectMode ? () => { selection.clear(); setSelectMode(false) } : undefined} />
          {actions.forCursor && selectedId && (
            <BulkActionsMenu ids={[selectedId]} open onOpenChange={actions.onOpenChange} startPicker={actions.picker} anchor={actionsFrom} {...s.menuItems} expandedId={s.expandedId}
              trigger={<span className="sr-only">{t('Actions')}</span>} triggerClassName="sr-only" />
          )}
          {rowMenu.element}{s.queryHost}

          {route.view === 'project' && currentProject && <><ProjectNote project={currentProject} /><LinkedRefs kind="project" id={currentProject.id} folded /></>}
          {!paged && own.length === 0 && !upcomingCal.hasEvents && !taskGroups.find((g) => g.key === 'all')?.folded && m.liveSections.length === 0 && (m.duration || m.queryFilter?.query || completedNarrowed
            ? <FilteredEmpty onClear={() => { m.chooseDuration(null); m.queryFilter?.setQuery(''); m.setCompletedQuery(''); if (completedNarrowed) setCompletedDisplay({ projects: [] }) }} />
            // A project led by its Sub-projects group has content at the top: no empty page above it (#3180).
            : subProjectLead(taskGroups) ? null
            : <div data-phone-empty><EmptyState view={route.view} waiting={groups.find((g) => g.key === 'blocked')?.count ?? 0} readOnly={m.projectReadOnly} completed={hiddenDone} onShowCompleted={showCompleted} /></div>)}

          <ListBody key={route.view} requestQuickAddSheet={s.requestQuickAddSheet} {...(paged && { groupBy: m.display?.groupBy })} today={today} groups={groups} view={route.view} project={currentProject} fieldColumns={false} projectFieldDefs={m.projectFieldDefs} siblingPos={m.treeView || m.nested ? m.siblingPos : undefined} reveal={selectedId}
            todayDropTarget={ownOrder?.todayDrop?.canEdit} activeTodayDrop={drag.dropGroup} contextualDrag={!!drag.draggingId && contextIds.has(drag.draggingId)}
            editable={m.projectEditable} canEdit={(id) => canEditTasks(roleOf(id, m.memberMap))} renderRow={renderRow} addingTo={addingTo} setAddingTo={ui.setAddingTo} onToggleSection={s.toggleSection}
            doneBySection={m.showCompleted ? NO_DONE : m.doneBySection} revealed={revealed}
            completed={m.showCompleted && projectId ? { tasks: m.completedTasks, rows: m.completedTree, open: m.completedOpen, onToggle: () => m.toggleCollapsed(completedOpenKey(projectId)) } : undefined} toggleCollapsed={m.toggleCollapsed} collapsedGroups={collapsedGroups} projects={m.projects} labels={m.labels}
            earlierActions={route.view === 'today' || m.upcomingToday ? earlierActions : undefined}
            eventsFor={upcomingCal.eventsFor} summarised={summarised}
            onReveal={(key) => setRevealed((prev) => { const n = new Set(prev); if (n.has(key)) n.delete(key); else n.add(key); return n })} />

          {upcomingCal.hasEvents && <UpcomingEventsNote status={upcomingCal.status} fetchedAt={upcomingCal.fetchedAt} />}
          {own.length > 0 && hiddenDone > 0 && showCompleted && <HiddenNote count={hiddenDone} onShow={showCompleted} />}
          {!paged && route.view === 'inbox' && <RoutinesInboxSlot />}
          {m.logbook && <LogbookMore total={m.logbook.total} limit={m.logbookLimit} onMore={() => m.setLogbookLimit((n) => n + LOGBOOK_PAGE)} />}
        </div>
        {ui.prompt && <CompleteParentPrompt parent={ui.prompt} onAccept={s.acceptPrompt} onDismiss={() => s.setPrompt(null)} />}
        <RowPickerDialogs assignFor={ui.assignFor} pickerFor={ui.pickerFor} userId={userId} onCloseAssign={() => ui.setAssignFor(null)} onClosePicker={() => ui.setPickerFor(null)} />
      </div>
    </PhoneChrome></UrgencyContext.Provider></ListReorderContext.Provider>
  )
}
