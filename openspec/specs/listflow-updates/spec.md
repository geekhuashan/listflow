# listflow-updates Specification

## Purpose
Listflow users can check for the latest stable release from the About section of Settings.

## Requirements

### Requirement: Explicit release check

The About section SHALL offer an on-demand check for the latest published stable release and independently compare the installed Android app and running server. Only an explicit action SHALL cause the server to contact GitHub. Checks SHALL NOT change tasks, install software or sync state between devices.

#### Scenario: Older phone with a current server
- **WHEN** the Android build is older and the stable release supplies its APK
- **THEN** the check identifies the available version and offers the matching download for a direct distribution or directs a Play build to its store

#### Scenario: Older server or current install
- **WHEN** the server is older than the stable release
- **THEN** About identifies the server update separately and links to that release
- **AND** current or newer installations are never prompted to downgrade

#### Scenario: Unavailable
- **WHEN** the device is offline or the check fails
- **THEN** About keeps the installed versions visible and offers retry without reporting that the device is current

### Requirement: Private release metadata

The update endpoint SHALL require a signed-in, non-demo session and request metadata only for the configured Listflow repository. It SHALL NOT forward the caller's credentials, addresses, task data or app version to GitHub. No arbitrary download destinations SHALL be accepted.

#### Scenario: Anonymous request
- **WHEN** an unauthenticated client asks to check for updates
- **THEN** the server refuses the request before any external connection

#### Scenario: Rejected metadata
- **WHEN** GitHub returns an error, draft, prerelease, oversized response or invalid version
- **THEN** the server returns no actionable release and lets the client show a retry
