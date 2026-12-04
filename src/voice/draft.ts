// The load being put together, shared by the Send form, the price page and the Saathi call,
// so whatever the farmer says shows up on screen and whatever they tap reaches Saathi.
import { useSyncExternalStore } from 'react'
import type { Quote } from '../data/pricing'

export interface VoiceDraft {
  crop?: string
  kg?: number
  from?: string
  to?: string
  options?: Quote[]
  picked?: string // Quote.key
  v: number
  by?: 'voice' | 'hand'
}
let d: VoiceDraft = { v: 0 }
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())
export const getDraft = () => d
export function setDraft(p: Partial<VoiceDraft>, by: 'voice' | 'hand' = 'hand') {
  const touchesLoad = ['crop', 'kg', 'from', 'to'].some((k) => k in p && (p as any)[k] !== (d as any)[k])
  d = { ...d, ...(touchesLoad ? { options: undefined, picked: undefined } : {}), ...p, v: d.v + 1, by }
  emit()
}
export function clearDraft() { d = { v: d.v + 1 }; emit() }
export const useDraft = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => d)
export const draftComplete = (x: VoiceDraft = d) => !!(x.crop && x.kg && x.from && x.to)
export const pickedQuote = (x: VoiceDraft = d) => x.options?.find((q) => q.key === x.picked)
