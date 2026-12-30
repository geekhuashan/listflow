import { useRef, useState } from 'react'
import { t } from '../../lib/i18n'
import type { Priority } from '../../lib/types'
import type { ListGroup } from '../../lib/listGroups'
import { Icon } from '../../ui'
import { GroupedList, type GroupedListProps } from '../../app/task-list/ListGroups'
import type { useListScreen } from '../../app/task-list/useListScreen'
import { nearestColumn, revealColumn } from '../../app/motion'
import { AddSection } from '../../app/Sections'
import { INBOX_HOME } from '../../lib/sections'
import { priorityColumns } from './priorityColumns'

export function PagedList({ groupBy, requestQuickAddSheet, ...p }: GroupedListProps & { groupBy?: string } & Pick<ReturnType<typeof useListScreen>, 'requestQuickAddSheet'>) {
  const [index, setIndex] = useState(0)
  const scroller = useRef<HTMLDivElement>(null)
  const dots = useRef<HTMLDivElement>(null)
  const inbox = p.view === 'inbox'
  const groups = p.groups.filter(g => g.laterOf === undefined)
  const columns = groupBy === 'priority' ? priorityColumns(groups, p.view === 'today') : groups
  const pages: ListGroup[] = columns.length ? columns : [{ key: 'empty', heading: null, rows: [] }]
  const current = Math.min(index, pages.length - 1)
  const name = (g: ListGroup) => g.heading || (inbox ? t('No section') : t('Today'))
  const sectioned = inbox && groupBy === 'section'
  return <>
    <div ref={scroller} data-board data-scroll-x data-list-columns data-grouping={groupBy}
      className="flex snap-x snap-mandatory overflow-x-auto"
      onScroll={e => {
        const next = nearestColumn(e.currentTarget)
        if (next !== current) {
          setIndex(next)
          dots.current?.children[next]?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
        }
      }}>
      {pages.map(g => {
        const later = inbox && g.section !== undefined ? p.groups.find(x => x.laterOf === (g.section?.id ?? '')) : null
        // A tree card already renders its own children. A flat day group may
        // contain an independently scheduled child, so only omit nested rows.
        const page = { ...g, rows: g.rows.filter(r => r.depth === 0) }
        const key = g.key.replace(/^day:/, '')
        const priority = groupBy === 'priority' && /^p[1-4]$/.test(key) ? Number(key[1]) as Priority : undefined
        const labelId = groupBy === 'label' && p.labels.some(l => l.id === key) ? key : undefined
        const canAdd = (!g.project || p.canEdit?.(g.project)) && !['blocked', 'done', 'later'].includes(g.key)
        return <div key={g.key} data-column={g.key} className="w-full shrink-0 snap-center overflow-y-auto">
          {!g.heading && !g.section && <h2 className="py-3 font-semibold">{name(g)}</h2>}
          <GroupedList {...p} groups={later ? [page, later] : [page]} />
          {canAdd && <button type="button" data-column-add className="flex w-full items-center"
            onClick={e => requestQuickAddSheet(g.section || g.project || priority || labelId ? {
              priority, labelId,
              projectId: g.project ?? null, sectionId: g.section?.id ?? null, sectionName: name(g), trigger: e.currentTarget,
            } : undefined)}>
            <Icon name="plus" />{t('Add task')}
          </button>}
        </div>
      })}
    </div>
    <div data-board-pager>
      <div ref={dots} data-board-dots>
        {pages.map((g, i) => <button key={g.key} type="button" data-board-dot={current === i ? 'current' : ''}
          aria-label={t('{name}, column {n} of {count}', { name: name(g), n: i + 1, count: pages.length })}
          aria-current={current === i || undefined} onClick={() => revealColumn(scroller.current?.querySelectorAll<HTMLElement>('[data-column]')[i])}>
          <span aria-hidden="true" />
        </button>)}
      </div>
      {(sectioned || (inbox && !groupBy)) && <AddSection projectId={INBOX_HOME} layout="pager" />}
    </div>
  </>
}
