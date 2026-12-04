// Shell, tables, drawers and the small bits of state the HQ team changes (assignments, resolved alerts).
import { ReactNode, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { Link, NavLink } from 'react-router-dom'
import {
  AlertTriangle, ArrowDown, ArrowUp, Bot, CheckCircle2, ChevronLeft, ChevronRight, Gauge, IndianRupee, LayoutGrid, Route as RouteIcon,
  Settings2, Shuffle, Sprout, Truck, X, BarChart3, OctagonAlert, Info,
} from 'lucide-react'
import { hq, Severity, MIN } from './data'

/* ---------------- HQ-only state ---------------- */
interface HQState { assigned: Record<string, string>; merged: Record<string, string>; resolved: Record<string, boolean>; toast?: string; v: number }
let st: HQState = { assigned: {}, merged: {}, resolved: {}, v: 0 }
const subs = new Set<() => void>()
const emit = () => { st = { ...st, v: st.v + 1 }; subs.forEach((f) => f()) }
export const useHQ = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => st)
let toastT: number | undefined
export function toast(msg: string) {
  st.toast = msg; emit()
  clearTimeout(toastT); toastT = window.setTimeout(() => { st.toast = undefined; emit() }, 3200)
}
export function assign(tripId: string, driverId: string) { st.assigned = { ...st.assigned, [tripId]: driverId }; emit() }
export function merge(a: string, b: string) { st.merged = { ...st.merged, [a]: b, [b]: a }; emit() }
export function resolveAlert(id: string, v = true) { st.resolved = { ...st.resolved, [id]: v }; emit() }
export const isResolved = (id: string, base: boolean) => st.resolved[id] ?? base

/* demo clock: starts at the generated "now" and runs in real time */
const t0 = Date.now()
export const hqNow = () => hq().now + (Date.now() - t0)
export function useHQNow(ms = 15000) {
  const [n, setN] = useState(hqNow())
  useEffect(() => { const t = setInterval(() => setN(hqNow()), ms); return () => clearInterval(t) }, [ms])
  return n
}

/* ---------------- shell ---------------- */
const NAV: { group: string; items: { to: string; label: string; icon: ReactNode; end?: boolean; badge?: () => number }[] }[] = [
  { group: 'Run the day', items: [
    { to: '/admin', label: 'Overview', icon: <LayoutGrid size={18} />, end: true },
    { to: '/admin/trips', label: 'Trips', icon: <RouteIcon size={18} /> },
    { to: '/admin/matching', label: 'Matching desk', icon: <Shuffle size={18} />, badge: () => hq().trips.filter((t) => t.day === 0 && t.status === 'open' && !st.assigned[t.id] && !st.merged[t.id]).length },
    { to: '/admin/alerts', label: 'Alerts', icon: <AlertTriangle size={18} />, badge: () => hq().alerts.filter((a) => !isResolved(a.id, a.resolved) && (a.severity === 'critical' || a.severity === 'serious')).length },
  ] },
  { group: 'People', items: [
    { to: '/admin/farmers', label: 'Farmers', icon: <Sprout size={18} /> },
    { to: '/admin/drivers', label: 'Drivers', icon: <Truck size={18} /> },
  ] },
  { group: 'Numbers', items: [
    { to: '/admin/analytics', label: 'Analytics', icon: <BarChart3 size={18} /> },
    { to: '/admin/payments', label: 'Payments', icon: <IndianRupee size={18} /> },
    { to: '/admin/saathi', label: 'Saathi AI calls', icon: <Bot size={18} /> },
  ] },
  { group: 'Setup', items: [
    { to: '/admin/pricing', label: 'Pricing', icon: <Settings2 size={18} /> },
  ] },
]

