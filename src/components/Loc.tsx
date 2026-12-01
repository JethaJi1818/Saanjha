import { useLang } from '../i18n'
// helper text shown beside English: Punjabi when chosen, otherwise Hindi
export function Loc({ hi, pa }: { hi: string; pa: string }) {
  return <>{useLang() === 'pa' ? pa : hi}</>
}
