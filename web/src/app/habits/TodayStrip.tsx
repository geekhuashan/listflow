// Shared habit selection helpers used by the Habits screen and the native shell
// surface. The phone Today strip was removed from the primary list so these rules
// stay available without keeping an unused Today component in the bundle.
import { continuedIds, habitRowsOf, habitTarget, isGraduated, isOpenHabit, threadDays } from '../../lib/habits'
import type { Task } from '../../lib/types'

export interface StripHabit { task: Task; kept: boolean }

const PART_ORDER = (x: Task) => (x.day_part === 'morning' ? 0 : x.day_part === 'afternoon' ? 1 : x.evening ? 2 : 3)
const STACKED_REM = 4.5
const GAP_REM = 0.5
const MORE_REM = 2.75
const STACK_BELOW_REM = 30

/** The strip's habits (D3): due today or earlier and open, or kept today, a met target habit left out; in part-of-the-day order, then time and title. */
export function stripHabits(tasks: readonly Task[], today: string): StripHabit[] {
  const rowsOf = habitRowsOf(tasks)
  const continued = continuedIds(tasks)
  const out: StripHabit[] = []
  for (const x of tasks) {
    if (!isOpenHabit(x) || isGraduated(x) || continued.has(x.id) || !x.due) continue
    const last = threadDays(x, rowsOf(x), today).at(-1)
    const kept = last?.state === 'done' || last?.state === 'tiny'
    // A target habit whose period is met rests until the next one (habit-targets D1).
    if (!kept && habitTarget(x) && last?.state === 'rest') continue
    if (kept || x.due.date <= today) out.push({ task: x, kept })
  }
  return out.sort((a, b) => PART_ORDER(a.task) - PART_ORDER(b.task) || (a.task.due?.time ?? '99').localeCompare(b.task.due?.time ?? '99') || a.task.title.localeCompare(b.task.title))
}

/**
 * The row at a list width in px (D3): whether the cards stack, and if so how many
 * columns they share and how many habits show. When they don't all fit, the shown ones
 * leave room for a narrow "+N" cell at the end, and at least one habit always shows.
 * Wide cards fit their content and wrap onto more rows, so every habit shows (#2682).
 */
/** @internal */
export function stripGrid(width: number, rem: number, count: number): { cols: number; shown: number; stacked: boolean } {
  const stacked = width < STACK_BELOW_REM * rem
  if (!stacked) return { cols: 0, shown: count, stacked }
  const step = (STACKED_REM + GAP_REM) * rem
  const cols = Math.max(1, Math.floor((width + GAP_REM * rem) / step))
  if (count <= cols) return { cols, shown: count, stacked }
  const shown = Math.max(1, Math.floor((width - MORE_REM * rem) / step))
  return { cols: shown, shown, stacked }
}
