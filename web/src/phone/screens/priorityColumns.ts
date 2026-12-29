import type { ListGroup } from '../../lib/listGroups'
import { customPriorityName } from '../../lib/priority'

/** The priority board includes overdue work in its own priority. Keep the original
 * row objects (especially their dates) and leave the list's grouping untouched. */
export function priorityColumns(groups: ListGroup[], today: boolean): ListGroup[] {
  const buckets = new Map<number, ListGroup>()
  const rest: ListGroup[] = []
  let start: number | undefined
  const column = (n: number, original?: ListGroup) => {
    let group = buckets.get(n)
    if (!group) {
      group = { ...original, key: (today ? 'day:p' : 'p') + n, heading: customPriorityName(n) || `P${n}`, rows: [] }
      buckets.set(n, group)
    }
    return group
  }
  for (const g of groups) {
    const priority = (today ? /^day:p([1-4])$/ : /^p([1-4])$/).exec(g.key)
    if (today && g.key === 'earlier') {
      start ??= rest.length
      let parent: ListGroup | undefined
      for (const row of g.rows) {
        const level = row.task.priority
        if (!parent || row.depth === 0) parent = column(level === 1 || level === 2 || level === 3 ? level : 4)
        parent.rows.push(row)
      }
    } else if (priority) {
      start ??= rest.length
      const group = column(Number(priority[1]), g)
      group.rows.push(...g.rows)
    } else {
      rest.push(g)
    }
  }
  if (start === undefined) return groups
  rest.splice(start, 0, ...[1, 2, 3, 4].flatMap(n => buckets.get(n) ?? []))
  return rest
}
