## MODIFIED Requirements

### Requirement: Add task in the sidebar
From 768 px, the sidebar SHALL show an "Add task" button at the end of the header row of the Tasks space, after Search, as a plus icon button of the same size and tone as Search. Its tooltip SHALL name the quick add key (`q`) in every case, and it SHALL be a button named "Add task" that announces the key. In the icon rail it SHALL show the plus alone under Search, its name in the tooltip. Activating it SHALL do exactly what the quick add key does on that screen outside a text field: on a list screen that shows its quick add, focus that quick add, whose task takes the view's defaults (today in Today, the label of a label, the location of a location, parked in Someday, assigned to the user in Assigned to me); elsewhere, open the command bar in Add mode, which takes the defaults of "Add mode". Upcoming and a project, whose days and sections have Add task rows instead of a quick add on top, SHALL open the command bar: the task goes to tomorrow or to the project. Focus SHALL never move to a field that is not visible. It SHALL NOT be shown in the phone drawer, where the add button is, nor in the Notes space. The phone's floating add button SHALL carry the same name, "Add task". Adding works offline through the same local operation as every quick add.

#### Scenario: Today
- **WHEN** the user is in Today and clicks Add task
- **THEN** the list's quick add has focus, and a task typed there and added is due today

#### Scenario: A project
- **WHEN** the user is in the project Work and clicks Add task, types `Draft agenda` and presses Enter
- **THEN** the command bar opens in Add mode with Work in its Project row, and the task is added to Work

#### Scenario: Upcoming
- **WHEN** the user is in Upcoming at 1280 px and presses `q`
- **THEN** the command bar opens in Add mode with tomorrow in its When row, the typed text is visible, and a task added without a date is due tomorrow

#### Scenario: A screen without a quick add
- **WHEN** the user is in Trash and clicks Add task
- **THEN** the command bar opens in Add mode with its field focused, and a task added there goes to the Inbox

#### Scenario: Keyboard
- **WHEN** the user tabs from the workspace control
- **THEN** the next stop is Search, then Add task; Enter on Add task does the same as a click, and the button is announced as "Add task" with the key `q`

#### Scenario: No row of its own
- **WHEN** the Tasks space is shown at 1280 px
- **THEN** no Add task row is under the space switch, and the first primary destination starts directly under the switch

#### Scenario: Phone
- **WHEN** the screen is narrower than 768 px and the user opens the menu
- **THEN** the drawer has no Add task button and the floating add button, named "Add task", stays the way to add
