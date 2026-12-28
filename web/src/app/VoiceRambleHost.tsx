// The host of the voice capture dialog, mounted once in the Shell. The dialog loads the
// first time it opens (bundle budget).
import { Suspense, useEffect, useState } from 'react'
import { lazy } from '../lib/lazy'
import type { Route } from './router'
import { setRambleListener, type RambleOpenOptions } from './voiceRamble'

const VoiceRambleDialog = lazy(() => import('./VoiceRambleDialog').then((m) => ({ default: m.VoiceRambleDialog })))

export function VoiceRambleHost({ route }: { route: Route }) {
  const [open, setOpen] = useState(false)
  const [opts, setOpts] = useState<RambleOpenOptions>({})

  useEffect(() => {
    setRambleListener((next) => {
      setOpts(next)
      setOpen(true)
    })
    return () => setRambleListener(null)
  }, [])

  // Support launching directly from Android Home Widget or deep link (`/?ramble=1`).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('ramble') === '1') {
      params.delete('ramble')
      const clean = window.location.pathname + (params.toString() ? `?${params.toString()}` : '') + window.location.hash
      window.history.replaceState(null, '', clean)
      setOpts({ autoRecord: true, projectId: route.view === 'project' ? route.id : null })
      setOpen(true)
    }
  }, [route])

  if (!open) return null
  const defaultProjectId = opts.projectId !== undefined ? opts.projectId : route.view === 'project' ? route.id : null
  return <Suspense fallback={null}><VoiceRambleDialog defaultProjectId={defaultProjectId} autoRecord={opts.autoRecord !== false} onClose={() => setOpen(false)} /></Suspense>
}
