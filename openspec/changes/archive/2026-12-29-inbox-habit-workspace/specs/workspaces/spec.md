## ADDED Requirements

### Requirement: Workspace of a recurring Inbox task

A device or server creating an occurrence or a continuation of a recurring task without a project SHALL copy the series' nonempty `workspace_id`. The default Inbox SHALL keep its implicit workspace. A task with a project SHALL continue to follow the project. The same rule SHALL apply offline, and syncing the ordinary fields for the same occurrence SHALL converge on one record in the same workspace.

#### Scenario: Check in to a habit in a second workspace

- **WHEN** a person checks in offline to a daily Inbox habit in a second workspace and the device reconnects
- **THEN** Today in that workspace counts the check-in on both devices and the record is absent from the default Inbox

#### Scenario: Project or default Inbox

- **WHEN** a server records a repetition of a task in a project or the default Inbox
- **THEN** the record keeps the project or the implicit default respectively, without adding a workspace key
