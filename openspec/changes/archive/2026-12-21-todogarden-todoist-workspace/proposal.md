# Proposal

## Why

TodoGarden already has the task, project, label, filter, calendar and assistant
capabilities needed for a self-hosted Todoist-style workspace. Its default
presentation still reads as the original OpenTodo interface, with a cool slate
canvas, emerald primary action and a dense technical header. That makes the
main workflow feel different from the interaction model the product is meant
to follow.

## What Changes

- Make the default web workspace follow Todoist's visual language with a warm
  neutral canvas, coral primary accent, light dividers, rounded controls and a
  clearer task hierarchy.
- Keep the existing TodoGarden logo, wordmark and internal OpenTodo-compatible
  identifiers.
- Refine the desktop shell, sidebar destinations, page headers, quick add field
  and task rows without changing task operations or sync semantics.
- Keep Inbox, Today, Upcoming, Projects, Labels, Views, priorities, sections,
  subtasks, descriptions, list, calendar and board views in the main navigation.
- Preserve the responsive phone layout and make the same visual language apply
  at 390 px.
- Leave Google Calendar and Agent API work as the next implementation phase,
  with the workspace layout keeping room for those entry points.

Out of scope for this change are new sync fields, a new API contract, mobile
native task semantics, Google OAuth changes and a new external brand asset.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `design-system` changes its default visual direction to TodoGarden's warm
  Todoist-inspired workspace language.
- `app-shell` and `task-list-presentation` receive the corresponding layout and
  hierarchy refinements.

## Impact

Changed files are limited to the design tokens, shared workspace styles, the
proposal workbench story and the design-system documentation. Existing task
and navigation tests remain the behavioral contract.
