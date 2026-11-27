import { NavLink, useNavigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useStore, me, wallet } from '../data/store'
import { inr } from '../lib'
import { openSaathi } from '../ui'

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
        <button className="back" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))} aria-label="Back"><b>‹</b>{title}</button>
      ) : (
        <div className="brand"><Mark />saanjha<i>.</i></div>
      )}
      <div className="sp" />
      <NavLink to="/wallet" className="walletchip" aria-label="Wallet">👛 {inr(w.balance)}</NavLink>
      <NavLink to="/notices" className="iconbtn" aria-label="Notifications">🔔{unread > 0 && <span className="dot">{unread}</span>}</NavLink>
    </header>
  )
}

export function Nav() {
  const u = me()
  if (!u) return null
  const items = u.role === 'farmer'
    ? [['/farmer', '🏠', 'Home'], ['/farmer/post', '➕', 'Send'], ['/farmer/loads', '📦', 'My loads'], ['/wallet', '👛', 'Wallet'], ['/profile', '👤', 'Me']]
    : [['/driver', '📋', 'Trips'], ['/driver/active', '🗺️', 'Current'], ['/driver/earnings', '📈', 'Earnings'], ['/wallet', '👛', 'Wallet'], ['/profile', '👤', 'Me']]
  return (
    <nav className="nav">
      {items.map(([to, ic, l]) => (
        <NavLink key={to} to={to} end className={({ isActive }) => (isActive ? 'on' : '')}><span className="ic">{ic}</span>{l}</NavLink>
      ))}
    </nav>
  )
}

export function Fab() {
  return <button className="fab" onClick={openSaathi} aria-label="Talk to Saathi"><MicIcon size={30} color="#1a1612" /></button>
}

export function Screen({ children, title, back, nav = true, fab = true }: { children: ReactNode; title?: string; back?: boolean | string; nav?: boolean; fab?: boolean }) {
  return (
    <div className={'app' + (nav ? '' : ' nonav')}>
      <Top title={title} back={back} />
      {children}
      {nav && <Nav />}
      {fab && <Fab />}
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
