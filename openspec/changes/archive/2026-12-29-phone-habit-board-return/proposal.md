## Why

Opening Habits from the second priority column and going back lost the selected column. On a phone with Habits enabled and nothing due, reopening Settings could also hide the only direct link to the Habits screen.

## What Changes

- Preserve the column and its vertical position for a return from the Today habit row.
- Keep Open Habits available in phone settings while enabled and use translated settings names.

## Capabilities

### Modified Capabilities

- `phone-ui` — returning from Habits and reaching it from phone settings.

## Impact

The phone page, settings and navigation tests. This is a fix for the existing phone experience, with no new ROADMAP.md item. Changing the Android binary, task model, desktop navigation or synchronization protocol is out of scope.
