## Context

The hidden WebView may load the background observer before React resolves the account. The initial signed-out effect calls stopSync and advances the local epoch. That advance precedes the edit.

## Decisions

- Record the epoch with the background widget batch when the authenticated handler starts. An earlier initialization must not cancel its delivery. Refuse to retry after the epoch changes or sync stops.
- Observe completion before counting pending operations so a concurrent commit cannot be paired with a stale empty queue. Only repeat the sync exchange.
- Keep the existing time limit, increasing delays, permanent error handling and Android acknowledgement. Never repeat a task action to flush it.

## Risks / Trade-offs

A longer outage still leaves the saved operation available for future sync. Session safety takes precedence over prompting another exchange.
