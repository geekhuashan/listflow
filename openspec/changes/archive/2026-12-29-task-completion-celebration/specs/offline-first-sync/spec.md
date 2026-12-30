## ADDED Requirements

### Requirement: Delivery after Android widget feedback

A widget task written locally SHALL be acknowledged separately from delivery. Where sync has not yet sent it, a connected background refresh SHALL have a chance to send the outbox without repeating the original action. A background follower SHALL allow two unanswered probes of a frozen leader within its short lifetime. An answering leader SHALL keep its role.

#### Scenario: The app is asleep during a launcher tick

- **WHEN** the foreground Android WebView holds the sync lock and does not answer either probe
- **THEN** the background runner can take over before the no-sync deadline using the usual exclusive lock

#### Scenario: The task is stored but not delivered

- **WHEN** a successful local widget completion leaves unsent operations for the current account
- **THEN** the shell can schedule delivery on a connection without reopening the completion URL, repeating motion or crossing server bindings
