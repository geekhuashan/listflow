// Opens the voice capture dialog from any surface; the dialog itself loads on first use.

export interface RambleOpenOptions {
  projectId?: string | null
  autoRecord?: boolean
}

type Listener = (opts: RambleOpenOptions) => void
let listener: Listener | null = null

/** For the host: what opening does; null when it leaves. */
export function setRambleListener(next: Listener | null): void { listener = next }

/** Opens the online Google Gemini voice-to-list dialog (Todoist's Ramble). */
export function openVoiceRamble(opts: RambleOpenOptions = {}): void {
  listener?.({ autoRecord: true, ...opts })
}
