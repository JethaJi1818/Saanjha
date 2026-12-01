import { useStore } from './data/store'
import type { Lang } from './data/types'
export type { Lang }
export function useLang(): Lang { return useStore().settings.lang }
// local helper script shown beside English: Punjabi when chosen, otherwise Hindi
export const loc = (lang: Lang, hi: string, pa: string) => (lang === 'pa' ? pa : hi)
export function useTx() {
  const lang = useLang()
  return { lang, tx: (hi: string, pa: string) => loc(lang, hi, pa) }
}
