import { setSetting } from '../data/store'
import { useLang } from '../i18n'
import type { Lang } from '../data/types'

const FULL: [Lang, string][] = [['hi', 'हिंदी'], ['pa', 'ਪੰਜਾਬੀ'], ['en', 'English']]
const SHORT: [Lang, string][] = [['hi', 'हिं'], ['pa', 'ਪੰ'], ['en', 'EN']]

export function LangSwitch({ compact = false, className = 'seg' }: { compact?: boolean; className?: string }) {
  const lang = useLang()
  return (
    <div className={className} role="group" aria-label="Language">
      {(compact ? SHORT : FULL).map(([k, label]) => (
        <button key={k} className={lang === k ? 'on' : ''} onClick={() => setSetting('lang', k)} aria-pressed={lang === k}>{label}</button>
      ))}
    </div>
  )
}
