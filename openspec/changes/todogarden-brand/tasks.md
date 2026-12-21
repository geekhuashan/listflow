# Tasks

## 1. Brand source and generated assets

- [x] 1.1 Replace the built-in mark with the TodoGarden task-list mark in `web/src/ui/icons/brand.svg`.
- [x] 1.2 Add the TodoGarden outlined wordmark in `web/src/ui/icons/wordmark.svg`.
- [x] 1.3 Update the asset generator metadata and regenerate every tracked brand output.
- [x] 1.4 Update brand tests for the new mark, colours and wordmark.

## 2. Visible product identity

- [x] 2.1 Change the Web title, description, default wordmark and default instance-name fallback to TodoGarden.
- [x] 2.2 Change generic service-worker notification titles to TodoGarden.
- [x] 2.3 Preserve upstream-compatible package paths, API identifiers, environment variables and mobile URL schemes.

## 3. Verification

- [x] 3.1 Run `node --test scripts/brand-icons.test.mjs`.
- [ ] 3.2 Run the Web build and the full repository checks.
- [ ] 3.3 Review the generated mark and lockups in light and dark Web contexts.
