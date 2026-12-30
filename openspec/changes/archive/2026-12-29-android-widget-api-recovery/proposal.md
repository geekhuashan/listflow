## Why

Android can load the widget page while the sync API is restarting. The existing APK then ends the background run as soon as a checkmark is stored on the phone. The other devices have to wait for the next scheduled sync.

## What Changes

- Give the running Android widget page time to send the queued edit after a temporary server error.
- Keep actions acknowledged once and leave the existing sync queue intact on timeout.

## Capabilities

### Modified Capabilities

- `android-widget-menu` — delivery while only the sync API is unavailable.

## Impact

Web background runs and the sync status they read. No new endpoint, database field, credential or Android build.
