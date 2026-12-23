# Proposal

## Why

The current phone list still combines the task list with the earlier Calm/TodoGarden
presentation. Its summary cards, habits row, briefing block and floating navigation
make Today read like a dashboard. The target is the focused mobile task list used by
Todoist, where the date and task rows are the primary content and navigation stays
available at the bottom.

## What Changes

- Today and the other phone task lists use a plain task-list surface with a compact
  title, date line, grouped rows and the existing task actions.
- Remove the phone-only TodayGlance cards, habits card, Today briefing block and
  Close the day row from the primary Today path. Their underlying features remain
  reachable from their existing menus and destinations.
- Set the phone navigation order to Today, Upcoming, Search and Browse. Inbox and
  projects remain reachable from Browse and the drawer.
- Keep the existing list model, task completion, selection, drag, swipe, row menu,
  calendar-event rendering and task detail routes.
- Make Browse a navigation hub on phones, and align the desktop sidebar vocabulary
  with Todoist while preserving the existing route and fold-state ids.
- Make the web phone chrome and the native frame consume the same navigation model.

Out of scope are task data, sync, Google Calendar behavior, new task operations, and
a new mobile API.

This advances the ROADMAP item "Shells that feel native" and the existing phone UI
parity work.

## Capabilities

### Modified Capabilities

- `phone-ui` keeps all existing task-list behavior while adopting the Todoist-style
  mobile hierarchy and navigation.

## Impact

The change touches the phone list header, phone navigation, row surface styles, the
native frame contract and the mobile visual proposal. It adds no dependency, server
route, sync operation or environment variable.
