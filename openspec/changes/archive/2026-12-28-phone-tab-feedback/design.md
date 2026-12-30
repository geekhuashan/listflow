## Decisions

1. Use the tab's existing interaction source on Android. Disable the generic full-target ripple only on these destinations. Draw feedback inside the indicator using the existing red palette and keep keyboard focus visible. A recoloured full-target ripple would still make an unwanted outer shape.
2. On the web, let the tab's own icon respond to a press. Suppress the fallback dim on the button and keep keyboard focus. Preserve the press delay and reduced-motion setting.
3. Keep the current layout, touch targets, holds, haptics and add button. No new controls, requests, storage or sync. The frame works offline.
