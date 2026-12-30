## ADDED Requirements

### Requirement: Deliver a stored Android widget checkmark after a delayed reconnect

When the Android widget stores a completion offline, a background refresh that still has unsent operations SHALL allow the existing account-bound retry schedule to continue. A retry SHALL send stored operations without running the completion action again.

#### Scenario: Server recovers after the first refresh
- **WHEN** the phone stays online and the server becomes reachable within the remaining retry window
- **THEN** the stored checkmark reaches the server without opening the app
- **AND** the next occurrence of a repeating task remains untouched

#### Scenario: Queue drained before the run ends
- **WHEN** the last queued operation has already been sent
- **THEN** the refresh reports success and requests no further retry
