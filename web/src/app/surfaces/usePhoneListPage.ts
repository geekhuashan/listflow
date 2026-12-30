// The Android phone frame can draw an older copy of a list over the page. Its menu
// only knows the native actions and its Habits card has no day marks. Keep the frame,
// tab bar, add button and Back, and let the phone page draw the list and its menu.
// Tablets use a different two-pane layout, with a native sidebar and list.
import { shell } from '../../lib/shell'
import { useFrameState } from '../nativeFrame'

export function usePhoneListPage(): boolean {
  const frame = useFrameState()
  return frame.hosted && !frame.sidebar && shell()?.platform === 'android'
}
