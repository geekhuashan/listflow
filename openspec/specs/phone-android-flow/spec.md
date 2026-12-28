# phone-android-flow Specification

## Purpose
Define Listflow phone boards, widget source selection, weekly navigation and task capture using the shared task engine.

## Requirements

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
