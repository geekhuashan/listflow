// What a phone screen shares with the shell: that it draws its own bar (lib/ownBar.ts),
// and how its bar opens search.
import { resettable } from '../lib/moduleState'

export { useOwnBar, usePhoneOwnBar } from '../lib/ownBar'

// Search on a phone list's bar (calm-mobile): the tab bar has Projects where Search was,
// so the page's bar opens search. The shell hands over how it opens.
let searchOpener: (() => void) | null = null
/** For the shell: what Search on a phone page's bar does. */
export function setPhoneSearch(open: (() => void) | null): void { searchOpener = open }
/** Opens search from a phone page's bar. */
export function openPhoneSearch(): void { searchOpener?.() }
resettable('phoneSearch', () => { searchOpener = null })
