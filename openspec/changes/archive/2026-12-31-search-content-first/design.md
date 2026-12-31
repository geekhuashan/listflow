# Design: search-content-first

## D1. Settings are placed last, not ranked lower

The list is drawn in groups, in the order of each group's best match. A lower rank for settings would still depend on the text, so they are taken out of the ranking and put after the notes. The exception, when the other matches only have the letters in order, keeps a search for a setting from starting with chance matches.

## D2. Chinese and Japanese words

A typed word that starts with such a character is looked up anywhere in the text instead of at the listed word starts. Listing every character as a start would keep one number per character of every note in memory. A Latin word right after Chinese (和Sam开会) counts as a word start.

Interface budget and stored data: unchanged.
