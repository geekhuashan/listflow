## Decisions

Reuse the existing anchored widget menu for the accepted title picker. Two full tabs plus three controls would truncate translated titles on a narrow launcher grid. The title opens the picker and More retains Open, refresh and settings. Each existing provider can render either list using its own service URI and the same widget ID. Keep the widget's original kind as its default. Clear the local override on deletion and sign-out.

## Impact

No new screens, dependencies, network requests, op fields or server resources. The active account publishes the same data. Only one device preference per changed widget is required.
