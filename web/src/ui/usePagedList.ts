import { canPage, phoneBoardKey } from '../lib/phoneLayout'
import { useMetaRead } from '../lib/localData'
import { useWide } from './overlay/stack'

// Key the stored value too. A live query can return the previous route's value
// for one render while it subscribes to the new key.
export function usePagedList(view: string) {
  const wide = useWide()
  const choice = useMetaRead<string>(phoneBoardKey(canPage(view) ? view : 'other'), '')
  return !wide && canPage(view) && choice === view
}
