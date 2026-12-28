// Upcoming's seven-day strip, shared by the desktop and phone task lists. A day
// can be selected, receives a dragged task (not a past day), and scrolls to its group when it has
// tasks in the current view.
import { useEffect, useState } from 'react'
import { addDaysISO, currentDateTime, formatDateParts, weekDays, weekStartOf } from '../lib/dates'
import { t } from '../lib/i18n'
import { Button, IconButton } from './Button'

export function WeekStrip({ today, counts, onDay, desktop = false }: { today: string; counts: ReadonlyMap<string, number>; onDay: (date: string) => void; desktop?: boolean }) {
  const currentWeek = weekStartOf(today, currentDateTime())
  const [week, setWeek] = useState(currentWeek)
  const [picked, setPicked] = useState(today)
  useEffect(() => {
    setWeek(currentWeek)
    setPicked(today)
  }, [currentWeek, today])
  const days = weekDays(week, currentDateTime())
  const empty = !desktop && picked !== today && !(counts.get(picked) ?? 0)
  const moveWeek = (offset: number) => {
    const next = addDaysISO(week, offset * 7)
    setWeek(next)
    setPicked(next === currentWeek ? today : next)
    onDay(next === currentWeek ? today : next)
  }
  return (
    <div data-week-sticky data-week-strip-mode={desktop ? 'desktop' : 'phone'} className={desktop
      ? 'border-b border-soft bg-surface pb-0 pt-0'
      : 'sticky top-12 z-1 -mx-4 mb-3 border-b border-soft bg-canvas px-4 pb-2 pt-0'}>
      <div className="flex items-center justify-between gap-2" data-week-navigation>
        <Button variant="ghost" size="sm" className="font-semibold" data-week-month>{formatDateParts(week, { month: 'long', year: 'numeric' })}</Button>
        <div className="flex items-center gap-1">
          <IconButton icon="chevron-left" size="sm" label={t('Previous week')} disabled={week === currentWeek} onClick={() => moveWeek(-1)} />
          <Button variant="ghost" size="sm" onClick={() => { setWeek(currentWeek); setPicked(today); onDay(today) }}>{t('Today')}</Button>
          <IconButton icon="chevron-right" size="sm" label={t('Next week')} onClick={() => moveWeek(1)} />
        </div>
      </div>
      <ol aria-label={t('Week')} data-week-strip className={desktop ? 'mt-2 flex justify-between gap-1 pb-2' : 'flex justify-between'}>
        {days.map((date) => {
          const n = counts.get(date) ?? 0
          const on = date === picked || (desktop && date === today && picked === null)
          return (
            <li key={date} className={desktop ? 'min-w-0 flex-1' : 'min-w-0'}>
              <button type="button" onClick={() => { setPicked(date); if (n) onDay(date) }} aria-pressed={on} data-week-day={date} data-task-drop={date < today ? undefined : `day:${date}`} data-picked={on || undefined}
                className={desktop
                  ? 'group flex w-full min-w-0 flex-col items-center gap-1 rounded-control px-1.5 py-1 focus-visible:outline-2 focus-visible:outline-focus data-drop-active:bg-accent-soft data-drop-active:ring-2 data-drop-active:ring-accent'
                  : 'group flex w-11 flex-col items-center gap-1 rounded-control py-0.5 focus-visible:outline-2 focus-visible:outline-focus data-drop-active:bg-accent-soft data-drop-active:ring-2 data-drop-active:ring-accent'}>
                {desktop ? (
                  <span className={`flex h-6 items-center justify-center gap-1.5 whitespace-nowrap rounded-control px-2 text-meta transition-colors duration-(--duration-ui) ${on ? 'font-semibold text-strong' : 'text-muted'}`}>
                    <span>{formatDateParts(date, { weekday: 'short' })}</span>
                    <span className={`inline-flex min-w-5 items-center justify-center rounded-chip px-1 tabular-nums ${date === today ? 'bg-accent text-on-accent' : ''}`}>{formatDateParts(date, { day: 'numeric' })}</span>
                  </span>
                ) : (
                  <span className={`flex size-7 items-center justify-center rounded-full text-meta tabular-nums transition-colors duration-(--duration-ui) ${on ? 'bg-accent text-on-accent' : 'text-muted'}`}>{formatDateParts(date, { day: 'numeric' })}</span>
                )}
                {n > 0 && <span className="sr-only">{`, ${t('{n, plural, one {# task} other {# tasks}}', { n })}`}</span>}
              </button>
            </li>
          )
        })}
      </ol>
      {empty && <p role="status" data-week-empty className="px-1 pt-2 text-prose text-faint">{t('Nothing planned')}</p>}
    </div>
  )
}
