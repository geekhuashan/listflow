## MODIFIED Requirements

### Requirement: Board view
Every project SHALL offer a board view with one column per section ordered by section position, preceded by a "No section" column only when it has open tasks, each listing the section's open tasks as cards ordered by position, or by the project's Order by when another is chosen (OpenSpec `list-display-options` "Display options on project and label pages"), with a per-column count and quick-add. From 640 px each column SHALL be drawn as one surface: a sunken band with the card radius that holds the column header and its cards and runs the full height of the board whatever the number of cards, so a column reads as a container on the page and not as cards floating on the canvas. The column header SHALL show, inside the surface, the section's icon or colour dot when it has one (OpenSpec `sections-and-boards` "Section colour and icon"), the title, the open-task count in the muted tone with tabular figures, and the column menu; on a board of filters it SHALL also show the rule mark in the muted tone (OpenSpec `custom-views`). In an editable project every column SHALL end its cards with an "Add a task" affordance inside the surface, and from 640 px the row of columns SHALL end with an "Add a section" column: a dashed outline of the board's height with a plus icon that turns into the section name field. From 640 px a card SHALL use the raised surface at the first elevation and lift to the second elevation on hover or focus. At all widths a card SHALL show the title on at most two lines, then, only when the board's notes preview is on (see "Notes preview on cards"), up to two lines of the notes as plain text, and then one property row: the date with a calendar icon in its due tone, the estimate with a clock icon and the subtask progress with a check icon first, then the task's other facts and its label chips, and the assignee at the row's end. A column MAY be folded to a strip (see "Fold a board column"). The board SHALL be one of three project layouts (list, board, timeline per `project-timeline`), chosen with the view toggle or by cycling with `v`, remembered per project per device and not synced.

Below 640 px the project board SHALL have a compact title bar with back, sharing, layout and menu controls. Each expanded section SHALL have its name, any configured mark, a count when nonzero, and its column menu. In light and dark themes each task SHALL have an outlined, rounded card with a completion ring and no empty property line. Editable section columns SHALL end with a full-width task action. The pager SHALL offer a plus to add a section. There SHALL be no duplicate floating task button on a phone project board. An editable board grouped by status or assignee SHALL keep a project-level task action without assigning a section or fabricating a status. Viewers SHALL have no creation controls. Section and task creation SHALL use the same local operations as the list, working offline and converging on sync.

#### Scenario: Manage projects after returning to Browse
- **WHEN** a phone user returns to Browse from a board and opens the My Projects menu
- **THEN** they can open the project template picker, archived projects or project help

#### Scenario: Add to an empty phone section
- **WHEN** an editor swipes to an empty section and uses its task action
- **THEN** the sheet targets that section, the new task appears there and its heading shows one open task

#### Scenario: Create a section from the phone pager
- **WHEN** an editor uses the plus beside the dots and confirms a section name
- **THEN** the new column comes into view with its own task action and its dot current

#### Scenario: Viewer on a phone
- **WHEN** a viewer opens the board
- **THEN** the viewer can navigate and fold sections and sees neither a section creation control nor a task creation control

#### Scenario: Switch to board
- **WHEN** the user presses the view toggle or `v` in a project
- **THEN** the project is shown as columns, and the same project opens as a board on the next visit on that device only

#### Scenario: Cycle through the layouts
- **WHEN** the project is shown as a board and the user presses `v` twice
- **THEN** the timeline is shown after the first press and the list after the second, and the last choice is remembered for that project on that device

#### Scenario: Keyboard navigation across columns
- **WHEN** the board is shown and the user presses `l` or Right
- **THEN** the selection moves to the first task of the next column, and `j`/`k` continue to move within a column

#### Scenario: Tall column
- **WHEN** a column holds more cards than fit the screen height
- **THEN** that column scrolls inside itself and the page header stays in place

#### Scenario: Board on a phone
- **WHEN** a project with three sections opens as a board on a 390 px screen
- **THEN** the first column with open tasks fills most of the width, swiping snaps to the next column and the pager shows three dots

