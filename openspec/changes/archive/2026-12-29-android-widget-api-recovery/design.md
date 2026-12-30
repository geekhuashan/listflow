## Context

When the server answers the document request, Android does not schedule the separate connected refresh reserved for a local page. A temporary gateway or service error may still prevent delivery.

## Decisions

- Mark temporary HTTP failures on the existing sync snapshot. Keep the error state and normal foreground behavior.
- Let the same background page request another sync after increasing delays within its current 45 second deadline. Only an Android widget that already saved the action and still has pending edits qualifies.
- Never reopen the completion URL. Stop when the queue drains, the account changes, the session ends, or the deadline passes. A later ordinary sync can send anything still pending.

## Verification

Use a disposable test server that accepts page requests but returns HTTP 503 to sync requests. Verify that the second client receives one completion after service recovers while the first stays on the home screen.
