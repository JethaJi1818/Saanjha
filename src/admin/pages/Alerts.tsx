import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, RotateCcw } from 'lucide-react'
import { hq, ago, timeShort, dateShort, Severity } from '../data'
import { PageHead, KPIs, Sev, Seg, useHQ, resolveAlert, isResolved, hqNow, toast } from '../ui'
import { FarmerDrawer, DriverDrawer } from './drawers'

const RANK: Record<Severity, number> = { critical: 0, serious: 1, warning: 2, good: 3 }

export default function Alerts() {
  const H = hq()
  useHQ()
  const nav = useNavigate()
  const [view, setView] = useState<'open' | 'done' | 'all'>('open')
  const [person, setPerson] = useState<{ kind: 'farmer' | 'driver'; id: string } | null>(null)
  const all = H.alerts.map((a) => ({ ...a, done: isResolved(a.id, a.resolved) }))
  const list = all.filter((a) => (view === 'all' ? true : view === 'open' ? !a.done : a.done)).sort((a, b) => Number(a.done) - Number(b.done) || RANK[a.severity] - RANK[b.severity] || b.at - a.at)
  const count = (s: Severity) => all.filter((a) => !a.done && a.severity === s).length
  const open = (a: (typeof all)[number]) => {
    if (!a.ref) return
    if (a.ref.kind === 'trip') nav(`/admin/trips?trip=${a.ref.id}`)
    else if (a.ref.kind === 'load') nav(`/admin/trips?trip=${H.load[a.ref.id].tripId}&load=${a.ref.id}`)
    else setPerson({ kind: a.ref.kind, id: a.ref.id })
  }
  return (
    <>
      <PageHead title="Alerts" sub="Problems Saanjha could not fix on its own. Most clear themselves; these need a person." />
      <KPIs items={[
        { label: 'Critical', value: String(count('critical')), note: 'Food can spoil or money is stuck' },
        { label: 'Serious', value: String(count('serious')), note: 'Farmers waiting too long' },
        { label: 'Watch', value: String(count('warning')), note: 'Keep an eye on it' },
        { label: 'Resolved today', value: String(all.filter((a) => a.done && a.at >= H.today).length), note: 'By the team or by itself' },
      ]} />
      <div className="hq-filters"><Seg value={view} onChange={setView} options={[['open', 'Open'], ['done', 'Resolved'], ['all', 'All']]} /></div>
      <section className="hq-panel flush">
        {!list.length && <div className="hq-empty"><CheckCircle2 size={18} style={{ verticalAlign: -3 }} /> Nothing open. The team can relax.</div>}
        {list.map((a) => (
          <div key={a.id} style={{ display: 'grid', gridTemplateColumns: '130px minmax(0,1fr) auto', gap: 16, padding: '14px 20px', borderBottom: '1px solid #eef0f5', alignItems: 'center', opacity: a.done ? 0.65 : 1 }}>
            <div><Sev s={a.severity} /></div>
            <div>
              <div style={{ fontWeight: 600 }}>{a.title}</div>
              <div className="hq-note" style={{ color: 'var(--ink-2)', fontSize: 13 }}>{a.detail}</div>
              <div className="hq-note">{ago(a.at, hqNow())}, {dateShort(a.at)} at {timeShort(a.at)}</div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {a.ref && <button className="hq-btn ghost" onClick={() => open(a)}>Open {a.ref.kind}</button>}
              {a.done
                ? <button className="hq-btn ghost" onClick={() => resolveAlert(a.id, false)}><RotateCcw size={14} />Reopen</button>
                : <button className="hq-btn" onClick={() => { resolveAlert(a.id); toast('Marked resolved') }}><CheckCircle2 size={14} />Resolve</button>}
            </div>
          </div>
        ))}
      </section>
      {person?.kind === 'farmer' && <FarmerDrawer id={person.id} onClose={() => setPerson(null)} />}
      {person?.kind === 'driver' && <DriverDrawer id={person.id} onClose={() => setPerson(null)} />}
    </>
  )
}
