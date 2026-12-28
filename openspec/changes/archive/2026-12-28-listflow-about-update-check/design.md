## Context

The native app uses the self-hosted Settings page. A web app runs with a same-origin connection policy. The server can check the public Listflow repository without disclosing the phone's session or address.

## Decisions

Reuse SettingRow, Button and LinkButton in the existing About section (Settings are rows, docs/design-patterns.md). Keep the current Settings navigation and show results below the control, full width. The workbench stories Proposals/listflow-about-update-check / A · Centred mark and B · Compact header compare two arrangements of the same brand, versions, update action and links. The button triggers an authenticated POST. The server uses internal/outbound with a fixed GitHub destination, no redirects or credentials, a short timeout and a bounded response. Cache a successful result briefly in memory. Use the project's semantic version comparison and build download paths from validated version digits at the known repository. Treat Play builds separately. Offer a release link on failure. Downloads are always user initiated.

## Presentation

Retain the existing Settings section and the order of the version rows, check, native channel, and support actions. The Listflow mark and wordmark identify the app. Align the version values at the end of each row and use equal tap targets for Help, Feedback and GitHub. A status region announces the result. When following the system theme, the native bars use the current canvas even when no extra theme is installed.

## Risks

Offline access, GitHub rate limits, missing APK assets, unknown versions and server/app mismatches must not imply a device is current. No telemetry, new dependencies, shared preferences, changes to sync or third-party traffic at page load.
