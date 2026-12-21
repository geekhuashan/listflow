# Proposal

## Why

The current TodoGarden workspace has the right task operations, but its Today
screen still spreads the task list across the full content surface. Todoist's
main workflow keeps the Today list in a focused reading column, uses an inline
add row at the end of the list, and gives the page more breathing room above
the first task.

## What changes

- Give the desktop Today page a centered task column with Todoist-style rhythm.
- Move Today quick add from the sticky top composer to an inline add row after
  the open task groups.
- Use a coloured `#` prefix for projects throughout the web and native surfaces,
  including project headers, sidebar entries, task metadata and project pickers.
- Keep project, Inbox, Upcoming and other list pages on their existing layout
  and interaction paths.
- Keep task creation, completion, editing, grouping, calendar events, sync and
  Agent API behavior unchanged.
- Apply the same visual treatment at phone widths through the existing
  responsive list components.

## Out of scope

This change does not add a new server API, change Google OAuth, or replace the
existing mobile-native task engine.
