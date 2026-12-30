// The toast primitive (OpenSpec changes bulk-edit D5 and moments-and-onboarding D9;
// design-system "Toast primitive"): one toast at a time, a new one replacing the last;
// one sentence and at most two controls, Undo first; ten seconds after a batch, five
// after one task's action, the timer paused while the pointer is over it or focus is
// inside and restarted when both leave. Tab reaches its controls, focus never moves
// into it by itself, Ctrl/⌘+Z outside a text field undoes. It never covers the focused
// element (useToastClearance). It slides up 8 px as it enters and fades out as it
// leaves (web-app "Overlay motion", motion-v2 D5); under reduced motion it only fades.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Button, Icon, Tooltip, ToastRegion, useToastClearance } from '../../ui'
import { redoBatch, undoBatch, undoTaskCount, type StepOptions, type UndoResult } from '../../lib/undo'
import { useUndoHistory } from '../../lib/undoHistory'
import { cancelDepartures, emphasisMs, noMotion, prefersReducedMotion, withListTransition } from '../motion'
import { ACTION_TOAST_MS, bulkToast, hideBulkToast, showBulkToast, updateBulkToast, useBulkToast, useToastTimer, type BulkToast } from './toastStore'
import { useShortcutScope } from '../shortcuts'
import { t } from '../../lib/i18n'
import { useResetOnChange } from '../../lib/useResetOnChange'

export const TOAST_MS = 10_000

/** A batch's own label without its final full stop, so the feedback adds exactly one. */
const stepName = (label: string) => label.trim().replace(/[.!?。！？]+$/u, '')

/**
 * What an undo or redo says it did (undo-history "Descriptive feedback"): the step's name
 * when the batch recorded one ("Undone: 3 tasks completed."), else how much it restored,
 * then anything it kept because it changed again since.
 */
function stepMessage(r: UndoResult, redo: boolean): string {
  const base = r.label
    ? (redo ? t('Redone: {step}.', { step: stepName(r.label) }) : t('Undone: {step}.', { step: stepName(r.label) }))
    : r.restored === 1 && r.skipped.length === 0
      ? (redo ? t('Redone.') : t('Undone.'))
      : (redo ? t('Redone: {n} restored.', { n: r.restored }) : t('Undone: {n} restored.', { n: r.restored }))
  return r.skipped.length ? `${base} ${t('Kept because they were changed again since: {items}.', { items: r.skipped.join(', ') })}` : base
}

export async function undoToast(undoId: string, opts: StepOptions = {}): Promise<void> {
  // Undo during a completion sequence keeps the row in place (motion-v2 D2).
  cancelDepartures()
  // Redoable the instant the undo starts, so Ctrl+Shift+Z fires without waiting for the list
  // transition or the live query (#1488); the id is known upfront.
  updateBulkToast({ redoId: undoId, completion: undefined })
  // The rows Undo brings back or moves slide into place, up to the cap (motion-v2 D4).
  const r = await withListTransition(await undoTaskCount(undoId), () => undoBatch(undoId, opts))
  // A keyboard step that moved on to the next batch offers that batch's redo.
  if (r.id && r.id !== undoId) updateBulkToast({ redoId: r.id })
  const message = stepMessage(r, false)
  // The toast is still up (the button was used): show the result and keep the redo offer.
  // The toast is gone (a keyboard or palette undo past its deadline): a fresh message with
  // no button and no new deadline, so the change is never silent (undo-history D7).
  if (bulkToast()) updateBulkToast({ undoId: null, result: message })
  else showBulkToast(message, null, { ttl: ACTION_TOAST_MS })
}

/** Redo (multi-step undo/redo, #1488): re-applies the batch undone last, with the same motion and feedback as Undo. */
export async function redoToast(redoId: string, opts: StepOptions = {}): Promise<void> {
  cancelDepartures()
  // Undoable again the instant the redo starts (and its Undo control returns), so Ctrl+Z fires at once.
  updateBulkToast({ undoId: redoId, redoId: null })
  const r = await withListTransition(await undoTaskCount(redoId), () => redoBatch(redoId, opts))
  if (r.id && r.id !== redoId) updateBulkToast({ undoId: r.id })
  const message = stepMessage(r, true)
  // Keep the undo offer on a toast that is still up; otherwise a fresh button-less message.
  if (bulkToast()) updateBulkToast({ result: message })
  else showBulkToast(message, null, { ttl: ACTION_TOAST_MS })
}

