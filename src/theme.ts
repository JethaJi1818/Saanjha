import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'
const KEY = 'saanjha:theme'
const subs = new Set<() => void>()

function read(): Theme {
  try { return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light' } catch { return 'light' }
}
let current: Theme = read()

function apply(t: Theme) {
  const el = document.documentElement
  el.dataset.theme = t
  el.style.colorScheme = t
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#12110e' : '#f6efe2')
}
apply(current)

export function setTheme(t: Theme) {
  current = t
  try { localStorage.setItem(KEY, t) } catch { /* private mode */ }
  apply(t)
  subs.forEach((f) => f())
}
export const toggleTheme = () => setTheme(current === 'dark' ? 'light' : 'dark')
export function useTheme() {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => current)
}
