## Why

A phone can still run an older Listflow APK after its server has been updated. People need a way to find the latest stable release from Settings → About.

## What Changes

Add a Check for updates button that compares the stable GitHub release with the running server and, inside the Android app, its installed version. Offer a verified destination for the matching download and a link to the release. Do not install files or poll in the background.

## Capabilities

### New Capabilities

- `listflow-updates` — on-demand stable version lookup for the existing About section.

## Impact

This continues mobile delivery work. One signed-in, same-origin route and a Settings row. No mandatory configuration, new permissions, persistent data or op changes.
