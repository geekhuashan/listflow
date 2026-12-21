# Keep calendar incremental sync polling when cursors use different versions

## Why

Google Calendar exposes a WebDAV calendar version token from `PROPFIND` that is different from the token returned by `sync-collection`. OpenTodo 1.25.1 stores both values, then uses the `PROPFIND` token to decide whether it can skip the incremental read. After the first cycle, the values remain different, so a changed Google event can be left unread indefinitely even though `Sync now` succeeds. Google can also advance its incremental cursor without listing an event changed through another Calendar API, so linked events need an ETag check when the incremental response contains no linked event.

## What Changes

- Run the incremental read when the calendar version token and the stored incremental cursor differ, even when the stored calendar version key itself has not changed.
- Check the ETags of known linked events when an incremental response contains no linked event, while preserving the response cursor.
- Add a regression test that changes an event on a CalDAV server with separate calendar-version and sync-collection tokens, then verifies the task follows the event.

## Capabilities

### Modified Capabilities

- `calendar-sync`: a connection with an incremental cursor reads changes when the server's calendar version token and incremental cursor are different.

## Impact

- `internal/calsync/cycle.go` gains the additional pull condition.
- `internal/calsync/calsynctest/server.go` gains a test-only separate version-token mode.
- `internal/calsync/cycle_test.go` covers the regression.
- No data migration or configuration change is required.
