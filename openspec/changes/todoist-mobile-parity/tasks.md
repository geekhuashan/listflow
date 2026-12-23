# Tasks

## 1. Phone list hierarchy

- [x] 1.1 Remove the Today-only dashboard surfaces from `PhoneList` and keep the
  shared task groups and existing task actions. Verify with the phone list tests and
  a 390 px preview.
- [x] 1.2 Make the phone header show only the title and date line for Today and
  Upcoming, while retaining menus and actions. Verify with the header and list-part
  tests.
- [x] 1.3 Remove rounded row cards and glow styling from the phone task list. Verify
  at 360 px, 390 px and in dark mode.
- [x] 1.4 Make the desktop Upcoming destination use the same Todoist-style grouped
  task list as the phone, with Calendar modes remaining separate destinations. Verify
  at 1517 px and 390 px in light and dark mode.

## 2. Navigation parity

- [x] 2.1 Set the web and tablet navigation to Today, Upcoming, Search and Browse.
  Verify with `web/src/app/tabBar.test.tsx`.
- [ ] 2.2 Update the native frame contract and iOS/Android tab bars to the same order.
  Verify the native contract tests and the platform builds.
- [x] 2.3 Keep Inbox in the phone drawer, move secondary destinations into More,
  and use Todoist-style visible names for Favorites, My Projects and Filters & Labels.
  Verify with the sidebar and phone drawer tests.
- [x] 2.4 Make Browse a compact navigation hub before the project list.
  Verify with the phone Projects tests and a 390 px preview.

## 3. Verification

- [x] 3.1 Add the Todoist-style proposal story and design decision record.
- [ ] 3.2 Run the affected tests, `npm run build` in `web/`, `make shots` at 390 px
  in light and dark, and `make layout-check`.
- [ ] 3.3 Run `make check` before marking the change complete.

## 4. Desktop Todoist shell parity

- [x] 4.1 Match the desktop sidebar width and primary navigation rhythm, including
  Completed, the notification control and the Listflow integration entries.
- [x] 4.2 Match the Today header placement and keep the filter control visible beside
  Display and More.
- [ ] 4.3 Verify the shell at 1280 px and 1517 px in light and dark mode after the
  next production build.
