## Context

Android launchers cache RemoteViews, collection adapters and click intents independently. Each instance already owns a local selection. Android only renders snapshots published by the app.

## Decisions

Use the stored per-widget choice for rendering and picker selection, with the original provider as fallback. Apply a change to the chosen instance. Make the whole title a stable target, including after picking a collection. Separate the normal application launch from deep links, menus and capture. Use the existing Listflow launcher image in the fixed header row, following the owner's placement, with a labeled tap area. On the short Quick Add widget the launcher target sits beside the separate capture action.

## Risks and testing

Check the signed APK over an existing installation on a launcher with two widgets, distinct rows, offline refresh, process restart and dark mode. Exercise locked and empty publications with Android tests. No additional dependencies, server image changes, synced fields or op migrations.

## Launcher compatibility

The previous signed app showed a count of three alongside two old Inbox rows after a new task synced while a project was displayed. Reusing a per-source service binding let the launcher reuse the old collection. On Android 12 and newer ship all published rows and header together as one RemoteViews update. On older versions use a single persistent adapter per widget that reads the current selection on each change. Use one layout and the same selection rules for the Today, Inbox, Upcoming and Project providers. Only the default and initial configuration depend on the provider. Keep the existing local keys for upgrades.

A widget may load another document before Quick Add sends its closing event. The native frame survives this navigation. Each page reports its initial overlay state, including an uncovered page, then reports changes. The launcher also retains explicit color filters when it reuses a widget. Separate layout identifiers for System and explicit themes refer to the same XML so a theme change clears any cached overrides.

The narrow list header puts its three actions below the picker to preserve complete Inbox labels in English and Chinese with room for task counts. When a three-column widget has less than 140 dp of height, the actions stay beside the picker to leave room for a task. Its count remains in the accessible name.
