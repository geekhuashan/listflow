# Add task you can see, and Chinese dates read right

## Why

On a computer, `q` and Add task in Upcoming focus a line that is fully transparent: the typing cannot be seen, yet Enter saves it, due tomorrow. In a project the same line is `display: none`, so nothing happens. Chinese quick add reads common phrases wrong and saves them: `今晚8点` is 08:00, `下个月5号` is the 1st, `每隔一天` is every day.

## What Changes

- Upcoming and projects open the command bar in Add mode, with the screen's defaults. Its When and Project rows show the default before anything is typed.
- Chinese quick add reads the hour after 今晚, 明晚, 今早 and 明早, a day of next month, 月底, 周末, 每隔一天, 每月最后一天, 每月第N个周X and time ranges. What could mean two days or hours stays text.

No op field, route, environment variable or dependency. ROADMAP.md: none (bug fixes).

## Capabilities

### Modified Capabilities

- `app-shell`: Add task in the sidebar.
- `command-palette`: Add mode.
- `natural-language-capture`: Simplified Chinese without spaces.
