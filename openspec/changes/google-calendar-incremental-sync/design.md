# Design

## Context

Each cycle reads a calendar version with `PROPFIND`, then uses a stored `sync-collection` cursor to read changed objects. The cycle currently skips the incremental read when the new calendar version key equals the previous stored version key. That optimization assumes both server responses use the same cursor namespace.

Google Calendar violates that assumption. Its `PROPFIND` `DAV:sync-token` remains in a different token namespace from the token returned by `sync-collection`. Comparing only the stored version key can therefore skip the only request that would discover a changed event.

## Decision

Keep the version optimization for servers whose version token and incremental cursor agree. When both values exist and differ, run `pull` so the incremental cursor remains authoritative for discovering object changes.

The condition is based on the two values already present on the connection and the current cycle. It does not add a provider-specific branch or change the cursor format. A server that supports `sync-collection` still receives one incremental report using its stored cursor. When that report contains no event linked by OpenTodo, the transport checks the known linked hrefs by ETag and merges any changed or removed objects while preserving the report's cursor. This covers servers such as Google that can make the cursor advance before an externally edited object appears in the report.

The fake CalDAV server gets opt-in test modes where `PROPFIND` returns a separate stable version token and where an incremental `sync-collection` response omits changed members while still advancing its cursor. The regressions change a linked event and check that the task title, due time and estimate follow it.

## Verification

- `go test ./internal/calsync -run 'TestEventMovedInCalendarMovesTask|TestEventMovedWithSeparateVersionAndSyncTokens' -count=1`
- `go test ./internal/calsync -count=1`
- `make web`
- `go build ./...`
- `make check`
