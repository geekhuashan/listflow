# Design

## D1. Product name

The public product name is `TodoGarden`. `Todo` makes the application category immediately clear. `Garden` gives the open-source fork a distinct name without using a person's name or the upstream project's name as the product identity.

## D2. Mark

The mark is a rounded dark slate square containing a white task-list outline and an indigo check on the first item. The mono variant uses the current text colour for the list and the theme accent for the check. The mark is maintained in `web/src/ui/icons/brand.svg`.

The wordmark is an outlined `TodoGarden` path generated from Inter SemiBold and maintained in `web/src/ui/icons/wordmark.svg`. `scripts/brand-icons.mjs` remains the canonical asset-generation entry point.

## D3. Compatibility boundary

The visible identity changes in this proposal. Internal compatibility identifiers remain unchanged so existing deployments, data directories, API clients, MCP clients, deep links, migrations and mobile shell wiring continue to work. A later release can introduce a deliberate compatibility migration if a complete internal rename is worthwhile.

## D4. Generated assets

The source mark and wordmark generate the favicon, PWA icons, Apple touch icon, browser extension icons, deployment-template icons, store assets, iOS app icon, Android adaptive icons and files under `brand/`. Every generated file is recorded in `web/src/ui/icons/brand-icons.json`.

## D5. Default visible copy

An unbranded instance uses `TodoGarden` as its default name. Owner-configured instance branding still overrides that name. The Web page title and description, the default wordmark and generic push notification titles use TodoGarden.
