import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { VEHICLES } from '../../data/geo'
import { hq, inr, num, dateShort, stamp, TRIP_STATUS, MANDIS, TripStatus, dayName } from '../data'
import { PageHead, KPIs, Table, Status, Seg, useHQ, Fill } from '../ui'
import { TripDrawer, effectiveTrip } from './drawers'

type Range = 'yesterday' | 'today' | 'tomorrow' | 'week'
const RANGE: Record<Range, [number, number]> = { yesterday: [-1, -1], today: [0, 0], tomorrow: [1, 2], week: [-6, 0] }

export default function Trips() {
  const H = hq()
  const s = useHQ()
  const [params, setParams] = useSearchParams()
  const [range, setRange] = useState<Range>('today')
  const [status, setStatus] = useState<'all' | TripStatus>('all')
  const [mandi, setMandi] = useState('all')
  const [q, setQ] = useState('')
  const [sharedOnly, setSharedOnly] = useState(false)
  const open = params.get('trip')
  const rows = useMemo(() => {
    const [a, b] = RANGE[range]
    const qq = q.trim().toLowerCase()
    return H.trips.filter((t) => t.day >= a && t.day <= b).map((t) => effectiveTrip(t, s.assigned))
      .filter((t) => (status === 'all' || t.status === status) && (mandi === 'all' || t.to === mandi) && (!sharedOnly || t.loadIds.length > 1))
      .filter((t) => !qq || t.id.toLowerCase().includes(qq) || t.froms.some((f) => f.toLowerCase().includes(qq)) || (t.driverId && H.driver[t.driverId].name.toLowerCase().includes(qq)) || t.loadIds.some((l) => H.farmer[H.load[l].farmerId].name.toLowerCase().includes(qq)))
  }, [range, status, mandi, q, sharedOnly, s.v])
  const kg = rows.reduce((a, t) => a + t.kg, 0)
  const loads = rows.reduce((a, t) => a + t.loadIds.length, 0)
  const fill = rows.reduce((a, t) => a + t.kg / VEHICLES[t.vehicle].cap, 0) / (rows.length || 1)
  return (
    <>
      <PageHead title="Trips" sub="Each trip is one tempo going to one mandi, often with several farmers' loads." />
      <div className="hq-filters">
        <Seg value={range} onChange={setRange} options={[['yesterday', 'Yesterday'], ['today', 'Today'], ['tomorrow', 'Next 2 days'], ['week', 'Last 7 days']]} />
        <select className="hq-select" value={status} onChange={(e) => setStatus(e.target.value as any)} aria-label="Status">
          <option value="all">Any status</option>
          {(Object.keys(TRIP_STATUS) as TripStatus[]).map((k) => <option key={k} value={k}>{TRIP_STATUS[k]}</option>)}
        </select>
        <select className="hq-select" value={mandi} onChange={(e) => setMandi(e.target.value)} aria-label="Mandi">
          <option value="all">All mandis</option>
          {MANDIS.map((m) => <option key={m}>{m}</option>)}
        </select>
        <label className="hq-check"><input type="checkbox" checked={sharedOnly} onChange={(e) => setSharedOnly(e.target.checked)} />Shared trips only</label>
        <input className="hq-search" placeholder="Trip, village, farmer or driver" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search trips" />
      </div>
      <KPIs items={[
        { label: 'Trips', value: num(rows.length), note: range === 'tomorrow' ? 'Booked ahead' : dayName(RANGE[range][0]) || 'In range' },
        { label: 'Farmer loads', value: num(loads), note: `${(loads / (rows.length || 1)).toFixed(1)} per tempo` },
        { label: 'Weight moved', value: `${num(kg / 100)} qtl`, note: `${num(kg)} kg` },
        { label: 'Average fill', value: `${Math.round(fill * 100)}%`, note: 'Of vehicle capacity' },
        { label: 'Paid to drivers', value: inr(rows.filter((t) => t.status !== 'cancelled').reduce((a, t) => a + t.fare, 0)), note: 'Released after delivery' },
      ]} />
      <section className="hq-panel flush">
        <Table rowKey={(t) => t.id} pageSize={12} rows={rows} onRow={(t) => setParams({ trip: t.id })} initialSort={{ key: 'time', desc: true }} cols={[
          { key: 'id', head: 'Trip', cell: (t) => <span className="strong">{t.id}</span>, sort: (t) => t.id },
          { key: 'route', head: 'Pickups', cell: (t) => <><div>{t.froms.join(', ')}</div><div className="tiny">{t.loadIds.length} {t.loadIds.length === 1 ? 'farmer' : 'farmers'}</div></>, sort: (t) => t.froms[0] },
          { key: 'to', head: 'Mandi', cell: (t) => t.to.replace(' Mandi', ''), sort: (t) => t.to },
          { key: 'kg', head: 'Load', num: true, cell: (t) => `${num(t.kg)} kg`, sort: (t) => t.kg },
          { key: 'fill', head: 'Fill', cell: (t) => <Fill pct={(100 * t.kg) / VEHICLES[t.vehicle].cap} />, sort: (t) => t.kg / VEHICLES[t.vehicle].cap },
          { key: 'drv', head: 'Driver', cell: (t) => t.driverId ? <><div>{H.driver[t.driverId].name}</div><div className="tiny">{H.driver[t.driverId].vehicle}</div></> : <span className="muted">Not yet</span>, sort: (t) => (t.driverId ? H.driver[t.driverId].name : 'zz') },
          { key: 'fare', head: 'Fare', num: true, cell: (t) => inr(t.fare), sort: (t) => t.fare },
          { key: 'st', head: 'Status', cell: (t) => <Status s={t.status} label={TRIP_STATUS[t.status]} />, sort: (t) => t.status },
          { key: 'time', head: 'Day', cell: (t) => <><div>{dayName(t.day) || dateShort(t.dayStart)}</div><div className="tiny">{t.deliveredAt ? `Delivered ${stamp(t.deliveredAt, H.today)}` : t.pickedAt ? `Picked up ${stamp(t.pickedAt, H.today)}` : `Booked ${stamp(t.createdAt, H.today)}`}</div></>, sort: (t) => t.dayStart * 10 + (t.deliveredAt ?? t.pickedAt ?? t.createdAt) / 1e12 },
        ]} />
      </section>
      {open && H.trip[open] && <TripDrawer id={open} focusLoad={params.get('load') ?? undefined} onClose={() => setParams({})} />}
    </>
  )
}
