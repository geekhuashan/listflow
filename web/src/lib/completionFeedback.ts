// The same local claim for a tap in the app and the Android widget's background
// WebView. Only the two completion paths call it, never a task observer or sync.
import { logicalDay } from './dates'
import { db, getMeta, localEpoch, setMeta } from './db'
import { currentUserId } from './sharing'
import { countedTasks } from './statsCounted'
import { descendants } from './tree'

const FIVE = 5
const KEY = 'completionFive'

// Capture the account and time before a write, even when the list animates
// first. The UI never needs access to the local database or its session keys.
export function completionGesture(ids: readonly string[], now = Date.now()) {
  const epoch = localEpoch()
  return {
    now,
    current: () => epoch === localEpoch(),
    claim: () => claimDailyFive(ids, now, epoch),
  }
}

/**
 * Did this write take today's Statistics count past the fifth task? Look only
 * at indexed completions up to this action. A late read after a second quick
 * tap cannot steal its celebration. The marker and the read are atomic across
 * windows. No mutation, toast or retry ever depends on this cosmetic state.
 */
async function claimDailyFive(selected: readonly string[], at: number, epoch: number): Promise<boolean> {
  if (epoch !== localEpoch()) return false
  const day = logicalDay(at)
  return db.transaction('rw', db.meta, db.tasks, db.projects, db.memberships, async () => {
    const me = await currentUserId()
    const last = await getMeta<{ day: string; me: string | null } | null>(KEY, null)
    if (last?.day === day && last.me === me) return false

    // Start at local midnight and let logicalDay handle a later day start and DST.
    const start = new Date(`${day}T00:00:00`).getTime()
    const rows = await db.tasks.where('completed_at').between(start, at, true, true).toArray()
    if (rows.length < FIVE) return false
    const tasks = rows.filter(x => x.completed_at !== null && logicalDay(x.completed_at) === day)
    const ids = [...new Set(tasks.flatMap(x => x.project_id ? [x.project_id] : []))]
    const projects = (await db.projects.bulkGet(ids)).filter(x => x !== undefined)
    const shared = new Set((await db.memberships.bulkGet(ids)).flatMap(m => m ? [m.projectId] : []))
    const done = countedTasks({ tasks, projects, me, shared })
    if (done.length < FIVE || epoch !== localEpoch()) return false

    // Group the selection and any rolled occurrences under one virtual root.
    // A parent may complete descendants with it, but an unrelated task from
    // sync can share the same millisecond without being part of this gesture.
    const targets = new Set(selected)
    const added = descendants('', tasks.filter(x => x.completed_at === at), {
      parentId: x => targets.has(x.id) || (x.series_id && targets.has(x.series_id)) ? '' : x.parent_id || null,
    })
    if (done.filter(x => !added.has(x.id)).length >= FIVE) return false
    await setMeta(KEY, { day, me })
    return true
  }).catch(() => false)
}
