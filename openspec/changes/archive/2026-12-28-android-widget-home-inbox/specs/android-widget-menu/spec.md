## ADDED Requirements

### Requirement: Return to Inbox on a switchable list

The Android title picker SHALL read and update the selected source per widget. Returning to Inbox from Today, Upcoming, a project, a label or a filter SHALL show the Inbox title, count and published rows or the applicable empty, locked or unavailable state. The title region SHALL remain tappable across those changes. The selection SHALL work offline, survive refresh and process restart, and remain local. It creates no task operations and does not propagate to other widgets or devices. The four list providers SHALL support this picker while retaining their initial defaults.

#### Scenario: Return while another list is on the desktop
- **WHEN** a person chooses Inbox from a project using the title area and a refresh arrives
- **THEN** the title, list rows, picker selection and Open action all refer to Inbox, and the other widget retains its source

#### Scenario: A locked or empty list
- **WHEN** a person switches to Inbox with an empty or protected publication
- **THEN** the widget shows the corresponding Inbox state and no previous task titles

#### Scenario: Switch on a narrow home screen
- **WHEN** the launcher gives a list only two columns and a person has scrolled the old list
- **THEN** the title still opens the picker independently of the logo, menu and capture controls
- **AND** switching lists starts at the first task without resetting other widgets on sync

### Requirement: Open Listflow from a widget header

Every Android home widget SHALL display the Listflow launcher mark in its upper left, independent of the current list, theme or content. Tapping the mark SHALL open the normal application, leaving selection, navigation controls and capture actions independent.

#### Scenario: Tap the app mark
- **WHEN** a person taps the mark with Listflow in the background or stopped
- **THEN** Listflow opens at its normal entry point without changing the widget or starting capture

#### Scenario: Other header actions
- **WHEN** a person taps the list title, overflow, microphone or plus alongside the mark
- **THEN** only that control's action runs

#### Scenario: Opening a task directly after Quick Add
- **WHEN** a widget opens a new document while the previous one is dismissing Quick Add
- **THEN** the new document reports its own overlay status, so returning to Inbox restores navigation and the add button when nothing is covering the list

#### Scenario: Restoring the system theme
- **WHEN** a person switches a previously configured Project widget to Inbox and changes the widget theme back to System
- **THEN** the existing widget redraws immediately with the current system colors, its Inbox selection and tasks intact, leaving other widgets unchanged
