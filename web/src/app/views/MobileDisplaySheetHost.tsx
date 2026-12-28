// The host of the phone Display sheet, mounted once in the Shell: the sheet's own code
// loads the first time it opens (bundle budget).
import { Suspense } from 'react'
import { lazy } from '../../lib/lazy'
import { parseRoute, type Route } from '../router'
import { closeMobileDisplaySheet, scopeFromRoute, sheetStore } from './mobileDisplay'

const MobileDisplaySheet = lazy(() => import('./MobileDisplaySheet').then((m) => ({ default: m.MobileDisplaySheet })))

export function MobileDisplaySheetHost({ route }: { route: Route }) {
  const state = sheetStore.use()
  if (!state.open) return null
  const targetRoute = state.path ? parseRoute(state.path) : route
  const scope = scopeFromRoute(targetRoute) ?? scopeFromRoute(route) ?? { kind: 'inbox' }
  return <Suspense fallback={null}><MobileDisplaySheet key={'id' in scope ? scope.id : scope.kind} scope={scope} route={targetRoute} onClose={closeMobileDisplaySheet} /></Suspense>
}
