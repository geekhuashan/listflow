# Tasks

- [x] Add the separate cursor condition to `cycle.run`.
- [x] Add the test-only server modes and regression tests.
- [x] Run the focused calsync tests, build the web app and Go binary.
- [x] Run the documentation checks and verify the public TodoGarden instance after restart.
- [ ] Run the full `make check` suite. It currently stops in unrelated `internal/httpapi` tests for CalDAV Push, external calendar feeds, webhook private-target policy and free-time fixtures. The focused `internal/calsync` suite passes.
