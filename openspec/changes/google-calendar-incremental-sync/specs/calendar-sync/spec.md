## MODIFIED Requirements

### Requirement: Calendar changes come back to the task
For the events it wrote, the server SHALL read changes from the target calendar every 5 minutes and about 20 seconds after the user's own task changes, using `sync-collection` with a sync token where the server supports it and an ETag listing otherwise. When a connection has a stored incremental cursor, the server SHALL run the incremental calendar read when the current calendar version token and the stored incremental cursor are both present and differ, even if the stored calendar version key is unchanged. If an incremental response contains no event linked by OpenTodo, the transport SHALL compare the ETags of the known linked events and apply any changed or removed event while preserving the `sync-collection` cursor. A new start, end or all-day state SHALL become the task's due (a timed event's length its estimate); a new title SHALL become the task's title; a deleted event SHALL leave the task without a due date and SHALL never delete or complete it. Every change SHALL be an op applied through the op log with device `calsync:<connection-id>`, so devices converge on it with their next sync like with any other device's edit. Events the server did not write SHALL never change and SHALL never become tasks. No answer the server reads SHALL exceed 4 MB: when the listing of changes would, the server SHALL read back only the events it wrote, by `calendar-multiget` in batches of at most 50, treat an event the calendar no longer has as deleted and a new ETag as a change, and continue from the calendar's current sync token; changed events SHALL be read back in batches of at most 50, a batch whose answer is over 4 MB halved until it fits. Only a single event over 4 MB SHALL stop the cycle with `too_large`.

#### Scenario: Event moved
- **WHEN** the user drags the event of a task from 09:00 to 14:00 the next day in their calendar app
- **THEN** after the next cycle the task is due the next day at 14:00, its history names calendar sync, and the user's devices show it after syncing

#### Scenario: Event made longer
- **WHEN** the user stretches a 30-minute event to 90 minutes
- **THEN** the task's estimate becomes 90 minutes

#### Scenario: Event deleted
- **WHEN** the user deletes the event of a task in the calendar
- **THEN** the task stays open without a due date and no event is written for it again

#### Scenario: A server without sync tokens
- **WHEN** the calendar server supports no `sync-collection`
- **THEN** changes are found from the ETag listing with the same results

#### Scenario: A calendar too large to list at once
- **WHEN** the target calendar holds so many events that listing them takes more than 4 MB, and the user moved one task's event and deleted another's
- **THEN** the cycle completes without `too_large`, the first task follows its event, the second stays open without a due date, and no answer read was over 4 MB
