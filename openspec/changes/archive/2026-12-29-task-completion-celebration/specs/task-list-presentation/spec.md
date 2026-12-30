## ADDED Requirements

### Requirement: Local daily completion feedback

A local completion SHALL give brief visual feedback on the existing check and Undo offer. The first local completion that takes the person's Statistics count for their logical day from below five to five or more SHALL receive a distinct celebration there or on the Android list widget that initiated it. Feedback SHALL work offline without delaying the write, and SHALL have a static alternative under reduced motion. It SHALL stay local to that device and account. Synced writes SHALL converge as before without animating on receipt.

#### Scenario: A list task leaves

- **WHEN** a person checks a task on a phone list
- **THEN** the tick and the confirmation acknowledge the completion without blocking the next check or Undo

#### Scenario: Crossing five

- **WHEN** the person has four counted tasks and completes one offline
- **THEN** a distinct five appears once, with no replay on sync, Undo followed by completion, or a sixth task

#### Scenario: The next day

- **WHEN** the person's next logical day starts
- **THEN** the next five counted completions are eligible again

#### Scenario: An incoming change

- **WHEN** sync or a refresh shows a fifth completed task
- **THEN** it changes the count without celebrating

#### Scenario: Undo by touch

- **WHEN** the person taps Undo on a touch screen and removes the feedback button
- **THEN** the result clears after the normal interval even if the browser still matches hover, while real pointer hover and keyboard focus continue to pause the timer
