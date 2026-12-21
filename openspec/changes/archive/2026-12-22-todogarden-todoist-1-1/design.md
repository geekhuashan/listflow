# Design

## Decisions

### D1. Today uses a centered reading column

The Today page keeps the shell and sidebar at full width, while its page body
uses a 50 rem maximum width and automatic inline margins on desktop. This
matches the reference page's focus on the task list and leaves project pages
free to use the wider layout they need.

### D2. Today adds tasks from the list tail

Today hides only its existing top quick-add row and renders the same `QuickAdd`
component after the grouped task list. The callbacks and route defaults stay
the same, so the operation still goes through the existing op-log mutation
path and keeps natural-language parsing, labels, dates and attachments.

### D3. Existing controls remain available

The page header, display options, filters, task menus and calendar agenda stay
mounted. The visual pass changes placement and spacing without removing task
capabilities from the screen.

### D4. Projects use a coloured `#` prefix

Every project marker uses the same coloured `#` prefix in the sidebar, project
headers, task project metadata, project selectors, project groups, notes,
public project views and the native iPhone and Android surfaces. Stored project
icons remain available to the existing project appearance editor and remain
compatible with older data, while they no longer replace the visible prefix.

### D5. The product mark is a compact task list

TodoGarden uses a rounded task-list mark with three rows and one completed item.
The mono mark inherits the surrounding text colour for the list and the active
theme accent for the check. The colour mark uses the slate app surface, a white
list and a coral check so it remains recognizable in browser tabs, launchers,
store listings and deployment catalogues. All generated web, PWA, iPhone and
Android assets continue to come from `web/src/ui/icons/brand.svg`.
