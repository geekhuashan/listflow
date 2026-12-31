# Search lists what you wrote before settings

## Why

Searching 客户 lists four settings before the task 和客户开会, so Enter opens a settings page. Searching 会 does not list that task at all: matching looks for the start of a word, and Chinese text has no spaces.

## What Changes

- In the palette's Search mode, settings and the commands that open a Settings section come after every other match, notes included. They stay first when nothing else really matches.
- The limit of 50 results no longer cuts off "Add … as a task", which one-character searches would now reach.
- In Chinese and Japanese text a word matches anywhere, from one character, in the palette and every picker.

Out of scope: the order of commands, tasks and projects among themselves, and the search inside Settings. No op field, route, environment variable or dependency. ROADMAP.md: none (bug fix).

## Capabilities

### Modified Capabilities

- `command-palette`: matching and ranking; where notes are listed.
- `design-system`: picker matching.
