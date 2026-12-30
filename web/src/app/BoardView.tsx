// Board view of a project (OpenSpec `board-view`): one column per section, preceded
// by "No section", each listing its open top-level tasks by position. A pure
// rendering of the same local query as the list (design D5); the parent view owns
// selection and keyboard handling. Columns are drop targets for lib/dnd.
import { DESKTOP_HEADER_QUERY, Icon, useMediaQuery, useWide } from '../ui'
import { requestQuickAddSheet } from './QuickAddSheet'
import type { ReactNode } from 'react'
import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { lazy } from '../lib/lazy'
import type { Label, Project, Task } from '../lib/types'
import { AddSection, SectionHeader, SectionMark, SectionQuickAdd } from './Sections'
import { t } from '../lib/i18n'
import { isGhost, nearestColumn, revealColumn } from './motion'
import { createSection } from '../lib/sections'
import { NamePrompt } from './NamePrompt'
import { requestStatusName } from '../lib/requests'
import { panBoard } from './boardPan'
import { announceOnBoard, boardNote, sectionTarget, subscribeNote, type BoardColumn } from './boardShared'
// The board's helpers live in boardShared, so the lists can use them without loading the board; the column type stays importable from here.
export type { BoardColumn } from './boardShared'

/** A column of a status or an assignee rather than a section: no quick add, no fold, no section to move. */
const byField = (col: BoardColumn) => col.status !== undefined || col.assignee !== undefined

// A folded column's button (board-polish D2): loaded with the first fold, the strip around it is drawn here.
const FoldedStrip = lazy(() => import('./FoldedStrip'))


