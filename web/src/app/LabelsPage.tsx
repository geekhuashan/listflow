// The Labels page (`g l`, labels-and-menus 5.3), its own chunk: the sidebar rows, the menus and
// the label data it shares stay in LabelsView, which the shell loads.
import { useMemo, useState } from 'react'
import { keysOf } from '../lib/shortcuts'
import { evaluateViews, isDashboard } from '../lib/views'
import { Button, DESKTOP_HEADER_QUERY, EmptyState, Icon, Kbd, ListGroupHeader, MenuItem, PageBody, PageHeader, useConfirm, useMediaQuery } from '../ui'
import { t } from '../lib/i18n'
import type { Route } from './router'
import { navigate } from './router'
import { LabelRow, NewLabelForm, duplicatePair, mergeConfirm, useLabelData, useLabelDrag } from './LabelsView'
import { ViewMark } from './ViewMark'
import { ViewMenu } from './ViewsView'
import { useViewData } from './useViews'

/** The `g l` overview (labels-and-menus 5.3): a list you manage. */
export function LabelsView({ route }: { route: Route }) {
  const { labels, counts, duplicates } = useLabelData()
  const { views, ctx } = useViewData()
  const [adding, setAdding] = useState(false)
  const [swapped, setSwapped] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(true)
  const [labelsOpen, setLabelsOpen] = useState(true)
  const [sharedOpen, setSharedOpen] = useState(false)
  const confirm = useConfirm()
  const desktop = useMediaQuery(DESKTOP_HEADER_QUERY)
  const { drop, start } = useLabelDrag()
  const pair = useMemo(() => duplicatePair(labels), [labels])
  const [source, target] = pair ? (swapped ? [pair[1], pair[0]] : pair) : [null, null]
  const filters = useMemo(() => views.filter((view) => !isDashboard(view)), [views])
  const filterCounts = useMemo(() => evaluateViews(filters, ctx, 0), [filters, ctx])
  return (
    <PageBody width="list">
      <PageHeader title={t('Filters & Labels')} help="labels"
        overflow={<MenuItem icon="layout-grid" label={t('Views')} onSelect={() => navigate({ view: 'views' })} />} />

      <section aria-labelledby="my-filters-heading" data-filters-section>
        <ListGroupHeader title={t('My Filters')} collapsed={!filtersOpen} onToggle={() => setFiltersOpen((open) => !open)}
          actions={<button type="button" className="touch-target inline-flex items-center gap-1 rounded-control px-2 text-meta text-muted hover:bg-hover hover:text-default"
            onClick={() => navigate({ view: 'filter' })} aria-label={t('New filter')}><Icon name="plus" size="xs" />{desktop && t('New filter')}</button>} />
        {filtersOpen && <ul className="space-y-0.5" data-filters-list>
          {filters.map((view) => {
            const summary = filterCounts.get(view.id)
            return <li key={view.id} className="group flex min-h-10 items-center gap-2 rounded-control hover:bg-sunken dark:hover:bg-raised" data-filter-row>
              <button type="button" className="flex min-w-0 flex-1 items-center gap-2 px-2 py-2 text-start text-body" onClick={() => navigate({ view: 'view', id: view.id })}>
                <span className="flex w-5 justify-center text-faint"><ViewMark view={view} /></span>
                <span className="min-w-0 flex-1 truncate font-medium">{view.name}</span>
                {summary && (summary.ok ? <span className="text-meta text-faint">{summary.count}</span> : <span className="text-meta text-danger">{t('error')}</span>)}
              </button>
              <ViewMenu view={view} />
            </li>
          })}
          {filters.length === 0 && <li className="px-2 py-2 text-body text-faint">{t('No filters yet')}</li>}
        </ul>}
      </section>

      <section aria-labelledby="labels-heading" data-labels-section>
        <ListGroupHeader title={t('Labels')} collapsed={!labelsOpen} onToggle={() => setLabelsOpen((open) => !open)}
          actions={<button type="button" className="touch-target inline-flex items-center gap-1 rounded-control px-2 text-meta text-muted hover:bg-hover hover:text-default"
            onClick={() => { setLabelsOpen(true); setAdding(true) }} aria-label={t('Add new label')}><Icon name="plus" size="xs" />{desktop && t('New label')}</button>} />
        {labelsOpen && <>
          {adding && <NewLabelForm onDone={() => setAdding(false)} className="mb-3 max-w-xs" />}
          {source && target && (
            <div role="note" className="mb-3 flex flex-wrap items-center gap-2 rounded-control bg-warning-soft px-3 py-2 text-meta text-on-warning-soft" data-testid="duplicate-banner">
              <span className="flex-1">
                {t('{size} labels share a name. Merge “{name}” into “{name2}”?', { size: duplicates.size, name: source.name, name2: target.name })}
              </span>
              <Button variant="ghost" size="sm" className="text-meta" onClick={() => setSwapped((v) => !v)} aria-label={t('Swap which label is kept')}>{t('Swap')}</Button>
              <Button size="sm" icon="merge" className="text-meta" onClick={() => confirm.ask(mergeConfirm(source, target))}> {t('Merge…')}</Button>
            </div>
          )}
          <div className="space-y-0.5">
            {labels.map((l) => <LabelRow key={l.id} label={l} labels={labels} count={counts.get(l.id)} duplicate={duplicates.has(l.id)} route={route} drop={drop} onDragStart={start} />)}
          </div>
          {labels.length === 0 && !adding && (
            <EmptyState icon="tag" title={t('No labels yet')} body={<>{t.rich('Labels group tasks across projects. Add one to a selected task with {kbd}, or create one here.', { kbd: <Kbd hint k={keysOf('list.labels')} /> })}</>}
              control={<Button variant="primary" size="sm" icon="plus" className="text-meta" onClick={() => setAdding(true)}> {t('New label')}</Button>} />
          )}
        </>}
      </section>

      <section aria-labelledby="shared-labels-heading" data-shared-labels-section className="mt-5 border-t border-soft pt-2">
        <ListGroupHeader title={t('Shared Labels')} collapsed={!sharedOpen} onToggle={() => setSharedOpen((open) => !open)} />
        {sharedOpen && <p className="px-2 py-2 text-body text-faint">{t('Shared labels from collaborative projects will appear here.')}</p>}
      </section>
      {confirm.element}
    </PageBody>
  )
}
