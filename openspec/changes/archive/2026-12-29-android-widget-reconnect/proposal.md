## Why

A phone may stay online while its server is unavailable. The widget can store a checkmark locally and still miss the first attempt to deliver it. The user should be able to leave the phone on its home screen while the server recovers.

## What Changes

- Acknowledge a saved widget checkmark once.
- Let Android retry delivery of queued changes when its first refresh still cannot send them.

## Capabilities

### Modified Capabilities

- `android-widget-menu` — recovery of a queued checkmark on the installed Android app.

## Impact

The web worker and web background run use the existing Android bridge. No new jobs, native code, database fields or permissions are needed.
