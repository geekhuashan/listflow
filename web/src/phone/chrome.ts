// What a phone screen tells the shell (OpenSpec change phone-ui-trial, design D2):
// that it draws its own bar, so the shell leaves its phone bar out while the screen
// is shown. A screen says so itself, because a route can show something else (a
// habit's page on the task route), which keeps the shell's bar.
import { useEffect } from 'react'
import { createStore } from '../lib/store'
import { resettable } from '../lib/moduleState'

const ownBar = createStore<number>('phoneOwnBar', 0)

/** Whether a phone screen with its own bar is shown. */
export function usePhoneOwnBar(): boolean {
  return ownBar.use() > 0
}

/** For a phone screen: it draws its own bar while mounted. */
export function useOwnBar(): void {
  useEffect(() => {
    ownBar.set(ownBar.get() + 1)
    return () => ownBar.set(Math.max(0, ownBar.get() - 1))
  }, [])
}

// Search on a phone list's bar (calm-mobile): the tab bar has Projects where Search was,
// so the page's bar opens search. The shell hands over how it opens.
let searchOpener: (() => void) | null = null
/** For the shell: what Search on a phone page's bar does. */
export function setPhoneSearch(open: (() => void) | null): void { searchOpener = open }
/** Opens search from a phone page's bar. */
export function openPhoneSearch(): void { searchOpener?.() }
resettable('phoneSearch', () => { searchOpener = null })
