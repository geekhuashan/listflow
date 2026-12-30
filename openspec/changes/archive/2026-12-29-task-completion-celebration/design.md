## Context

The row already has a completion sequence and the app already offers Undo. Android hosts widget rows in the launcher, with the engine writing each operation from a background session.

## Decisions

1. Animate the existing check and positive toast in place. Give the fifth tick its own numeral and a brief spray of colour. Keep the original hit areas, button and focus, with no modal, full-screen overlay, sound change or pause. This refines the existing motion and confirmation in docs/interface-guide.md and docs/design-patterns.md. No new screen, layout, pattern or shortcut. The same two chrome rows, seven task properties, six destinations and three scrollers remain the maxima.
2. Only the shared engine decides whether a local completion crossed five. Read today's indexed completions under the same ownership, exclusions and logical day as Statistics. Store one device-local day marker with the account data, shared between foreground and background, so a recount, sync, Undo or retry cannot replay the effect. No synced setting, change to task data, operation format, database schema or convergence.
3. Keep the native path short. A fresh accepted tap starts its own launcher feedback. A one-shot optional callback on a foreground-free widget run can celebrate only a recent tap for this binding. Rebuilding a widget from an ordinary publication has no such effect. Avoid launcher overlays, animated windows, new permissions and a per-frame stream of widget updates.
4. Feedback is best effort and separate from writes. Reduced motion uses a steady mark, and disabling motion avoids the moving sequence. No dependencies or new mandatory configuration. Small vector and CSS resources only, bounded transient state, no polling or new network calls for animation.
5. The Android launcher test reproduced a sleeping foreground WebView holding the sync lock longer than the background page lives. Fit both existing liveness probes into that page's shorter window. On a pending send, let Android reuse the bound refresh queue. A stored tick never needs to run again to deliver it. Older clients can ignore this optional acknowledgment field.

## Risks and checks

Check native rendering on a real Android launcher, small and large viewports, consecutive taps, recurring tasks, offline replay and a delayed background acknowledgement. A stale operation must never play over a different widget or user.
