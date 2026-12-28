/**
 * The group Upcoming scrolls to for a day: that day's own, else the next listed day after it.
 * Empty days are drawn for two weeks only (EMPTY_DAY_SLOTS), so the week arrows can ask for a
 * day that has no group. Null when nothing is listed from that day on.
 */
export function dayGroup(root: ParentNode | null | undefined, date: string): HTMLElement | null {
  if (!root) return null
  const own = root.querySelector<HTMLElement>(`[data-group="${date}"], [data-task-drop="day:${date}"]`)
  if (own) return own
  return [...root.querySelectorAll<HTMLElement>('[data-group]')].find((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.dataset.group!) && e.dataset.group! > date) ?? null
}
