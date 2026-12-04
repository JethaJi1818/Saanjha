// Detail drawers shared by every HQ page: a trip, a farmer, a driver.
import { useMemo } from 'react'
import { MessageSquare, Phone, RefreshCcw } from 'lucide-react'
import { VEHICLES } from '../../data/geo'
import { hq, inr, num, dateShort, timeShort, TRIP_STATUS, LOAD_STATUS, LANG, CHANNEL, DAY, MIN, kmBetween, HTrip } from '../data'
import { Drawer, Status, toast, useHQ, Table, Fill, assign } from '../ui'
import { Columns, SERIES } from '../charts'

const mask = (p: string) => `${p.slice(0, 2)}xxx xx${p.slice(-3)}`
const dur = (ms: number) => { const m = Math.round(ms / MIN); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min` }

export function effectiveTrip(t: HTrip, assigned: Record<string, string>): HTrip {
  const d = assigned[t.id]
  return d && t.status === 'open' ? { ...t, driverId: d, status: 'accepted', acceptedAt: Date.now() } : t
}

export function TripDrawer({ id, onClose, focusLoad }: { id: string; onClose: () => void; focusLoad?: string }) {
  const H = hq()
  const s = useHQ()
  const t = effectiveTrip(H.trip[id], s.assigned)
  const dr = t.driverId ? H.driver[t.driverId] : undefined
  const loads = t.loadIds.map((l) => H.load[l])
  const paid = loads.filter((l) => l.status !== 'cancelled').reduce((a, l) => a + l.price, 0)
  const solo = loads.reduce((a, l) => a + l.solo, 0)
  const booked = Math.min(...loads.map((l) => l.createdAt))
  const steps: { label: string; at?: number; note?: string }[] = [
    { label: `${loads.length} ${loads.length === 1 ? 'farmer' : 'farmers'} booked`, at: booked },
    { label: dr ? `${dr.name} accepted` : 'Waiting for a driver', at: t.acceptedAt, note: t.acceptedAt ? `${dur(t.acceptedAt - t.createdAt)} after the last booking` : undefined },
    { label: `Picked up from ${t.froms.join(', ')}`, at: t.pickedAt },
    { label: `Delivered at ${t.to}`, at: t.deliveredAt, note: t.deliveredAt && t.pickedAt ? `${dur(t.deliveredAt - t.pickedAt)} on the road` : undefined },
  ]
  return (
    <Drawer title={`Trip ${t.id}`} sub={<>{t.froms.join(', ')} to {t.to}, {dateShort(t.dayStart)}</>} onClose={onClose}
      actions={<>
        {dr && <button className="hq-btn ghost" onClick={() => toast(`Demo: this would call ${dr.name} on ${mask(dr.phone)}`)}><Phone size={15} />Call driver</button>}
        <button className="hq-btn ghost" onClick={() => toast(`Demo: SMS sent to ${loads.length} farmers on trip ${t.id}`)}><MessageSquare size={15} />Message farmers</button>
        {(t.status === 'accepted' || t.status === 'open') && <button className="hq-btn ghost" onClick={() => {
          const alt = H.drivers.find((d) => d.online && d.id !== t.driverId && VEHICLES[d.vehicle].cap >= t.kg)
          if (alt) { assign(t.id, alt.id); toast(`${t.id} offered to ${alt.name}. Farmers keep their price.`) }
        }}><RefreshCcw size={15} />Re-match</button>}
      </>}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', margin: '16px 0 4px' }}><Status s={t.status} label={TRIP_STATUS[t.status]} />{t.rematched && <span className="hq-pill">Re-matched once</span>}</div>
      <dl className="hq-kv" style={{ marginTop: 12 }}>
        <dt>Driver</dt><dd>{dr ? `${dr.name}, ${dr.rating.toFixed(1)} rating` : 'Not assigned yet'}</dd>
        <dt>Vehicle</dt><dd>{dr ? `${dr.vehicle}, ${dr.plate}` : `${t.vehicle} needed`}</dd>
        <dt>Load</dt><dd>{num(t.kg)} kg of {num(VEHICLES[t.vehicle].cap)} kg <span style={{ marginLeft: 8 }}><Fill pct={(100 * t.kg) / VEHICLES[t.vehicle].cap} /></span></dd>
        <dt>Distance</dt><dd>{t.km} km to {t.to}</dd>
        <dt>Driver gets</dt><dd>{inr(t.fare)}</dd>
        <dt>Farmers pay</dt><dd>{loads.length > 1 ? `${inr(paid)} together, ${inr(Math.max(0, solo - paid))} less than separate tempos` : `${inr(paid)}, a tempo of their own`}</dd>
      </dl>
      <h4>Progress</h4>
      <ul className="hq-tl">
        {steps.map((st) => <li key={st.label} className={st.at ? '' : 'todo'}>{st.label}<small>{st.at ? `${dateShort(st.at)}, ${timeShort(st.at)}` : 'Not yet'}{st.note ? `. ${st.note}` : ''}</small></li>)}
      </ul>
      <h4>Farmers on this trip</h4>
      <table className="hq-table" style={{ border: '1px solid var(--line)', borderRadius: 8 }}>
        <thead><tr><th>Farmer</th><th>Crop</th><th className="num">Kg</th><th className="num">Pays</th><th className="num">Alone</th><th>Code</th></tr></thead>
        <tbody>{loads.map((l) => (
          <tr key={l.id} style={l.id === focusLoad ? { background: '#fff7d6' } : undefined}>
            <td><div className="strong">{H.farmer[l.farmerId].name}</div><div className="tiny">{l.from}</div></td>
            <td>{l.crop}</td><td className="num">{num(l.kg)}</td><td className="num">{inr(l.price)}</td><td className="num muted">{inr(l.solo)}</td>
            <td>{l.status === 'delivered' ? 'Given' : l.status === 'cancelled' ? 'Refunded' : 'With farmer'}</td>
          </tr>))}
        </tbody>
      </table>
      <p className="hq-note" style={{ marginTop: 10 }}>Money stays with Saanjha until the farmer reads the delivery code to the driver. HQ never sees the code.</p>
    </Drawer>
  )
}

export function FarmerDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const H = hq()
  const f = H.farmer[id]
  const loads = useMemo(() => H.loads.filter((l) => l.farmerId === id).sort((a, b) => b.createdAt - a.createdAt), [id])
  const done = loads.filter((l) => l.status === 'delivered')
  const calls = H.calls.filter((c) => c.personId === id)
  return (
    <Drawer title={f.name} sub={<>{f.village}, farmer since {dateShort(f.joined)}</>} onClose={onClose}
      actions={<><button className="hq-btn ghost" onClick={() => toast(`Demo: this would call ${f.name} on ${mask(f.phone)}`)}><Phone size={15} />Call</button>
        <button className="hq-btn ghost" onClick={() => toast(`Demo: SMS sent to ${f.name}`)}><MessageSquare size={15} />Send SMS</button></>}>
      <dl className="hq-kv" style={{ marginTop: 12 }}>
        <dt>Phone</dt><dd>+91 {mask(f.phone)}</dd>
        <dt>Speaks</dt><dd>{LANG[f.lang]}</dd>
        <dt>Usually books by</dt><dd>{CHANNEL[f.channel]}</dd>
        <dt>Loads sent</dt><dd>{done.length} delivered, {num(done.reduce((a, l) => a + l.kg, 0))} kg</dd>
        <dt>Paid for transport</dt><dd>{inr(done.reduce((a, l) => a + l.price, 0))}</dd>
        <dt>Saved by sharing</dt><dd>{inr(done.reduce((a, l) => a + l.solo - l.price, 0))}</dd>
        <dt>Saathi calls</dt><dd>{calls.length} in 30 days</dd>
      </dl>
      <h4>Loads</h4>
      {loads.length ? (
        <table className="hq-table" style={{ border: '1px solid var(--line)' }}>
          <thead><tr><th>Day</th><th>Crop</th><th className="num">Kg</th><th>Mandi</th><th className="num">Paid</th><th>Status</th></tr></thead>
          <tbody>{loads.slice(0, 12).map((l) => <tr key={l.id}><td>{dateShort(l.dayStart)}</td><td>{l.crop}</td><td className="num">{num(l.kg)}</td><td>{l.to.replace(' Mandi', '')}</td><td className="num">{inr(l.price)}</td><td><Status s={l.status} label={LOAD_STATUS[l.status]} /></td></tr>)}</tbody>
        </table>
      ) : <p className="hq-note">No loads yet. Joined {dateShort(f.joined)}.</p>}
    </Drawer>
  )
}

export function DriverDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const H = hq()
  const d = H.drivers.find((x) => x.id === id)!
  const trips = useMemo(() => H.trips.filter((t) => t.driverId === id).sort((a, b) => b.dayStart - a.dayStart), [id])
  const done = trips.filter((t) => t.status === 'delivered')
  const weeks = Array.from({ length: 6 }, (_, i) => 5 - i)
  const wk = weeks.map((w) => done.filter((t) => t.day <= -7 * w && t.day > -7 * (w + 1)).reduce((a, t) => a + t.fare, 0))
  const pay = H.payouts.filter((p) => p.driverId === id)
  const onTrip = trips.find((t) => t.day === 0 && (t.status === 'in_transit' || t.status === 'picking'))
  return (
    <Drawer title={d.name} sub={<>{d.vehicle}, {d.plate}, from {d.village}</>} onClose={onClose}
      actions={<><button className="hq-btn ghost" onClick={() => toast(`Demo: this would call ${d.name} on ${mask(d.phone)}`)}><Phone size={15} />Call</button>
        <button className="hq-btn ghost" onClick={() => toast(`Demo: SMS sent to ${d.name}`)}><MessageSquare size={15} />Send SMS</button></>}>
      <dl className="hq-kv" style={{ marginTop: 12 }}>
        <dt>Right now</dt><dd>{onTrip ? `On trip ${onTrip.id} to ${onTrip.to}` : d.online ? 'Online, free' : 'Offline'}</dd>
        <dt>Rating</dt><dd>{d.rating.toFixed(1)} from farmers</dd>
        <dt>Carries up to</dt><dd>{num(VEHICLES[d.vehicle].cap)} kg</dd>
        <dt>Trips done</dt><dd>{done.length} in {Math.round((H.now - Math.max(d.joined, H.today - 60 * DAY)) / DAY)} days</dd>
        <dt>Earned</dt><dd>{inr(done.reduce((a, t) => a + t.fare, 0))}</dd>
        <dt>Sent to bank</dt><dd>{inr(pay.reduce((a, p) => a + p.amount, 0))} in {pay.length} payouts</dd>
      </dl>
      <h4>Earnings by week</h4>
      <Columns labels={weeks.map((w) => (w === 0 ? 'This week' : `${w} wk ago`))} series={[{ name: 'Earned', color: SERIES[0], values: wk }]} height={150} tipFmt={inr} highlight={5} />
      <h4>Recent trips</h4>
      <Table rowKey={(t) => t.id} pageSize={8} rows={trips} cols={[
        { key: 'd', head: 'Day', cell: (t) => dateShort(t.dayStart) },
        { key: 'r', head: 'Route', cell: (t) => <>{t.froms[0]}{t.froms.length > 1 ? ` +${t.froms.length - 1}` : ''} to {t.to.replace(' Mandi', '')}</> },
        { key: 'f', head: 'Fare', num: true, cell: (t) => inr(t.fare) },
        { key: 's', head: 'Status', cell: (t) => <Status s={t.status} label={TRIP_STATUS[t.status]} /> },
      ]} />
    </Drawer>
  )
}

/** nearest free drivers who can carry a trip */
export function candidates(t: HTrip, assigned: Record<string, string>) {
  const H = hq()
  const busy = new Set([...H.trips.filter((x) => x.day === t.day && x.driverId && x.status !== 'delivered' && x.status !== 'cancelled').map((x) => x.driverId!), ...Object.values(assigned)])
  return H.drivers
    .filter((d) => d.online && !busy.has(d.id) && VEHICLES[d.vehicle].cap >= t.kg)
    .map((d) => ({ d, km: kmBetween(d.village, t.froms[0]), waste: VEHICLES[d.vehicle].cap - t.kg }))
    .sort((a, b) => a.km + a.waste / 100 - (b.km + b.waste / 100))
}