export function Shell({ children }: { children: ReactNode }) {
  const s = useHQ()
  useEffect(() => {
    const prev = document.title
    document.title = 'Saanjha HQ'
    return () => { document.title = prev }
  }, [])
  return (
    <div className="hq">
      <div className="hq-grid">
        <aside className="hq-side">
          <div className="hq-brand"><Mark /><div>Saanjha HQ<small>Ludhiana district</small></div></div>
          {NAV.map((g) => (
            <div className="hq-group" key={g.group}>
              <span>{g.group}</span>
              {g.items.map((it) => {
                const b = it.badge?.() ?? 0
                return <NavLink key={it.to} to={it.to} end={it.end} className={({ isActive }) => 'hq-nav' + (isActive ? ' on' : '')}>{it.icon}{it.label}{b > 0 && <span className="count" aria-label={`${b} need action`}>{b}</span>}</NavLink>
              })}
            </div>
          ))}
          <div className="hq-side-foot">
            Sample data for the pitch. The farmer and driver apps run on their own.
            <br /><Link to="/login"><ChevronLeft size={15} />Back to app login</Link>
          </div>
        </aside>
        <main className="hq-main">{children}</main>
      </div>
      {s.toast && <div className="hq-toast" role="status">{s.toast}</div>}
    </div>
  )
}

function Mark() {
  // two paths merging into one: shared loads, one tempo
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden>
      <rect width="30" height="30" rx="8" fill="#f2b705" />
      <path d="M7 9c4 0 6 3 8 6M7 21c4 0 6-3 8-6m0 0h8" stroke="#222a63" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <circle cx="23" cy="15" r="2.4" fill="#222a63" />
    </svg>
  )
}

