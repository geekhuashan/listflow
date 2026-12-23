# Design

## Context

The phone list already reuses `useListScreen`, `GroupedList` and `PhoneRow`, so the
task behavior is shared with desktop. The visual mismatch comes from the phone-only
composition around those rows and from the current bottom navigation order.

## Decisions

### D1. Today is a task list

The phone header shows the page title, one date line and the existing action menu.
The task groups follow immediately. `TodayGlance`, the phone habits card, the phone
briefing and `CloseDayRow` are not rendered in the Today list. The existing task
groups still render earlier tasks and completed tasks through the shared list model.

### D2. Rows share one flat surface

Phone task rows use the canvas surface, a 48 px comfortable row height, a 44 px
compact row height and hairlines that begin after the completion control. Group
headers remain quiet text headings. Rounded task cards, glow backgrounds and large
summary surfaces are removed from the primary list path.

### D3. The mobile navigation is fixed

The phone bar has four destinations in this order, Today, Upcoming, Search and Browse.
Today and Upcoming navigate to their existing routes. Search opens the existing
command palette. Browse opens the existing projects destination, which remains the
entry point for Inbox, projects, labels and other destinations. The web bar and native
frame use the same order.

### D4. Header actions stay reachable

The drawer menu remains at the leading edge. Page actions and overflow remain at the
trailing edge. Search is removed from the page header because it is a bottom-tab
destination. No action is removed from the underlying menus.

### D5. Browse is a navigation hub

Browse opens a compact navigation hub on phones. Inbox, Today, Upcoming and Filters & Labels appear before the user's projects, and the project list remains available below them. The desktop sidebar keeps Inbox, Today, Upcoming, Filters & Labels and Reporting visible, with Completed and the less frequent destinations available from More. Existing route ids and device fold state remain stable while the visible labels follow Todoist's navigation vocabulary.

### D6. Upcoming is a task list

The Upcoming destination uses Todoist's list hierarchy on desktop and phone. Its
header carries the seven-day date strip, followed by quick add on desktop and the
dated task groups. Calendar Day, Week, Month, Quarter and Plan remain separate
destinations so calendar feeds and drag-to-reschedule behavior stay available without
changing the meaning of the main Upcoming route.

## Interface budget

The list keeps one phone header row, one title/date block and the existing add button.
It has one scroll region and exposes the same task properties already provided by
`PhoneRow`. The navigation has four primary destinations and introduces no shortcut.

## Proposal

The proposal story is `web/src/proposals/todoist-mobile-parity.stories.tsx` under the
Proposals workbench. It uses the existing task-row and navigation patterns from
`web/src/proposals/calm-mobile.stories.tsx`, with flat rows, the fixed navigation
order and the Browse hub selected here.

## Data and size impact

No entity or op schema changes. No new dependency or network call. The change removes
phone-only rendering from the Today path and has no expected increase in container
image size or runtime memory.
