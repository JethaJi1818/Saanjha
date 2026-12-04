import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Combine, Leaf, Star } from 'lucide-react'
import { VEHICLES, vehicleFor } from '../../data/geo'
import { hq, inr, num, ago, PERISHABLE, kmBetween, fareFor, HTrip, dayName } from '../data'
import { PageHead, KPIs, useHQ, assign, merge, toast, Fill, Seg, hqNow, Table } from '../ui'
import { candidates } from './drawers'

export default function Matching() {
  const H = hq()
  const s = useHQ()
  const [day, setDay] = useState<'0' | '1'>('0')
  const d = Number(day)
  const pools = H.trips.filter((t) => t.day === d && t.status === 'open').sort((a, b) => a.createdAt - b.createdAt)
  const merged = s.merged
  const waiting = pools.filter((t) => !s.assigned[t.id] && !merged[t.id])
  const loads = waiting.flatMap((t) => t.loadIds.map((id) => H.load[id]))
  const free = useMemo(() => {
    const busy = new Set([...H.trips.filter((x) => x.day === d && x.driverId && x.status !== 'delivered' && x.status !== 'cancelled').map((x) => x.driverId!), ...Object.values(s.assigned)])
    return H.drivers.filter((x) => x.online && !busy.has(x.id))
  }, [d, s.v])

  // two half-empty tempos to the same mandi that fit in one vehicle
  const merges = useMemo(() => {
    const out: { a: HTrip; b: HTrip; save: number; fare: number; kg: number }[] = []
    const open = waiting.filter((t) => t.loadIds.length < 4)
    for (let i = 0; i < open.length; i++) for (let j = i + 1; j < open.length; j++) {
      const a = open[i], b = open[j]
      if (a.to !== b.to || a.kg + b.kg > 1700 || a.loadIds.length + b.loadIds.length > 4) continue
      const froms = [...new Set([...a.froms, ...b.froms])]
      const km = Math.max(...froms.map((f) => kmBetween(f, a.to))) + 2 * (froms.length - 1)
      const fare = fareFor(vehicleFor(a.kg + b.kg), km)
      const save = a.fare + b.fare - fare
      if (save > 200) out.push({ a, b, save, fare, kg: a.kg + b.kg })
    }
    const used = new Set<string>()
    return out.sort((x, y) => y.save - x.save).filter((m) => (used.has(m.a.id) || used.has(m.b.id) ? false : (used.add(m.a.id), used.add(m.b.id), true))).slice(0, 3)
  }, [day, s.v])

  return (
    <>
      <PageHead title="Matching desk" sub="Loads that still need a tempo. Saanjha matches most on its own; this is where the team steps in." />
      <div className="hq-filters"><Seg value={day} onChange={setDay} options={[['0', 'Today'], ['1', 'Tomorrow']]} /></div>
      <KPIs items={[
        { label: 'Pools waiting', value: num(waiting.length), note: `${pools.length - waiting.length} handled from this desk` },
        { label: 'Farmers waiting', value: num(loads.length), note: `${num(loads.reduce((a, l) => a + l.kg, 0))} kg in all` },
        { label: 'Perishable loads', value: num(loads.filter((l) => PERISHABLE.has(l.crop)).length), note: 'Vegetables that can spoil' },
        { label: 'Free drivers online', value: num(free.length), note: `${free.filter((x) => x.vehicle === 'Tata Ace').length} Ace, ${free.filter((x) => x.vehicle === 'Mahindra Pickup').length} Pickup, ${free.filter((x) => x.vehicle === 'Tractor trolley').length} Tractor` },
      ]} />
      <div className="hq-row" style={{ gridTemplateColumns: 'minmax(0,1.55fr) minmax(0,1fr)' }}>
        <section className="hq-panel">
          <div className="hq-ph"><div><h2>Waiting for a driver</h2><div className="sub">Oldest first. Nearest free drivers who can carry the load are suggested.</div></div></div>
          {!pools.length && <div className="hq-empty">Every load {d ? 'for tomorrow' : 'today'} has a driver.</div>}
          {pools.map((t) => {
            const drv = s.assigned[t.id] ? H.driver[s.assigned[t.id]] : undefined
            const mergedWith = merged[t.id]
            const ls = t.loadIds.map((id) => H.load[id])
            const per = ls.filter((l) => PERISHABLE.has(l.crop))
            const cands = drv || mergedWith ? [] : candidates(t, s.assigned).slice(0, 3)
            return (
              <div key={t.id} className={'hq-pool' + (drv || mergedWith ? ' done' : '')}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 650 }}>{t.froms.join(', ')} to {t.to}</div>
                    <div className="hq-note" style={{ marginTop: 2 }}>
                      {ls.length} {ls.length === 1 ? 'farmer' : 'farmers'}: {ls.map((l) => `${l.crop.toLowerCase()} ${num(l.kg)} kg`).join(', ')}. Booked {ago(Math.min(...ls.map((l) => l.createdAt)), hqNow())}.
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <div style={{ fontWeight: 650 }}>{inr(t.fare)}</div>
                    <div className="hq-note">{t.vehicle}, <Fill pct={(100 * t.kg) / VEHICLES[t.vehicle].cap} /></div>
                  </div>
                </div>
                {per.length > 0 && !drv && !mergedWith && <div style={{ marginTop: 8 }}><span className="hq-sev serious"><Leaf size={13} />{per.length} perishable, move {d ? 'early tomorrow' : 'today'}</span></div>}
                {drv && <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--good-text)', fontWeight: 600 }}><CheckCircle2 size={16} />Offered to {drv.name}. Farmers get an SMS when he accepts.</div>}
                {mergedWith && <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--good-text)', fontWeight: 600 }}><Combine size={16} />Merged with {mergedWith}. Both groups now pay less.</div>}
                {cands.length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 8, marginTop: 12 }}>
                    {cands.map(({ d: c, km }) => (
                      <div key={c.id} style={{ border: '1px solid var(--line)', borderRadius: 8, padding: '8px 10px' }}>
                        <div style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.name}</div>
                        <div className="hq-note">{c.vehicle}, {km} km away, <Star size={11} style={{ verticalAlign: -1 }} /> {c.rating.toFixed(1)}</div>
                        <button className="hq-btn" style={{ marginTop: 8, height: 28, width: '100%', justifyContent: 'center' }} onClick={() => { assign(t.id, c.id); toast(`Trip ${t.id} offered to ${c.name}`) }}>Offer trip</button>
                      </div>
                    ))}
                  </div>
                )}
                {!cands.length && !drv && !mergedWith && <div className="hq-note" style={{ marginTop: 10 }}>No free driver with a big enough vehicle is online. Call drivers who are offline nearby.</div>}
              </div>
            )
          })}
        </section>
        <div>
          <section className="hq-panel" style={{ marginBottom: 18 }}>
            <div className="hq-ph"><div><h2>Merge suggestions</h2><div className="sub">Two part-full tempos to the same mandi that fit in one</div></div></div>
            {!merges.length && <p className="hq-note">No good merges right now.</p>}
            {merges.map((m) => (
              <div key={m.a.id + m.b.id} className="hq-pool">
                <div style={{ fontWeight: 600 }}>{m.a.froms.join(', ')} + {m.b.froms.join(', ')}</div>
                <div className="hq-note">To {m.a.to}, {num(m.kg)} kg together in one {vehicleFor(m.kg)}</div>
                <div style={{ display: 'flex', alignItems: 'center', marginTop: 8 }}>
                  <span style={{ fontWeight: 650, color: 'var(--good-text)' }}>Farmers save {inr(m.save)}</span>
                  <button className="hq-btn" style={{ marginLeft: 'auto', height: 28 }} onClick={() => { merge(m.a.id, m.b.id); toast(`Merged ${m.a.id} and ${m.b.id}. ${m.a.loadIds.length + m.b.loadIds.length} farmers get the lower price.`) }}><Combine size={14} />Merge</button>
                </div>
              </div>
            ))}
          </section>
          <section className="hq-panel flush">
            <div className="hq-ph" style={{ padding: '16px 18px 0' }}><div><h2>Free drivers online</h2><div className="sub">{free.length} ready to take a trip</div></div><div className="act"><Link className="hq-link" to="/admin/drivers">All drivers</Link></div></div>
            <Table rowKey={(x) => x.id} rows={free} pageSize={8} initialSort={{ key: 'r', desc: true }} cols={[
              { key: 'n', head: 'Driver', cell: (x) => <><div className="strong">{x.name}</div><div className="tiny">{x.village}</div></>, sort: (x) => x.name },
              { key: 'v', head: 'Vehicle', cell: (x) => x.vehicle, sort: (x) => VEHICLES[x.vehicle].cap },
              { key: 'r', head: 'Rating', num: true, cell: (x) => x.rating.toFixed(1), sort: (x) => x.rating },
            ]} />
          </section>
        </div>
      </div>
      <p className="hq-note">{dayName(d)}: offers here are for the demo and do not reach the phone app.</p>
    </>
  )
}
