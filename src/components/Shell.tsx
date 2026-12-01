import { NavLink, useNavigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useStore, me, wallet } from '../data/store'
import { inr } from '../lib'
import { openSaathi } from '../ui'
import { Loc } from './Loc'
import { Bell, ClipboardList, House, MapIcon, Package, CirclePlus, TrendingUp, User, Wallet } from './Icons'
import { ChevronLeft } from 'lucide-react'
import { ThemeToggle } from './ThemeToggle'

export function Mark({ size = 26 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden>
      <path d="M16 1L23 8L16 15L9 8Z" fill="#f2b705" /><path d="M8 9L15 16L8 23L1 16Z" fill="#c2255c" />
      <path d="M24 9L31 16L24 23L17 16Z" fill="#2f8a64" /><path d="M16 17L23 24L16 31L9 24Z" fill="#f2b705" />
    </svg>
  )
}

export function MicIcon({ size = 30, color = '#fff' }: { size?: number; color?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill={color} aria-hidden>
      <path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12h-2z" />
    </svg>
  )
}

export function Top({ title, back }: { title?: string; back?: boolean | string }) {
  const s = useStore()
  const nav = useNavigate()
  const u = me()
  if (!u) return null
  const unread = s.notices.filter((n) => n.userId === u.id && !n.read).length
  const w = wallet(u.id)
  return (
    <header className="top">
      {back ? (
        <button className="back" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))} aria-label="Back"><ChevronLeft size={24} strokeWidth={2.4} />{title}</button>
      ) : (
        <div className="brand"><Mark />saanjha</div>
      )}
      {u.role === 'driver' && !back && <NavLink to="/driver" className={'status-chip ' + (u.online !== false ? 'on' : 'off')} title={u.online !== false ? 'Online' : 'Offline'} aria-label={u.online !== false ? 'You are online' : 'You are offline'}>{u.online !== false ? 'Online' : 'Offline'}</NavLink>}
      <div className="sp" />
      <NavLink to="/wallet" className="walletchip" aria-label="Wallet"><Wallet size={17} strokeWidth={2.4} />{inr(w.balance)}</NavLink>
      <ThemeToggle />
      <NavLink to="/notices" className="iconbtn" aria-label="Notifications"><Bell size={21} />{unread > 0 && <span className="dot">{unread}</span>}</NavLink>
    </header>
  )
}

export function Nav() {
  const u = me()
  if (!u) return null
  const items: [string, typeof House, string][] = u.role === 'farmer'
    ? [['/farmer', House, 'Home'], ['/farmer/post', CirclePlus, 'Send'], ['', House, ''], ['/farmer/loads', Package, 'My loads'], ['/profile', User, 'Profile']]
    : [['/driver', ClipboardList, 'Trips'], ['/driver/active', MapIcon, 'Current'], ['', House, ''], ['/driver/earnings', TrendingUp, 'Earnings'], ['/profile', User, 'Profile']]
  return (
    <nav className="nav">
      {items.map(([to, Ic, l]) => to === '' ? (
        <button key="mic" className="navmic" onClick={openSaathi} aria-label="Talk to Saathi"><span className="m"><MicIcon size={28} color="#1a1612" /></span><span className="hi"><Loc hi="बोलें" pa="ਬੋਲੋ" /> · Speak</span></button>
      ) : (
        <NavLink key={to} to={to} end className={({ isActive }) => (isActive ? 'on' : '')}><span className="ic"><Ic size={22} /></span>{l}</NavLink>
      ))}
    </nav>
  )
}

// voice lives in the centre of the bottom bar; kept for screens without a nav bar
export function Fab() {
  return <button className="fab" onClick={openSaathi} aria-label="Talk to Saathi"><MicIcon size={30} color="#1a1612" /></button>
}

export function Screen({ children, title, back, nav = true, fab = true }: { children: ReactNode; title?: string; back?: boolean | string; nav?: boolean; fab?: boolean }) {
  return (
    <div className={'app' + (nav ? '' : ' nonav')}>
      <Top title={title} back={back} />
      {children}
      {nav && <Nav />}
      {!nav && fab && <Fab />}
    </div>
  )
}

export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  if (!open) return null
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet"><div className="grab" />{children}</div>
    </div>
  )
}
