## ADDED Requirements

### Requirement: Deliver a stored widget action when only the sync service is restarting

A running Android widget page that has saved a checkmark SHALL retry its pending sync after a temporary gateway or service failure within the existing background deadline. It SHALL never replay the action to achieve delivery.

#### Scenario: The page loads before sync is ready
- **WHEN** Android loads the widget page, saves a checkmark, and the sync endpoint returns HTTP 503 before recovering during a retry
- **THEN** the other clients can receive one completion without the person reopening the application

#### Scenario: The failure persists
- **WHEN** the service is still unavailable at the deadline
- **THEN** the widget run ends, the operation stays queued for normal sync and the checkmark is acknowledged as stored
