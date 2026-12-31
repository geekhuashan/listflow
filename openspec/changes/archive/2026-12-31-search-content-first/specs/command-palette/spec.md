## MODIFIED Requirements

### Requirement: Matching and ranking
Matching SHALL ignore case and accents and SHALL rank an exact match first, then a match at the start of a word, then letters in order. In Chinese and Japanese text, which has no spaces, a word SHALL match anywhere, from one character. Settings, and the commands that open a Settings section, SHALL come after every other match, notes included, however well they match and however often they were picked, unless the other matches only have the letters in order. Ties SHALL be broken by how often and recently the entry was picked on this device, then by kind in the order commands, tasks, projects, labels, views. The list SHALL show at most 50 entries and say how many more match; the cut SHALL never remove "Search Help" or "Add '<text>' as a task". Pick history SHALL stay on the device, never synced or exported, and SHALL be cleared at sign-out.

#### Scenario: Word prefix beats fuzzy
- **WHEN** the user types `pas` and there are a task "Renew passport" and a project "Pre-sales"
- **THEN** "Renew passport" (a word starts with the text) is listed before "Pre-sales" (letters in order only), although projects rank before tasks on a tie

#### Scenario: Accents
- **WHEN** the user types `cafe`
- **THEN** a label "Café" is listed

#### Scenario: Recently picked first on a tie
- **WHEN** the user opened project "Work" from the palette yesterday and types `wor`, which also matches a task "Work on slides"
- **THEN** "Work" is listed first on this device, and another device of the same account shows its own order

#### Scenario: Settings after what the user wrote
- **WHEN** a task "Mute notifications at night" exists and the user types `notifications`
- **THEN** the task is the first result, "Open Settings: Notifications" and the settings are listed below it, and Enter opens the task

#### Scenario: A setting with no real rival
- **WHEN** the user types `passke` and the only task with those letters is "Pass the sick keeper"
- **THEN** the Passkeys setting is listed before that task

#### Scenario: Chinese without spaces
- **WHEN** the tasks 和客户开会 and a setting that mentions 客户端 exist and the user types `客户` or `会`
- **THEN** 和客户开会 is listed before every setting, from local data, offline included

### Requirement: Notes in search
The palette SHALL find standalone notes by title and text and project notes by text, in a Notes section after the other matches and before Settings, each with a snippet of the text around the first match as its second line, and a task found by its notes SHALL show the same snippet. Matching SHALL be the Notes page's (every word, ignoring case and accents), from the device's local data only, over the decrypted copy on an encrypted account, offline included, sending nothing to the server. Deleted notes SHALL never be listed. Picking a note SHALL open it as the Notes page does, and the palette SHALL offer the commands "Go to Notes" (`g` then `e`) and "New note".

#### Scenario: Find a standalone note
- **WHEN** the note "Trip" contains "ferry" and the user presses Ctrl+K and types `ferry`
- **THEN** "Trip" is listed under Notes with the snippet, and Enter opens the note

#### Scenario: Project note
- **WHEN** the project "Renovation" has a note mentioning "permit" and the user types `permit`
- **THEN** "Renovation" is listed under Notes as a project note, and Enter opens the project with its note

#### Scenario: Encrypted and offline
- **WHEN** an encrypted account is unlocked on an offline device and the user types a word from a note's body
- **THEN** the note is listed from the decrypted local copy and no request is made

#### Scenario: Go to Notes
- **WHEN** the user types `notes` in the palette
- **THEN** "Go to Notes" is listed with `g e`, and Enter opens the Notes page

