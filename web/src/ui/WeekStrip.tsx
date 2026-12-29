// Upcoming's seven-day strip, shared by the desktop and phone task lists. A day
// can be selected, receives a dragged task (not a past day), and scrolls to its group when it has
// tasks in the current view.
import { useEffect, useRef, useState } from 'react'
import { addDaysISO, currentDateTime, formatDateParts, formatDayNumber, weekDays, weekStartOf } from '../lib/dates'
import { t } from '../lib/i18n'
import { Button, IconButton } from './Button'

export function WeekStrip({ today, counts, onDay, desktop = false }: { today: string; counts: ReadonlyMap<string, number>; onDay: (date: string) => void; desktop?: boolean }) {
  const currentWeek = weekStartOf(today, currentDateTime())
  const navigating = useRef(false)
  const [emptyDay, setEmptyDay] = useState<string>()
  const bar = useRef<HTMLDivElement>(null)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const [week, setWeek] = useState(currentWeek)
  const [picked, setPicked] = useState(today)
  useEffect(() => {
    setWeek(currentWeek)
    setPicked(today)
  }, [currentWeek, today])
  // Follow the first visible date while the list moves. A selection in
  // the strip itself never scrolls the list a second time.
  useEffect(() => {
    const root = bar.current?.closest('[data-phone-list="upcoming"]')
    if (desktop || !root) return
    let tick = 0
    // Smooth scrolling may stop short of the chosen date at the end of
    // the list. Ignore intermediate dates until the scroll settles.
    const resume = () => { navigating.current = false }
    const follow = () => {
      if (tick) return
      tick = requestAnimationFrame(() => {
        tick = 0
        if (navigating.current) return
        const edge = (bar.current?.getBoundingClientRect().bottom ?? 0) + 1
        const groups = root.querySelectorAll<HTMLElement>('[data-group]')
        for (const group of groups) {
          const date = group.dataset.group
          if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today) continue
          const rect = group.getBoundingClientRect()
          if (rect.bottom <= edge) continue
          const next = rect.top > edge + 48 ? today : date
          setEmptyDay(undefined)
          setWeek(weekStartOf(next, currentDateTime()))
          setPicked(next)
          return
        }
      })
    }
    const scroll = (event: Event) => {
      if (!navigating.current && event.target instanceof Node && event.target.contains(root)) follow()
    }
    const events = ['scrollend', 'wheel', 'touchstart', 'keydown', 'pointerdown']
    for (const name of events) document.addEventListener(name, resume, { capture: true, passive: true })
    document.addEventListener('scroll', scroll, true)
    return () => {
      for (const name of events) document.removeEventListener(name, resume, true)
      document.removeEventListener('scroll', scroll, true)
      if (tick) cancelAnimationFrame(tick)
    }
  }, [desktop, today])
  const days = weekDays(week, currentDateTime())
  const jump = (date: string) => {
    navigating.current = true
    setEmptyDay(undefined)
    onDay(date)
  }
  const empty = !desktop && picked === emptyDay && picked !== today && !(counts.get(picked) ?? 0)
  const moveWeek = (offset: number) => {
    const next = addDaysISO(week, offset * 7)
    setWeek(next)
    setPicked(next === currentWeek ? today : next)
    jump(next === currentWeek ? today : next)
  }
  return (
    <div ref={bar} data-week-sticky data-week-strip-mode={desktop ? 'desktop' : 'phone'} className={desktop
      ? 'border-b border-soft bg-surface pb-0 pt-0'
      : 'sticky top-12 z-1 -mx-4 mb-3 border-b border-soft bg-canvas px-4 pb-2 pt-0'}>
      <div className="flex items-center justify-between gap-2" data-week-navigation>
        <Button variant="ghost" size="sm" className="font-semibold" data-week-month>{formatDateParts(week, { month: 'long', year: 'numeric' })}</Button>
        <div className="flex items-center gap-1">
          <IconButton icon="chevron-left" size="sm" label={t('Previous week')} disabled={week === currentWeek} onClick={() => moveWeek(-1)} />
          <Button variant="ghost" size="sm" onClick={() => { setWeek(currentWeek); setPicked(today); jump(today) }}>{t('Today')}</Button>
          <IconButton icon="chevron-right" size="sm" label={t('Next week')} onClick={() => moveWeek(1)} />
        </div>
      </div>
      <ol onTouchStart={e => {
        swipe.current = desktop || e.touches.length !== 1 ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY }
      }} onTouchCancel={() => { swipe.current = null }} onTouchEnd={e => {
        const start = swipe.current
        swipe.current = null
        if (!start || e.touches.length) return
        const dx = e.changedTouches[0].clientX - start.x
        const dy = e.changedTouches[0].clientY - start.y
        if (Math.abs(dx) < 46 || Math.abs(dx) < Math.abs(dy) * 1.5) return
        const next = (dx < 0) !== (getComputedStyle(e.currentTarget).direction === 'rtl')
        if (next || week !== currentWeek) moveWeek(next ? 1 : -1)
      }} aria-label={t('Next seven days')} data-week-strip className={desktop ? 'mt-2 flex justify-between gap-1 pb-2' : 'flex justify-between'}>
        {days.map((date) => {
          const n = counts.get(date) ?? 0
          const on = date === picked || (desktop && date === today && picked === null)
          return (
            <li key={date} className={desktop ? 'min-w-0 flex-1' : 'min-w-0'}>
              <button type="button" onClick={() => { setPicked(date); if (n || date === today) jump(date); else setEmptyDay(date) }} aria-pressed={on} data-week-day={date} data-task-drop={date < today ? undefined : `day:${date}`} data-picked={on || undefined}
                className={desktop
                  ? 'group flex w-full min-w-0 flex-col items-center gap-1 rounded-control px-1.5 py-1 focus-visible:outline-2 focus-visible:outline-focus data-drop-active:bg-accent-soft data-drop-active:ring-2 data-drop-active:ring-accent'
                  : 'group flex w-11 flex-col items-center gap-1 rounded-control py-0.5 focus-visible:outline-2 focus-visible:outline-focus data-drop-active:bg-accent-soft data-drop-active:ring-2 data-drop-active:ring-accent'}>
                {desktop ? (
                  <span className={`flex h-6 items-center justify-center gap-1.5 whitespace-nowrap rounded-control px-2 text-meta transition-colors duration-(--duration-ui) ${on ? 'font-semibold text-strong' : 'text-muted'}`}>
                    <span>{formatDateParts(date, { weekday: 'short' })}</span>
                    <span className={`inline-flex min-w-5 items-center justify-center rounded-chip px-1 tabular-nums ${date === today ? 'bg-accent text-on-accent' : ''}`}>{formatDayNumber(date)}</span>
                  </span>
                ) : (
                  <>
                  <span data-week-label className="text-muted">{formatDateParts(date, { weekday: 'narrow' })}</span>
                  <span className={`flex size-7 items-center justify-center rounded-full text-meta tabular-nums transition-colors duration-(--duration-ui) ${on ? 'bg-accent text-on-accent' : 'text-muted'}`}>{formatDayNumber(date)}</span>
                  {n > 0 && <span data-week-dot aria-hidden="true" />}
                  </>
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
