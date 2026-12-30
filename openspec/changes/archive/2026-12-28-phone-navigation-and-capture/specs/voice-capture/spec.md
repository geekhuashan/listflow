## ADDED Requirements

### Requirement: Cloud task extraction confirmation
The cloud task dialog SHALL describe the recipient and wait for explicit submission before sending audio. Creating tasks SHALL require review.

#### Scenario: Recording reaches the duration limit
- **WHEN** the recording reaches the limit
- **THEN** the microphone stops and the recording awaits submission or dismissal
