## Context

The phone Today board remounts after a visit to Habits. Task pages save the selected column but the Today habit row is a navigation button outside the columns. On an empty account there is also no Today row to enter Habits.

## Decisions

Reuse board measurement, grouped-column matching and restoration. Track a separate, transient return from the phone row. A back navigation can restore a column without selecting any task. Discard the position on unrelated navigation and session reset. Preserve desktop guidance and the existing feature permission checks. Use the current language catalogue for the mobile menu and the existing Open Habits action on phones.

## Impact and risks

There is no new screen, pattern, dependency, synced field or database operation. A missing column or changed grouping falls back to the list's normal position. Repeat visits from other routes must not restore an earlier position.
