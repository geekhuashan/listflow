## ADDED Requirements

### Requirement: Return from the phone Today habit row

When Habits opens from a Today board, both the page Back control and the system Back action SHALL restore the same column and its vertical scroll position if the same grouping and column still exist. A different navigation SHALL discard that return. This local navigation works offline, changes no synced fields and leaves other devices' positions alone.

#### Scenario: Return to a later column

- **WHEN** a person on the second Today priority column opens Habits and goes back while both columns are present
- **THEN** the second column and its page indicator remain selected, with the original vertical scroll position

#### Scenario: Leave through another destination

- **WHEN** a person opens Habits, goes to the Inbox and later opens Today
- **THEN** the visit to Habits does not move the new board

### Requirement: Phone entry to an enabled Habits page

The phone settings menu SHALL use translated labels in supported languages. The enabled Habits setting SHALL link to the Habits screen on each visit, even when nothing is due. Following the link works offline and SHALL leave all synchronized preferences and tasks unchanged.

#### Scenario: No habits due

- **WHEN** a user with Habits enabled and no habits due opens the phone feature settings again
- **THEN** Open Habits is available without changing a switch and there is no instruction to use a desktop sidebar
