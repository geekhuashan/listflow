# android-widget-menu Specification

## Purpose
Every Android list widget has a menu at its top for refreshing it, changing its settings and opening it in the app.

## Requirements

### Requirement: List widgets expose a header overflow menu
Every Android list widget that shows the `updated` timestamp MUST display a `...` overflow button in its upper-right header corner that opens a floating menu over the Home Screen without loading the main web view.

#### Scenario: User refreshes a list widget manually
- **WHEN** the user taps `...` in the upper-right corner of a list widget and chooses Refresh
- **THEN** the app schedules an immediate background widget refresh (`HiddenRun.enqueueOnce`) and dismisses the menu without opening `MainActivity`.

#### Scenario: User reconfigures a configurable list widget
- **WHEN** the user taps `...` on a list widget whose `AppWidgetProviderInfo.configure` is set and chooses Widget settings
- **THEN** the app launches that widget's configuration activity with `AppWidgetManager.EXTRA_APPWIDGET_ID` set to the widget's id.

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

### Requirement: Deliver a stored Android widget checkmark after a delayed reconnect

When the Android widget stores a completion offline, a background refresh that still has unsent operations SHALL allow the existing account-bound retry schedule to continue. A retry SHALL send stored operations without running the completion action again.

#### Scenario: Server recovers after the first refresh
- **WHEN** the phone stays online and the server becomes reachable within the remaining retry window
- **THEN** the stored checkmark reaches the server without opening the app
- **AND** the next occurrence of a repeating task remains untouched

#### Scenario: Queue drained before the run ends
- **WHEN** the last queued operation has already been sent
- **THEN** the refresh reports success and requests no further retry

### Requirement: Deliver a stored widget action when only the sync service is restarting

A running Android widget page that has saved a checkmark SHALL retry its pending sync after a temporary gateway or service failure within the existing background deadline. It SHALL never replay the action to achieve delivery.

#### Scenario: The page loads before sync is ready
- **WHEN** Android loads the widget page, saves a checkmark, and the sync endpoint returns HTTP 503 before recovering during a retry
- **THEN** the other clients can receive one completion without the person reopening the application

#### Scenario: The failure persists
- **WHEN** the service is still unavailable at the deadline
- **THEN** the widget run ends, the operation stays queued for normal sync and the checkmark is acknowledged as stored

### Requirement: Bind a background retry to the saved edit on a cold start

A cold Android widget run SHALL use the session in which it stores a completion to decide whether to retry transient sync failures. Startup before that session SHALL NOT disqualify the edit. The run SHALL stop retries after a subsequent session change.

#### Scenario: Background observer starts before sign-in resolves
- **WHEN** the hidden page starts, sync resets during initialization, a widget edit is stored, and sync returns a temporary HTTP error before recovering within the retry window
- **THEN** the page can deliver the stored operation once without opening the app

#### Scenario: The session changes after the edit
- **WHEN** a transient failure leaves the edit pending and the session changes during backoff
- **THEN** the old background run does not request another sync or apply the action again
