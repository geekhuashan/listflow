## ADDED Requirements

### Requirement: Bind a background retry to the saved edit on a cold start

A cold Android widget run SHALL use the session in which it stores a completion to decide whether to retry transient sync failures. Startup before that session SHALL NOT disqualify the edit. The run SHALL stop retries after a subsequent session change.

#### Scenario: Background observer starts before sign-in resolves
- **WHEN** the hidden page starts, sync resets during initialization, a widget edit is stored, and sync returns a temporary HTTP error before recovering within the retry window
- **THEN** the page can deliver the stored operation once without opening the app

#### Scenario: The session changes after the edit
- **WHEN** a transient failure leaves the edit pending and the session changes during backoff
- **THEN** the old background run does not request another sync or apply the action again
