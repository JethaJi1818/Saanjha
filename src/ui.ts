import { useSyncExternalStore } from 'react'
import { talkAvailable } from './voice/call'

export interface CallInfo { name: string; sub: string; lines?: string[]; lang?: 'hi' | 'pa' | 'en' }
interface UI { saathi: boolean; calling: boolean; call?: CallInfo; toast?: { text: string; id: number } }
let ui: UI = { saathi: false, calling: false }
const ls = new Set<() => void>()
const set = (p: Partial<UI>) => { ui = { ...ui, ...p }; ls.forEach((l) => l()) }
export const useUI = () => useSyncExternalStore((cb) => { ls.add(cb); return () => ls.delete(cb) }, () => ui)
/** Saathi is call-first: a hands-free call led by the Lyzr agent; the classic chat panel is the fallback */
export const openSaathi = () => (talkAvailable() ? set({ calling: true, saathi: false }) : set({ saathi: true, calling: false }))
export const openClassicSaathi = () => set({ saathi: true, calling: false })
export const closeSaathi = () => set({ saathi: false })
export const hangUpSaathi = () => set({ calling: false })
export const startCall = (c: CallInfo) => set({ call: c })
export const endCall = () => set({ call: undefined })
let tid = 0
export function toast(text: string) {
  const id = ++tid
  set({ toast: { text, id } })
  setTimeout(() => { if (ui.toast?.id === id) set({ toast: undefined }) }, 2600)
}
