// Whether the screen shown draws its own bar on a phone (OpenSpec change phone-ui-trial,
// design D2): the shell leaves its phone bar out while one does. A screen says so itself,
// because a route can show something else (a habit's page on the task route), which keeps
// the shell's bar. Both the phone screens and Settings say so, so it lives in src/lib.
import { useEffect } from 'react'
import { createStore } from './store'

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