#### Scenario: Card content
- **WHEN** a task with a date, three labels, an estimate and two comments is shown as a card
- **THEN** the card shows the title, then one property row with the date and its calendar icon, the estimate and its clock icon, up to three chips and the comment count, and nothing else

#### Scenario: Assignee at the end of the card
- **WHEN** a task of a shared project with a date and an assignee is shown as a card
- **THEN** the assignee's avatar ends the card's property row, after the date

#### Scenario: Column surface
- **WHEN** a desktop board with the columns "Backlog" (3 open tasks) and "Doing" (0 open tasks) is shown in light and in dark
- **THEN** each column is one sunken band with the card radius holding its header and cards, both bands reach the bottom of the board, "Backlog 3" has the count in the muted tone, and each column shows its "Add a task" affordance inside the surface after its cards

#### Scenario: Add a section from the board
- **WHEN** the user activates "Add a section" at the end of an editable desktop board, types "Garden" and presses Enter
- **THEN** a "Garden" column appears before the "Add a section" column, and a read-only board shows no "Add a section" column

#### Scenario: Card lifts on hover
- **WHEN** the pointer rests on a card, or a card receives focus
- **THEN** the card is drawn at the second elevation, and returns to the first when the pointer leaves

#### Scenario: Card with the notes preview on
- **WHEN** the notes preview is on for the board and a card's task has a date and the notes "Waiting on the quote from Marco"
- **THEN** the card shows the title, then "Waiting on the quote from Marco" in the muted tone on at most two lines, then the property row with the date

### Requirement: Board scrolling and phone layout
The board SHALL be the content column's own scroller: columns fill the available height and each column scrolls alone, the page does not. Below 640 px columns SHALL be centred with equal margins, exposing a narrow edge of adjacent columns. Swiping SHALL snap one column at a time. A pager above the bottom navigation SHALL indicate the current expanded column and announce its name. Each dot SHALL navigate directly to its column. With a mouse, pressing the main button on a board's empty background (not a card, a column's heading, a folded column or a control) and moving it SHALL pan the board, on a project's board and a saved view's board: the row of columns sideways and the column under the press up and down, with a closed-hand pointer and no text selected while it pans. A press that moves less than a few pixels SHALL stay a click, and the click that ends a pan SHALL do nothing else. Dragging a card or a column's heading, touch, pens and a press with a modifier key SHALL behave as before. Presentation only: nothing is written.

#### Scenario: Page keeps still while a column scrolls
- **WHEN** the user scrolls a column that holds more cards than fit the screen height
- **THEN** only that column moves; the page, the header and the other columns stay in place

#### Scenario: Current column named on a phone
- **WHEN** the user swipes to the second column of a board on a 390 px screen
- **THEN** the column snaps into place with equal margins, the column heading shows its name and the second pager dot is current

#### Scenario: Drag the background to pan
- **WHEN** the user presses the mouse on the empty space below the cards of a board's second column and drags it to the left and up
- **THEN** the board scrolls toward its later columns and that column's cards scroll down, and releasing the mouse opens nothing

#### Scenario: A card keeps its drag
- **WHEN** the user presses the mouse on a card of a board and drags it
- **THEN** the card is dragged as before and the board does not pan

### Requirement: Folded columns on a phone
Below 640 px a folded column SHALL be a strip 48 px wide in the swiping row with its own snap point, the pager SHALL show one dot per unfolded column, and the pager SHALL name only unfolded columns. Tapping a strip SHALL unfold it and scroll it into view. Nothing SHALL overflow vertically or need a second scroll region.

#### Scenario: Swipe past a folded column
- **WHEN** a board on a 390 px screen has "Backlog", a folded "Later" and "Doing", and the user swipes left from "Backlog"
- **THEN** the row snaps so that the "Later" strip and the start of "Doing" are in view, the pager shows two dots, and the pager announces "Doing"

#### Scenario: Tap to unfold
- **WHEN** the user taps the "Later" strip on the phone
- **THEN** "Later" unfolds to the same width as its neighbours, snaps into view, and the pager shows three dots
