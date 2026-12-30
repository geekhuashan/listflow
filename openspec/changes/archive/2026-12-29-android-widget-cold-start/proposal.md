## Why

After a cold Android start, a checkmark stayed queued until the app was opened even though the sync service recovered within the background window. Starting the page and authenticating it can occur in either order.

## What Changes

- Tie the temporary HTTP retry to the session that wrote the widget edit.
- Keep retries bounded and stop on a later session change.

## Capabilities

### New Capabilities

### Modified Capabilities
- `android-widget-menu` covers initialization before a widget write and sign-out afterwards.

## Impact

Web background handling and its regression tests. No Android binary, API, schema or permission change.
