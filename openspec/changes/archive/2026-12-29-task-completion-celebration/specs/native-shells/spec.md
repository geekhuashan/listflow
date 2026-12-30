## ADDED Requirements

### Requirement: Android widget completion motion

An accepted local tick SHALL have immediate feedback inside its Android list widget. A newly earned fifth completion SHALL get its own longer feedback there on a fresh tap. Animation SHALL leave the launcher usable, respect disabled animations and keep the app's local-first queue, offline retry and eventual convergence unchanged. Stale, repeated, locked and projected actions SHALL NOT start celebrations.

#### Scenario: Checking a widget task

- **WHEN** the person checks an open task in the Inbox widget
- **THEN** a check appears where the person tapped and the widget queues the write without opening the app

#### Scenario: Shared daily count

- **WHEN** the person completes four tasks in the app and the fifth in a widget
- **THEN** only the tapped widget celebrates and a later app refresh does not repeat it

#### Scenario: Replay

- **WHEN** an old Widget run reconnects or the active server changes
- **THEN** the launcher does not replay the celebration