export function PageHead({ title, sub, right }: { title: string; sub?: ReactNode; right?: ReactNode }) {
  const now = useHQNow()
  return (
    <header className="hq-head">
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      <div className="hq-asof">
        {right}
        <span className="hq-live" aria-hidden />
        Live, {new Date(now).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}, {new Date(now).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
      </div>
    </header>
  )
}

/* ---------------- KPI band ---------------- */
export interface KPI { label: string; value: string; delta?: { text: string; dir?: 'up' | 'down' | 'flat'; good?: boolean }; spark?: ReactNode; note?: string }
export function KPIs({ items }: { items: KPI[] }) {
  return (
    <div className={'hq-kpis' + (items.length === 4 ? ' k4' : items.length === 5 ? ' k5' : '')}>
      {items.map((k) => (
        <div className="hq-kpi" key={k.label}>
          <div className="l">{k.label}</div>
          <div className="v">{k.value}</div>
          {k.delta && (
            <div className={'d ' + (k.delta.good === undefined ? '' : k.delta.good ? 'up' : 'down')}>
              {k.delta.dir === 'up' ? <ArrowUp size={13} /> : k.delta.dir === 'down' ? <ArrowDown size={13} /> : null}{k.delta.text}
            </div>
          )}
          {k.note && !k.delta && <div className="d">{k.note}</div>}
          {k.spark}
        </div>
      ))}
    </div>
  )
}
export function delta(cur: number, prev: number, higherIsGood = true, suffix = 'vs last week'): KPI['delta'] {
  if (!prev) return undefined
  const p = Math.round(((cur - prev) / prev) * 100)
  const dir = p > 0 ? 'up' : p < 0 ? 'down' : 'flat'
  return { text: `${Math.abs(p)}% ${suffix}`, dir, good: p === 0 ? undefined : (p > 0) === higherIsGood }
}

/* ---------------- status chips ---------------- */
export const STATUS_COLOR: Record<string, string> = {
  open: '#f47230', waiting: '#f47230', accepted: '#8a93c9', matched: '#8a93c9', picking: '#6a4ce2', picked: '#6a4ce2', in_transit: '#257de0', delivered: '#0aac23', cancelled: '#b7bdcc',
}
export function Status({ s, label }: { s: string; label: string }) {
  return <span className="hq-st"><i style={{ background: STATUS_COLOR[s] ?? '#8a90a4' }} />{label}</span>
}
const SEV_ICON: Record<Severity, ReactNode> = { critical: <OctagonAlert size={13} />, serious: <AlertTriangle size={13} />, warning: <Info size={13} />, good: <CheckCircle2 size={13} /> }
const SEV_LABEL: Record<Severity, string> = { critical: 'Critical', serious: 'Serious', warning: 'Watch', good: 'Resolved itself' }
export function Sev({ s }: { s: Severity }) { return <span className={'hq-sev ' + s}>{SEV_ICON[s]}{SEV_LABEL[s]}</span> }
export const sevIcon = (s: Severity) => SEV_ICON[s]

/* ---------------- sortable, paged table ---------------- */
export interface Col<T> { key: string; head: string; cell: (r: T) => ReactNode; sort?: (r: T) => number | string; num?: boolean; width?: number }
export function Table<T>({ rows, cols, onRow, pageSize = 14, initialSort, empty = 'Nothing matches these filters.', rowKey }: {
  rows: T[]; cols: Col<T>[]; onRow?: (r: T) => void; pageSize?: number; initialSort?: { key: string; desc?: boolean }; empty?: string; rowKey: (r: T) => string
}) {
  const [sort, setSort] = useState(initialSort)
  const [page, setPage] = useState(0)
  useEffect(() => setPage(0), [rows.length])
  const sorted = useMemo(() => {
    const c = cols.find((x) => x.key === sort?.key)
    if (!c?.sort) return rows
    const f = c.sort
    return [...rows].sort((a, b) => { const x = f(a), y = f(b); const r = x < y ? -1 : x > y ? 1 : 0; return sort!.desc ? -r : r })
  }, [rows, sort, cols])
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const view = sorted.slice(page * pageSize, page * pageSize + pageSize)
  return (
    <>
      <div className="hq-tablewrap">
        <table className="hq-table">
          <thead><tr>{cols.map((c) => (
            <th key={c.key} className={(c.num ? 'num ' : '') + (c.sort ? 'sort' : '')} style={{ width: c.width }}
              onClick={() => c.sort && setSort(sort?.key === c.key ? { key: c.key, desc: !sort.desc } : { key: c.key, desc: true })}
              aria-sort={sort?.key === c.key ? (sort.desc ? 'descending' : 'ascending') : undefined}>
              {c.head}{sort?.key === c.key && (sort.desc ? <ArrowDown size={12} style={{ verticalAlign: -1, marginLeft: 3 }} /> : <ArrowUp size={12} style={{ verticalAlign: -1, marginLeft: 3 }} />)}
            </th>))}</tr></thead>
          <tbody>
            {view.map((r) => (
              <tr key={rowKey(r)} className={onRow ? 'click' : ''} onClick={() => onRow?.(r)} tabIndex={onRow ? 0 : undefined} onKeyDown={(e) => { if (onRow && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onRow(r) } }}>
                {cols.map((c) => <td key={c.key} className={c.num ? 'num' : ''}>{c.cell(r)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <div className="hq-empty">{empty}</div>}
      </div>
      {rows.length > pageSize && (
        <div className="hq-pager">
          <span>{page * pageSize + 1}–{Math.min(rows.length, (page + 1) * pageSize)} of {rows.length.toLocaleString('en-IN')}</span>
          <span style={{ marginLeft: 'auto' }} />
          <button disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Previous page"><ChevronLeft size={15} /></button>
          <span>Page {page + 1} of {pages}</span>
          <button disabled={page >= pages - 1} onClick={() => setPage(page + 1)} aria-label="Next page"><ChevronRight size={15} /></button>
        </div>
      )}
    </>
  )
}

/* ---------------- drawer ---------------- */
export function Drawer({ title, sub, onClose, children, actions }: { title: ReactNode; sub?: ReactNode; onClose: () => void; children: ReactNode; actions?: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <>
      <div className="hq-scrim" onClick={onClose} />
      <aside className="hq-drawer" role="dialog" aria-modal="true">
        <header>
          <div><h3>{title}</h3>{sub && <p>{sub}</p>}</div>
          <button className="x" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </header>
        <div className="body">
          {actions && <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>{actions}</div>}
          {children}
        </div>
      </aside>
    </>
  )
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return <div className="hq-seg" role="group">{options.map(([v, l]) => <button key={v} className={v === value ? 'on' : ''} aria-pressed={v === value} onClick={() => onChange(v)}>{l}</button>)}</div>
}

export const Fill = ({ pct }: { pct: number }) => (
  <span className="hq-fill"><span className="bar"><i style={{ width: `${Math.min(100, Math.round(pct))}%` }} /></span>{Math.round(pct)}%</span>
)
export { Gauge, MIN }
