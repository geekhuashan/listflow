# Design: native-quick-add-defaults

## D1. Defaults from the add itself

The host works them out with `withListDefaults`, the function that fills the saved task, and sends their words. An app older than the field ignores it; an app newer than its server shows the tool's name, as before.

## D2. One row

The × sits in the chip of the row that is there (as on Android) rather than in a second row of chips. What has no tool (a repeat, a deadline) gets a chip after Project. Interface budget: unchanged.

## D3. The check forgets the tap

A completed row leaves through the overlay while its view still says open. When it returns, the row's state never changed, so the drawn tap stayed. The list counts what may bring a row back (Undo, a refused intent, a timeout), and the check drops its local state then.
