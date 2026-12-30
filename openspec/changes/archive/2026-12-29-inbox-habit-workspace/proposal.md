## Why

Checking off the first daily habit in a second workspace made its Today strip disappear on both phones. The completion had no workspace key. The partition placed it in the default Inbox, separate from its series.

## What Changes

- Keep a projectless series and the records it generates in the same workspace.
- Preserve the existing project and default Inbox rules.

## Capabilities

### Modified Capabilities

- `workspaces` — workspace inheritance for recurring Inbox tasks and habits.

## Impact

Web actions, server plans and vault completions. No database migration, new field, historical data rewrite or APK change.

This is a correctness fix for the existing Habits and Workspaces features. It adds no ROADMAP.md item. Changing historical records, membership, project routing or the interface is out of scope.
