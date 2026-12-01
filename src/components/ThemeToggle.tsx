import { Moon, Sun } from 'lucide-react'
import { setTheme, toggleTheme, useTheme } from '../theme'

// Round icon button used in headers
export function ThemeToggle({ className = 'iconbtn' }: { className?: string }) {
  const t = useTheme()
  const dark = t === 'dark'
  return (
    <button className={className + ' themebtn'} onClick={toggleTheme} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} title={dark ? 'Light mode' : 'Dark mode'}>
      {dark ? <Sun size={20} /> : <Moon size={20} />}
    </button>
  )
}

// Light / Dark segmented control for Profile
export function ThemeSwitch() {
  const t = useTheme()
  return (
    <div className="seg">
      <button className={t === 'light' ? 'on' : ''} onClick={() => setTheme('light')} aria-pressed={t === 'light'}><Sun size={18} className="i" /> Light</button>
      <button className={t === 'dark' ? 'on' : ''} onClick={() => setTheme('dark')} aria-pressed={t === 'dark'}><Moon size={18} className="i" /> Dark</button>
    </div>
  )
}
