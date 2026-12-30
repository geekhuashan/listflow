## Context

The workspace partition reads a task's project, parent and own workspace. An Inbox series may have only the third. A completion advances its due date, so Today needs the record to keep showing the check-in.

## Goals / Non-Goals

Keep generated records with the series at creation time. Preserve the current partition rules and existing data.

## Decisions

Copy a nonempty workspace key on projectless series in the client, sync planner and vault writer. Use the series as the source even during a workspace switch. Copying the active workspace could move an offline action. Looking up a parent series while rendering would leave the server and other clients inconsistent.

## Risks / Trade-offs

The key is an existing field written by the normal operation batch. No schema change, new dependency, extra network request or new permission. Old records stay untouched. A project continues to decide the workspace even when a series retained an earlier Inbox key.
