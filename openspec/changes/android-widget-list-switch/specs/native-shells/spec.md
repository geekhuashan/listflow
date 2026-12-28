## ADDED Requirements

### Requirement: Android list widget selection

The Today and Inbox widgets SHALL offer both lists from the title, keep voice and quick add available, and open the displayed list from the menu. Selection SHALL be local to each widget, available offline using the published snapshot and independent across devices. A selection SHALL leave task data and lock restrictions unchanged.

#### Scenario: Two copies on the home screen

- **WHEN** the user chooses Inbox on one Today widget and the app refreshes offline
- **THEN** that widget still displays Inbox and the other widget still displays Today

#### Scenario: Locked account

- **WHEN** a locked widget switches lists
- **THEN** it shows the selected list's locked message without exposing task titles
