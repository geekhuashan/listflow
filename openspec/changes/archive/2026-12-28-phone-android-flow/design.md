## Context
A phone can draw either a native list or a web page. Only the web engine owns ordering, parsing, permissions and mutations. The reference is the Android recording supplied on 2026-12-28.

## Goals / Non-Goals
Keep the same hierarchy and movement, including bottom anchoring and side peeks. Keep Listflow identity and available features. Do not import private example data, billing or account identifiers.

## Decisions
Reuse list groups for phone columns and select board per route on the device. Let the web page take over when the native list cannot draw a board. Use the last published widget snapshot for selection. Retain existing tablet and desktop interactions. See Proposals/phone-android-flow.

## Risks / Trade-offs
- Stale widget publication → tolerate absent and locked content.
- Nested scrolling → separate horizontal pages from vertical task lists and use reduced motion.
- Different keyboard insets → keep the composer in the existing overlay.

Upcoming uses the shared page in a narrow shell because a fixed seven-day snapshot cannot track arbitrary calendar weeks. The display sheet commits the layout on Done. The parser and the action returning the new task route both run in the shared engine. The widget only lists sources published for the unlocked account.
