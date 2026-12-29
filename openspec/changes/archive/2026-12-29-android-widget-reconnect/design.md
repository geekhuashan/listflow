## Context

Android 1.26.16 persists a tick from an offline copy and enqueues a connected refresh of the root page. A cached page can hide a server outage even after that refresh starts.

## Decisions

1. Let the widget use its offline copy when a network request fails or the server is temporarily unavailable. Never use an unchecked response as the document.
2. On an Android background refresh with no action, check the outbox after publishers settle. Report an unfinished run if operations remain. Only a widget-bound refresh uses this signal for a bounded retry. Android still controls the retry limit and the account binding.
3. Keep storage acknowledgement separate from delivery. A saved completion must not be replayed to flush the queue, especially for repeating tasks.

## Verification

Test empty, pending and drained outboxes, saved completions and other shells. Hold the server offline beyond the initial reconnect delay and verify a single completion on the second client without reopening the first.
