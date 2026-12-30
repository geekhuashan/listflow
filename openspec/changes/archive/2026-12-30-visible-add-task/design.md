# Design: visible-add-task

## D1. The command bar, not a second line

The lists of Upcoming and a project already have an Add task row per day or section; a line on top was removed on purpose. The command bar is what every other screen without a line opens, so it is reused. The hidden line stays mounted for Vim's `o`, which inserts after the selected row, and is shown only during that insertion. One attribute (`data-capture-hidden`) tells both the stylesheet and `focusQuickAdd`.

## D2. Defaults in the rows

`FieldRows` shows the screen's date and project in place of the hint while the line sets none. They come from `taskDefaults`, the function that also fills the saved task, so the row and the result cannot differ. Interface budget: unchanged.

## D3. Whole phrase or nothing

The Chinese reader tries longer phrases first. A phrase it knows to be ambiguous is kept as text whole, so a part of it is never read as another date. `每隔两天` was read as every 2 days; speakers disagree between two and three, so it is now text, while `每两天` still repeats.