/** Drawn on the dark side's tokens in both modes (`data-theme="dark"`), so it stands out from the page and follows the dark theme. */
const TOAST_CLASS = 'ui-toast relative pointer-events-auto flex min-h-12 items-center gap-2.5 rounded-popover border border-strong bg-hover px-3.5 py-2 text-prose font-medium text-strong shadow-3'

function isPositiveToast(message: string): boolean {
  const lower = message.toLowerCase()
  return lower.includes('complete') || lower.includes('added') || lower.includes('done') ||
    lower.includes('restored') || lower.includes('undone') ||
    message.includes('完成') || message.includes('已添加') || message.includes('已恢复')
}

/** The toast that just closed, kept for its exit (three quarters of the emphasis duration). */
function useLeaving(toast: BulkToast | null): BulkToast | null {
  const [prev, setPrev] = useState(toast)
  const [leaving, setLeaving] = useState<BulkToast | null>(null)
  if (prev !== toast) {
    setPrev(toast)
    setLeaving(!toast && prev && !noMotion() ? prev : null)
  }
  useEffect(() => {
    if (!leaving) return
    const timer = setTimeout(() => setLeaving(null), emphasisMs() * 0.75)
    return () => clearTimeout(timer)
  }, [leaving])
  return leaving
}

// Short, deterministic arcs around the existing confirmation. No JS timer.
const spray = [
  [-15, -46], [-8, -84], [6, -55], [13, -104], [26, -70],
  [44, -117], [52, -52], [65, -86], [90, -61], [108, -89],
]

function CompletionMark({ five }: { five: boolean }) {
  return (
    <span aria-hidden="true" data-completion={five ? 'five' : 'done'} className="relative flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent">
      {five ? <strong className="text-meta">5</strong> : <Icon name="check" size="xs" />}
    </span>
  )
}

// A sixth tick can arrive before even the first particle takes off. The live
// message and Undo must change immediately, while these same nodes finish.
// The last particle on the second side has the longest CSS delay.
function CompletionFlight({ five }: { five: boolean }) {
  const [landed, setLanded] = useState(false)
  if (!five && (landed || noMotion() || prefersReducedMotion())) return null
  return (
    <span aria-hidden="true" data-theme="dark" className="pointer-events-none absolute inset-x-3 top-0 sm:inset-x-0">
      {['start', 'end'].map(side => (
        <span aria-hidden="true" key={side} data-spray={side}>
          {spray.map(([x, y], i) => (
            <i key={i} style={{ '--x': `${x}px`, '--y': `${y}px`, '--i': i } as CSSProperties}
              onAnimationEnd={side === 'end' && i === spray.length - 1 ? () => setLanded(true) : undefined} />
          ))}
        </span>
      ))}
    </span>
  )
}

