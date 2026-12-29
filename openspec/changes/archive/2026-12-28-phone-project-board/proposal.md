## Why

The project board on a phone repeats the project path and column name above the cards. A pager, a floating task button and an extra form crowd out the actual work. This advances the mobile-native-feel roadmap item using the owner's selected portrait board layout.

## What Changes

- Give the project title and navigation a single row. Center the active column, show the edge of its neighbours and put navigation and section creation below the cards.
- Bring the completion ring, task title and optional facts closer together. Keep a full-width task action even in an empty section.
- Restore access to project templates, archived projects and help from the project group in Browse. Honour the documented opt-in for card notes.
- Preserve the desktop board, list, calendar, task operations, permissions, offline editing and native navigation. Changes to data, authentication, widget code and external services are out of scope.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sections-and-boards` updates the phone layout, column navigation and creation controls.

## Impact

The web client and its phone WebViews share this change. No new dependencies, environment variables, migrations or API calls are required.
