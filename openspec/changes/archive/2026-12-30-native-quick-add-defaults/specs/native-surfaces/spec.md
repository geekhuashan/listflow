## ADDED Requirements

### Requirement: The native quick-add sheet says where the task goes
The native quick-add sheet on Android and iPhone SHALL show, in its row of chips, everything the line sets, each with a × that keeps its words as text; one × SHALL cover all the words that say when. While the line sets no date or no project and the list the sheet was opened over gives one (today in Today, tomorrow in Upcoming, the project in a project), the date and project chips SHALL show it, without a ×. The words SHALL come from the web app, from the same defaults the saved task gets, so the chip and the task cannot differ.

#### Scenario: Upcoming
- **WHEN** the person taps the add button over Upcoming and types "Buy stamps"
- **THEN** the date chip reads Tomorrow before send, and the task is saved due tomorrow

#### Scenario: A project
- **WHEN** the person taps the add button over the project Home
- **THEN** the project chip reads Home, and a line that names #Work shows Work with a × instead

#### Scenario: A word read as a date by mistake
- **WHEN** the person types "Read Friday notes" over the Inbox and taps the × of the date chip
- **THEN** the chip and the tint go, and the task is saved as "Read Friday notes" without a date

#### Scenario: A repeat and a label
- **WHEN** the person types "Pay rent every month @home" on iPhone
- **THEN** the repeat and the label each have a chip with their words and a ×

### Requirement: Undo gives a row its open check back
When a completed task comes back to a native list, by Undo or because the web app refused the change, its check SHALL be drawn as the view says at once, not as the last tap left it.

#### Scenario: Undo a completion
- **WHEN** the person completes a task in the native Today and taps Undo
- **THEN** the row returns with an empty check that completes the task again when tapped
