# The native quick-add sheet says where the task goes

## Why

On iPhone the sheet's restyle dropped the chips' ×, so a word read as a date by mistake cannot be kept as text, and a repeat or a label is only a tint. Over Upcoming a task without a date is saved for tomorrow, and over a project in that project, and neither sheet says so. After Undo a completed row returns with its check still filled until the app restarts.

## What Changes

- iPhone: every recognised part has a chip with a × in the one row of chips.
- Android and iPhone: the date and project chips show what the list gives.
- iPhone: a row that comes back after Undo or a refused change has an open check.

One optional field, `defaults`, in the `quick-add` view. No op field, route, environment variable or dependency. ROADMAP.md: none (bug fixes).

## Capabilities

### Modified Capabilities

- `native-surfaces`: the quick-add sheet's chips; a row's check after Undo.
