# Design

## D1. Product name

The public product name is `Listflow`. It communicates task lists and the movement from planning to completion in a short name that remains clear in a browser tab, app launcher and mobile store.

## D2. Mark

The colour mark uses a pale blue rounded square with three blue task rows. The last row flows through a teal curve and arrow into a blue completion circle with a white check. The mark is maintained in `web/src/ui/icons/brand.svg`.

The mono mark keeps the three task rows, flow and completion check as two stroked paths. The simplified form is used for the Web mark and native vector drawables where a small, clear mark matters more than the full colour lockup.

The outlined `Listflow` wordmark is generated from the bundled Inter font and maintained in `web/src/ui/icons/wordmark.svg`. `scripts/brand-icons.mjs` remains the canonical asset-generation entry point.

## D3. Compatibility boundary

The visible identity changes in this proposal. Internal compatibility identifiers remain unchanged so existing deployments, data directories, API clients, MCP clients, deep links, migrations, Google Calendar connections and mobile shell wiring continue to work.

## D4. Generated assets

The source mark and wordmark generate the favicon, PWA icons, Apple touch icon, browser extension icons, deployment-template icons, store assets, iOS app icon, Android adaptive icons and files under `brand/`. Every generated file is recorded in `web/src/ui/icons/brand-icons.json`.
