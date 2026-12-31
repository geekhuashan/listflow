## MODIFIED Requirements

### Requirement: Picker matching
Typing SHALL filter options case- and accent-insensitively. An option matches when every typed word is a prefix of a word in its label or secondary text (in Chinese and Japanese text, which has no spaces, is anywhere in it, from one character), or when the typed letters appear in order in the label (fuzzy). Prefix matches SHALL rank above fuzzy matches, and the matching characters SHALL be highlighted.

#### Scenario: Word prefix
- **WHEN** the user types "gro sh" in a project picker
- **THEN** "Grocery shopping" is listed above any fuzzy-only match

#### Scenario: Accent-insensitive
- **WHEN** the user types "cafe"
- **THEN** a label named "Café" matches

#### Scenario: Chinese without spaces
- **WHEN** the user types 客户 in a project picker
- **THEN** a project 大客户拜访 is listed above any fuzzy-only match
