# Modified requirements for calendar-sync

## Requirement: Calendar changes come back when cursor namespaces differ

For a connection that has a stored incremental cursor, the server SHALL run the incremental calendar read when the current calendar version token and the stored incremental cursor are both present and differ, even if the stored calendar version key is unchanged. The read SHALL use the stored cursor with `sync-collection` and SHALL preserve the existing task update, conflict and cursor handling.

### Scenario: Google-style separate cursors

- **WHEN** a calendar's `PROPFIND` version token stays in one namespace, its `sync-collection` cursor is stored in another namespace, and the user changes a linked event
- **THEN** the next cycle SHALL run `sync-collection`, read the changed event and apply its title, start, end and duration to the linked task

For an incremental response that contains no event linked by OpenTodo, the transport SHALL compare the ETags of the known linked events and apply any changed or removed event while preserving the `sync-collection` cursor.