export function BoardView({ project, columns: source, editable, addingTo, setAddingTo, projects, labels, renderCard, placeholder = null, onFold }: {
  project: Project
  columns: BoardColumn[]
  editable: boolean
  /** Column whose quick add is open (section key), or null. */
  addingTo: string | null
  setAddingTo: (key: string | null) => void
  projects: Project[]
  labels: Label[]
  renderCard: (task: Task) => ReactNode
  /** While a card is dragged over a column: that column and the card's height (surfaces-v2 D7). */
  placeholder?: { key: string; height: number } | null
  /** Fold or unfold a column on this device (board-polish D1); absent: columns do not fold. */
  onFold?: (key: string, folded: boolean) => void
}) {
  const wide = useWide()
  // An empty project still needs a way to add its first task when the shell has no floating button.
  const columns: BoardColumn[] = !wide && source.every((c) => c.completed)
    ? [{ key: '', section: null, cards: [] }, ...source] : source
  const canAddSection = editable && !columns.some(byField)
  const sections = columns.filter((c) => c.section)
  const nameOf = (col: BoardColumn) => (col.assignee ? col.assignee.name || t('Unassigned') : col.status !== undefined ? (col.status ? requestStatusName(col.status) : t('Not a request')) : col.completed ? t('Completed') : col.section ? col.section.name || t('Untitled section') : t('No section'))
  // Only unfolded columns have a dot.
  const open = columns.filter((c) => !c.folded)
  const names = open.map(nameOf)
  const desktop = useMediaQuery(DESKTOP_HEADER_QUERY)
  const addTo = (col: BoardColumn, trigger: HTMLElement) => {
    if (!desktop && requestQuickAddSheet({ projectId: project.id, sectionId: col.key || null, sectionName: nameOf(col), trigger })) return
    setAddingTo(col.key)
  }
  const scroller = useRef<HTMLDivElement>(null)
  // A mouse drags the background to pan (board-drag-pan D1).
  const boardRef = useCallback((el: HTMLDivElement | null) => { scroller.current = el; return panBoard(el) }, [])
  const [index, setIndex] = useState(0)
  const current = Math.max(0, Math.min(index, open.length - 1))
  const [creating, setCreating] = useState(false)
  const [revealKey, setRevealKey] = useState<string | null>(null)
  const dots = useRef<HTMLDivElement>(null)
  const announcement = useSyncExternalStore(subscribeNote, boardNote, () => '')
  useEffect(() => () => announceOnBoard(''), [])
  const onScroll = () => {
    if (scroller.current) setIndex(nearestColumn(scroller.current))
  }
  // A long board centres its active dot, so the dots beside it stay in reach, without moving the page or the add button.
  useLayoutEffect(() => {
    const row = dots.current
    if (row && row.scrollWidth > row.clientWidth) {
      row.querySelector<HTMLElement>('[aria-current]')?.scrollIntoView?.({ block: 'nearest', inline: 'center' })
    }
  }, [current, open.length, wide])
  // A column that arrives in front of the others (the tasks without a section load after
  // the sections) would leave the row snapped to the column that was first: until the
  // person moves the board, it stays at its start (phone-board D4).
  const moved = useRef(false)
  const touched = () => { moved.current = true }
  const firstKey = columns[0]?.key
  useLayoutEffect(() => {
    if (!wide && !moved.current && scroller.current && scroller.current.scrollLeft !== 0) scroller.current.scrollLeft = 0
  }, [wide, firstKey])
  const goTo = useCallback((i: number) => {
    revealColumn(scroller.current?.querySelectorAll<HTMLElement>('[data-column]:not([data-folded])')[i], wide)
  }, [wide])
  // Creation and unfolding both go through a live query. Wait for the full column
  // to replace the strip before measuring it, even if the write takes several frames.
  const revealIndex = revealKey === null ? -1 : open.findIndex((c) => c.key === revealKey)
  useLayoutEffect(() => {
    if (revealIndex < 0) return
    moved.current = true
    const frame = requestAnimationFrame(() => {
      goTo(revealIndex)
      setRevealKey(null)
    })
    return () => cancelAnimationFrame(frame)
  }, [revealIndex, goTo])
  const unfold = (key: string) => {
    touched()
    setRevealKey(key)
    onFold?.(key, false)
  }
  return (
    <>
    <span className="sr-only" aria-live="polite" data-board-announce>{announcement}</span>
    {/* Columns stretch to the board's height, so every band runs to the bottom (precision-boards-timeline D1).
        A held card scrolls the row at its sides and a column's cards at their top and bottom (phone-board D1).
        Every snap point stops a flick, including a folded strip. */}
    <div ref={boardRef} onScroll={wide ? undefined : onScroll} onPointerDown={touched} onWheel={touched} data-edge-scroll="x" className="-mx-4 flex snap-x snap-mandatory items-stretch gap-3 overflow-x-auto px-4 pb-6 md:mx-0 md:snap-none md:px-0" data-board data-scroll-x>
      {columns.map((col) => {
        const idx = sections.findIndex((c) => c.key === col.key)
        const name = nameOf(col)
        // A departing card (motion-v2 D2) is still shown but no longer counted.
        const open = col.cards.reduce((n, c) => n + (isGhost(c) ? 0 : 1), 0)
        if (col.folded) return <FoldedColumn key={col.key || 'none'} col={col} name={name} open={open} over={placeholder?.key === col.key} onUnfold={() => unfold(col.key)} />
        return (
          <section
            key={col.key || 'none'}
            data-drop-target={byField(col) ? undefined : sectionTarget(col.key)}
            data-task-drop={col.status || col.assignee ? col.key : undefined}
            data-column={col.key}
            aria-label={col.completed ? t('{name}, {n, plural, one {# completed task} other {# completed tasks}}', { name, n: open }) : t('{name}, {n, plural, one {# open task} other {# open tasks}}', { name, n: open })}
            data-column-completed={col.completed || undefined}
            className="ui-column flex h-[calc(100dvh-14rem)] w-full min-w-0 shrink-0 snap-center snap-always flex-col sm:w-72 sm:snap-start sm:max-w-72"
          >
            <SectionHeader
              section={col.section}
              name={col.completed || byField(col) ? name : undefined}
              count={open}
              layout="board" compact={!wide}
              editable={editable}
              first={idx <= 0}
              last={idx === sections.length - 1}
              onAdd={!wide || col.completed || byField(col) ? undefined : (e) => addTo(col, e.currentTarget)}
              onFold={onFold && !byField(col) ? () => onFold(col.key, true) : undefined}
            />
            {/* Cards lift on hover and focus; the dragged one fades while its placeholder shows where it lands. */}
            <ul className="ui-cards--lift min-h-0 space-y-1.5 overflow-y-auto px-0.5 pb-1" data-edge-scroll="y">
              {col.cards.map((tk) => renderCard(tk))}
              {placeholder?.key === col.key && <li aria-hidden data-drop-placeholder className="ui-drop-placeholder" style={{ height: placeholder.height }} />}
            </ul>
            {/* "Add a task" ends every column's cards (D2); the desktop heading has a shortcut too. */}
            {editable && !col.completed && !byField(col) && addingTo !== col.key && (
              <button type="button" className="group flex min-h-9 w-full items-center gap-2 rounded-control px-1.5 py-1 text-start text-meta text-muted transition-colors hover:text-accent focus-visible:outline-2 focus-visible:outline-focus" data-column-add={col.key} onClick={(e) => addTo(col, e.currentTarget)}>
                <span aria-hidden="true" className="grid size-4.5 shrink-0 place-items-center rounded-full border border-accent text-accent transition-colors group-hover:bg-accent group-hover:text-on-accent"><Icon name="plus" size="xs" /></span>
                <span>{t('Add task')}</span>
              </button>
            )}
            {addingTo === col.key && editable && !col.completed && (
              <SectionQuickAdd project={project} sectionId={col.key || null} sectionName={name} projects={projects} labels={labels} onClose={() => setAddingTo(null)} />
            )}
          </section>
        )
      })}
      {wide && canAddSection && <AddSection projectId={project.id} layout="board" />}
    </div>
    {!wide && editable && !canAddSection && (
      <button type="button" data-board-project-add className="flex items-center justify-center gap-2" onClick={() => requestQuickAddSheet()}>
        <Icon name="plus" size="xs" />{t('Add task')}
      </button>
    )}
    {!wide && (open.length > 1 || canAddSection) && (
      <div data-board-pager>
        {open.length > 0 && <span className="sr-only" aria-live="polite">{t('Column {n} of {count}: {name}', { n: current + 1, count: open.length, name: names[current] })}</span>}
        <div ref={dots} data-board-dots>
          {open.map((col, i) => (
            <button key={col.key || 'none'} type="button" onClick={() => { touched(); goTo(i) }}
              aria-label={t('{name}, column {n} of {count}', { name: names[i], n: i + 1, count: open.length })}
              aria-current={i === current ? 'true' : undefined} className="touch-target" data-board-dot={i === current ? 'current' : ''}>
              <span aria-hidden="true" />
            </button>
          ))}
        </div>
        {canAddSection && <button type="button" className="touch-target" aria-label={t('Add section')} data-add-section onClick={() => setCreating(true)}>
          <Icon name="plus" size="xs" />
        </button>}
      </div>
    )}
    {!wide && canAddSection && creating && (
      <NamePrompt title={t('Add section')} label={t('New section name')} confirm={t('Create')}
        onCancel={() => setCreating(false)} onSubmit={async (name) => {
          setRevealKey(await createSection(project.id, name))
          setCreating(false)
        }} />
    )}
    </>
  )
}

/**
 * A folded column (board-polish D2, D3): a strip of the column surface with the
 * section's mark, the open-task count and the name written vertically. The whole
 * strip is one button that unfolds it; it stays a drop target for cards.
 */
function FoldedColumn({ col, name, open, over, onUnfold }: { col: BoardColumn; name: string; open: number; over: boolean; onUnfold: () => void }) {
  const label = col.completed ? undefined : t('{name}, {n, plural, one {# open task} other {# open tasks}}, folded', { name, n: open })
  return (
    <section data-drop-target={sectionTarget(col.key)} data-column={col.key} data-folded="" data-column-completed={col.completed || undefined} data-drop-over={over || undefined} className="ui-column-strip">
      <Suspense fallback={null}>
        <FoldedStrip id={col.key} name={name} label={label} count={open} mark={col.section && <SectionMark section={col.section} />} onUnfold={onUnfold} />
      </Suspense>
    </section>
  )
}
