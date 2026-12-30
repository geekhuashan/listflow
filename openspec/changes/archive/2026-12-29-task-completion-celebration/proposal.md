## Why

The phone loses the tick as the task leaves a card, and the Android home screen simply removes the row. Give a clear response where the person taps. Let finishing five tasks in a day feel different without interrupting the next task.

## What Changes

- Extend the completion check and the existing Undo offer in the app.
- Draw a short tick in the tapped Android list widget. Celebrate the fifth task of a logical day once on the surface where it happens.
- Respect motion preferences, the app's statistics and the local-first queue.
- Follow a stored but undelivered tick with a connected outbox flush, including when the foreground WebView is asleep.

## Capabilities

### Modified Capabilities
- `task-list-presentation` — local completion feedback
- `native-shells` — Android list widget feedback
- `offline-first-sync` — timely recovery of a stored widget edit

## Impact

Advances `mobile-native-feel` in ROADMAP.md. No new screen, settings, sound, remote service, notifications, task fields, account-wide ceremony state or iOS widget changes. The callback is optional so existing installed clients and servers keep working.