export function UndoToast() {
  const active = useBulkToast()
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  // After Undo the result reads for one task's action time (issue 348).
  useToastTimer(active?.key, active?.result, active?.result ? ACTION_TOAST_MS : active?.ttl ?? TOAST_MS, hovered || focused)
  useResetOnChange([active?.key], () => { setHovered(false); setFocused(false) })
  const region = useRef<HTMLDivElement>(null)
  // Undo removes its own button while it has focus, and the browser may not report that
  // focus left (issue 348): a new message reads the hold from the page, not from events.
  useEffect(() => {
    const el = region.current?.querySelector('[data-bulk-toast]')
    if (!el) return
    setFocused(el.contains(document.activeElement))
    // Android can keep :hover after a finger leaves. Only a real pointer
    // entering can pause the timer, a sticky CSS state cannot restart a hold.
    if (!el.matches(':hover')) setHovered(false)
  }, [active?.result])
  /** Where focus was before it entered the toast, to give it back on dismiss. */
  const returnTo = useRef<HTMLElement | null>(null)
  const dismiss = (key: number) => {
    const inside = !!region.current?.contains(document.activeElement)
    hideBulkToast(key)
    if (inside && returnTo.current?.isConnected) returnTo.current.focus()
  }
  const leaving = useLeaving(active)
  const toast = active ?? leaving
  const side = useToastClearance(region, !!toast)
  const undoId = active?.undoId ?? null
  const history = useUndoHistory()
  // Multi-step undo/redo (#1488): Ctrl/⌘+Z and Ctrl/⌘+Shift+Z (and Ctrl+Y) reach the whole
  // batch log, not only the batch this toast shows. The toast's undoId/redoId are synchronous
  // fallbacks, so each direction fires the instant the offer appears, before the live query catches up.
  // Either may be stale on a fast second press, so the step reads the stack as it stands (`latest`).
  const undoTop = history.undo?.id ?? undoId
  const redoTop = history.redo?.id ?? active?.redoId ?? null
  useShortcutScope('global', {
    'global.undo': () => { if (!undoTop) return false; void undoToast(undoTop, { latest: true }) },
    'global.redo': () => { if (!redoTop) return false; void redoToast(redoTop, { latest: true }) },
  }, { enabled: !!(undoTop || redoTop) })
  if (!toast) return null
  // Fade the same layout in place. The exiting controls keep the message and
  // the five in position, but stop accepting input or announcements at once.
  const live = active ? '' : undefined
  const messageText = toast.result ?? toast.label
  return (
    <ToastRegion label={t('Last action')} side={side} regionRef={region}>
      {toast.flight !== undefined && toast.completion && !toast.result && (
        <CompletionFlight key={`flight-${toast.flight}`} five={toast.completion === 'five'} />
      )}
      <div key={toast.key} data-theme="dark" className={TOAST_CLASS} data-bulk-toast={live}
        data-closing={active ? undefined : ''} aria-hidden={!active || undefined} inert={!active}
        onPointerEnter={(e) => setHovered(e.pointerType !== 'touch')} onPointerLeave={() => setHovered(false)}
        onFocus={(e) => {
          setFocused(true)
          const from = e.relatedTarget as HTMLElement | null
          if (from && !e.currentTarget.contains(from)) returnTo.current = from
        }}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false) }}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); dismiss(toast.key) } }}>
        {toast.completion && !toast.result ? <CompletionMark five={toast.completion === 'five'} /> : isPositiveToast(messageText) && (
          <span aria-hidden="true" className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-(--ot-line-strong) text-strong">
            <Icon name="check" size="xs" />
          </span>
        )}
        <p role={active ? 'status' : undefined} className={toast.completion && !toast.result ? 'min-w-0 flex-1 text-balance break-keep wrap-anywhere' : 'min-w-0 flex-1'}>{messageText}</p>
        {toast.undoId && (
          <Tooltip label={t('Undo')} shortcut="Ctrl+Z">
            <Button variant="ghost" size="sm" className="px-2.5 py-1 font-semibold text-accent hover:bg-(--ot-line-strong) hover:text-on-accent-soft" data-toast-undo={live} onClick={() => void undoToast(toast.undoId!)}>{t('Undo')}</Button>
          </Tooltip>
        )}
        {toast.action && !toast.result && (
          <Button variant="ghost" size="sm" className="px-2.5 py-1 font-semibold text-accent hover:bg-(--ot-line-strong) hover:text-on-accent-soft" data-toast-action={live}
            onClick={() => { toast.action!.run(); hideBulkToast(toast.key) }}>{toast.action.label}</Button>
        )}
        {toast.second && !toast.result && (
          <Button variant="ghost" size="sm" className="px-2.5 py-1 font-semibold text-accent hover:bg-(--ot-line-strong) hover:text-on-accent-soft" data-toast-second={live}
            onClick={() => toast.second!.run()}>{toast.second.label}</Button>
        )}
        {/* Dismiss is not one of the toast's two actions: it only closes it (app-shell "Notices are toasts"). */}
        <Tooltip label={t('Dismiss')} shortcut="Esc">
          <Button variant="ghost" size="sm" className="-me-1 px-1 py-1 text-muted hover:bg-(--ot-line-strong) hover:text-strong" aria-label={t('Dismiss')} data-toast-dismiss={live}
            onClick={() => dismiss(toast.key)}><Icon name="x" size="sm" /></Button>
        </Tooltip>
      </div>
    </ToastRegion>
  )
}
