import { useSyncExternalStore } from 'react'

export interface CallInfo { name: string; sub: string; lines?: string[]; lang?: 'hi' | 'pa' | 'en' }
interface UI { saathi: boolean; call?: CallInfo; toast?: { text: string; id: number } }
let ui: UI = { saathi: false }
const ls = new Set<() => void>()
const set = (p: Partial<UI>) => { ui = { ...ui, ...p }; ls.forEach((l) => l()) }
export const useUI = () => useSyncExternalStore((cb) => { ls.add(cb); return () => ls.delete(cb) }, () => ui)
export const openSaathi = () => set({ saathi: true })
export const closeSaathi = () => set({ saathi: false })
export const startCall = (c: CallInfo) => set({ call: c })
export const endCall = () => set({ call: undefined })
let tid = 0
export function toast(text: string) {
  const id = ++tid
  set({ toast: { text, id } })
  setTimeout(() => { if (ui.toast?.id === id) set({ toast: undefined }) }, 2600)
}
