# phone-android-flow Specification

## Purpose
Define Listflow phone boards, widget source selection, weekly navigation and task capture using the shared task engine.

## Requirements

### Requirement: Separate task cards on phones
The phone list and board SHALL give each task a distinct surface and preserve task gestures, selection, theme and visibility settings.

#### Scenario: Read a priority column
- **WHEN** Today is grouped by priority on a phone board
- **THEN** overdue tasks appear once under their priority with a visible due date and a project path or Inbox when these fields are enabled
- **AND** custom priority names and separate blocked, waiting and completed groups remain intact

#### Scenario: Return from a card to the phone board
- **WHEN** a person opens a task in a scrolled column of Today or Inbox and returns using the link to the original list or the system Back action
- **THEN** the original column and its scroll position are restored after the board loads, even if the list renders first
- **AND** changes in column order do not move the person to an unrelated group
- **AND** while the app animates the return it shows the restored column under the sliding detail page

#### Scenario: Switch back to List
- **WHEN** the person switches to the phone list
- **THEN** separate task cards retain the original list grouping and swipe actions

#### Scenario: Android Back on a phone with the Browse tab
- **WHEN** the Android host asks whether Back on the first page opens a drawer
- **THEN** the phone declines and its cards stay interactive
- **AND** only a touch tablet with a visible drawer control can open a web drawer

#### Scenario: Load the task list on a narrow screen
- **WHEN** the phone displays the list and the Browse tab
- **THEN** the hidden desktop sidebar is not mounted or required by the first list
- **AND** the display sheet can be requested before its controls finish loading

### Requirement: Phone display and capture
The app SHALL present grouped phone boards, preserve task data when changing layouts and keep capture reachable in a column.
#### Scenario: Switch a list
- **WHEN** a person selects Board and confirms in Inbox or Today
- **THEN** a horizontally paged board appears for that route and List can restore the list
#### Scenario: Capture from a phone
- **WHEN** a person saves a task using inline attributes
- **THEN** the existing task engine saves the attributes and another entry can be started

### Requirement: List widget selection
The Android list widget SHALL allow changing its source independently using data already published by Listflow.
#### Scenario: Dismiss the picker
- **WHEN** a person opens the list picker and cancels
- **THEN** the previous source is unchanged
#### Scenario: Locked widget
- **WHEN** the stored snapshot is locked
- **THEN** the picker does not reveal private names

### Requirement: A week follows its list
The phone Upcoming page SHALL keep the dates in the configured calendar week and respond to horizontal swipes on the strip.
#### Scenario: Change week
- **WHEN** a person swipes to the next week and returns to Today
- **THEN** the selected date returns to the current week without editing any tasks

### Requirement: Pause voice capture
The voice entry screen SHALL use the existing recording permissions and support pausing a recording where the recorder supports it.
#### Scenario: Pause and resume
- **WHEN** a recording is paused
- **THEN** the visible waveform pauses and recording can be resumed before submission
