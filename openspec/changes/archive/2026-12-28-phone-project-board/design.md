## Context

The selected design from the owner's Android reference is shown in Proposals/phone-project-board, in Populated and Empty. The same project layout runs in the browser and in the Android WebView.

## Goals / Non-Goals

Keep the project and current section visible, make the task row itself the primary action, and preserve the operation log, shortcuts, grouping, folds, drag targets and existing navigation. The app leaves system bars to Android. The desktop retains its own layout.

## Decisions

- Follow “One feature, one place” and “Words on screen” in the design patterns. The compact bar carries the project title, Share, Display and the overflow menu. A single section heading with a count leads the cards. Adding a task belongs to that column. The shell suppresses its duplicate add control in web and native chrome.
- Keep the board between the compact header and the measured tab bar. A card list scrolls independently and the row scrolls horizontally. Equal padding centres the outer columns too. A sticky pager follows unfolded sections and provides section creation. The project and section headings consume two rows. No extra task properties, destinations or shortcuts are introduced.
- Use the existing sheet, section operations and task rows with permission checks. No data model, dependency or server changes. The expected container and memory impact is limited to the small web asset delta.

## Risks / Trade-offs

Check folded strips, late data, narrow widths, many sections, large text and cards with metadata. Verify the empty case and the last column with touch as well as the keyboard. Native tabs may differ in glyph rendering from web tabs.
