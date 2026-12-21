# Proposal

## Why

This fork will be released as an independent open-source task manager. The current visible OpenTodo identity belongs to the upstream project and does not give the fork a distinct product name. The product name should also make the task-management purpose clear when it appears in a browser tab, app launcher, repository page or mobile store.

## What Changes

- The public product name becomes **TodoGarden**.
- The default Web and PWA identity uses TodoGarden in the page title, description, wordmark, instance-name fallback and service-worker notifications.
- The product mark becomes a task list with one completed item. It is distinct from the upstream tray mark and contains no personal name.
- The same source mark generates Web, PWA, browser extension, deployment-template, Android, iOS and brand-kit assets.
- The repository keeps the upstream-compatible package paths, API routes, environment-variable names, database format, sync protocol and URL schemes during this first branding change.
- Upstream license, copyright and attribution material remains available. Visible product copy can describe the fork as TodoGarden.

## Out of scope

- Renaming Go packages, database files, environment variables, API headers, MCP identifiers or mobile bundle identifiers.
- Changing task behavior, synchronization, Google Calendar, authentication or agent API behavior.
- Reworking the Todoist-style information architecture. That will use a separate design proposal.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `design-system`: the built-in product mark and wordmark identify TodoGarden.
- `app-shell`: the default page title, fallback app name and notification title identify TodoGarden.

## Impact

The change updates the brand source, generated assets, core Web identity and brand tests. It does not add dependencies, routes, operations, data fields or network calls.
