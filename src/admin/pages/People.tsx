import { useMemo, useState } from 'react'
import { VEHICLES } from '../../data/geo'
import { hq, inr, num, dateShort, LANG, CHANNEL, DAY, Lang, Channel, VILLAGES } from '../data'
import { PageHead, KPIs, Table, Status } from '../ui'
import { ChartPanel, SegBar, Legend, SERIES } from '../charts'
import { FarmerDrawer, DriverDrawer } from './drawers'

export function Farmers() {
  const H = hq()
  const [q, setQ] = useState('')
  const [village, setVillage] = useState('all')
  const [lang, setLang] = useState<'all' | Lang>('all')
  const [open, setOpen] = useState<string | null>(null)
  const stats = useMemo(() => {
    const m = new Map<string, { loads: number; kg: number; paid: number; saved: number; last: number; l30: number }>()
    H.farmers.forEach((f) => m.set(f.id, { loads: 0, kg: 0, paid: 0, saved: 0, last: 0, l30: 0 }))
    H.loads.forEach((l) => {
      const s = m.get(l.farmerId)!
      if (l.status === 'delivered') { s.loads++; s.kg += l.kg; s.paid += l.price; s.saved += l.solo - l.price }
      if (l.day >= -29 && l.day <= 0) s.l30++
      s.last = Math.max(s.last, l.createdAt)
    })
    return m
  }, [])
  const rows = H.farmers.filter((f) => (village === 'all' || f.village === village) && (lang === 'all' || f.lang === lang) && (!q || f.name.toLowerCase().includes(q.toLowerCase()) || f.phone.endsWith(q)))
  const active = H.farmers.filter((f) => stats.get(f.id)!.l30 > 0).length
  const newWk = H.farmers.filter((f) => f.joined >= H.today - 7 * DAY).length
  const savedAll = [...stats.values()].reduce((a, s) => a + s.saved, 0)
  const langs: Lang[] = ['pa', 'hi', 'en']
  const chans: Channel[] = ['app', 'saathi', 'keypad']
  return (
    <>
      <PageHead title="Farmers" sub="Everyone who sends produce or brings back supplies with Saanjha." />
      <KPIs items={[
        { label: 'Farmers signed up', value: num(H.farmers.length), note: `${newWk} joined this week` },
        { label: 'Booked in 30 days', value: num(active), note: `${Math.round((100 * active) / H.farmers.length)}% of all farmers` },
        { label: 'Saved by sharing', value: inr(savedAll / (active || 1)), note: 'Per active farmer, 60 days' },
        { label: 'Women farmers', value: num(H.farmers.filter((f) => f.name.includes('Kaur')).length), note: 'Booking in their own name' },
      ]} />
      <div className="hq-row" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <ChartPanel title="Language they speak" sub="Saathi answers each farmer in their own language"
          table={{ head: ['Language', 'Farmers'], rows: langs.map((l) => [LANG[l], H.farmers.filter((f) => f.lang === l).length]) }}>
          <SegBar parts={langs.map((l, i) => ({ label: LANG[l], value: H.farmers.filter((f) => f.lang === l).length, color: SERIES[i], dark: i > 0 }))} />
          <div style={{ marginTop: 10 }}><Legend items={langs.map((l, i) => ({ label: LANG[l], color: SERIES[i] }))} /></div>
        </ChartPanel>
        <ChartPanel title="How they usually book" sub="Many farmers never open the app; they call"
          table={{ head: ['Channel', 'Farmers'], rows: chans.map((c) => [CHANNEL[c], H.farmers.filter((f) => f.channel === c).length]) }}>
          <SegBar parts={chans.map((c, i) => ({ label: CHANNEL[c], value: H.farmers.filter((f) => f.channel === c).length, color: SERIES[[0, 4, 6][i]], dark: i === 1 }))} />
          <div style={{ marginTop: 10 }}><Legend items={chans.map((c, i) => ({ label: CHANNEL[c], color: SERIES[[0, 4, 6][i]] }))} /></div>
        </ChartPanel>
      </div>
      <div className="hq-filters">
        <input className="hq-search" placeholder="Name or last digits of phone" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search farmers" />
        <select className="hq-select" value={village} onChange={(e) => setVillage(e.target.value)} aria-label="Village"><option value="all">All villages</option>{[...VILLAGES].sort().map((v) => <option key={v}>{v}</option>)}</select>
        <select className="hq-select" value={lang} onChange={(e) => setLang(e.target.value as any)} aria-label="Language"><option value="all">Any language</option>{langs.map((l) => <option key={l} value={l}>{LANG[l]}</option>)}</select>
        <span className="hq-note" style={{ marginLeft: 'auto' }}>{rows.length} farmers</span>
      </div>
      <section className="hq-panel flush">
        <Table rowKey={(f) => f.id} rows={rows} onRow={(f) => setOpen(f.id)} initialSort={{ key: 'loads', desc: true }} cols={[
          { key: 'n', head: 'Farmer', cell: (f) => <><div className="strong">{f.name}</div><div className="tiny">{f.id}</div></>, sort: (f) => f.name },
          { key: 'v', head: 'Village', cell: (f) => f.village, sort: (f) => f.village },
          { key: 'l', head: 'Language', cell: (f) => LANG[f.lang], sort: (f) => f.lang },
          { key: 'c', head: 'Books by', cell: (f) => CHANNEL[f.channel], sort: (f) => f.channel },
          { key: 'loads', head: 'Loads sent', num: true, cell: (f) => stats.get(f.id)!.loads, sort: (f) => stats.get(f.id)!.loads },
          { key: 'kg', head: 'Weight', num: true, cell: (f) => `${num(stats.get(f.id)!.kg)} kg`, sort: (f) => stats.get(f.id)!.kg },
          { key: 'paid', head: 'Paid', num: true, cell: (f) => inr(stats.get(f.id)!.paid), sort: (f) => stats.get(f.id)!.paid },
          { key: 'saved', head: 'Saved', num: true, cell: (f) => inr(stats.get(f.id)!.saved), sort: (f) => stats.get(f.id)!.saved },
          { key: 'last', head: 'Last booking', cell: (f) => (stats.get(f.id)!.last ? dateShort(stats.get(f.id)!.last) : <span className="muted">Never</span>), sort: (f) => stats.get(f.id)!.last },
        ]} />
      </section>
      {open && <FarmerDrawer id={open} onClose={() => setOpen(null)} />}
    </>
  )
}

export function Drivers() {
  const H = hq()
  const [q, setQ] = useState('')
  const [veh, setVeh] = useState('all')
  const [state, setState] = useState<'all' | 'online' | 'trip' | 'offline'>('all')
  const [open, setOpen] = useState<string | null>(null)
  const st = useMemo(() => {
    const m = new Map<string, { trips: number; earned: number; fill: number; onTrip: boolean; today: number }>()
    H.drivers.forEach((d) => m.set(d.id, { trips: 0, earned: 0, fill: 0, onTrip: false, today: 0 }))
    H.trips.forEach((t) => {
      if (!t.driverId) return
      const s = m.get(t.driverId)!
      if (t.status === 'delivered' && t.day >= -29) { s.trips++; s.earned += t.fare; s.fill += t.kg / VEHICLES[t.vehicle].cap }
      if (t.day === 0 && (t.status === 'in_transit' || t.status === 'picking')) s.onTrip = true
      if (t.day === 0) s.today++
    })
    return m
  }, [])
  const now = (id: string) => (st.get(id)!.onTrip ? 'trip' : H.drivers.find((d) => d.id === id)!.online ? 'online' : 'offline')
  const rows = H.drivers.filter((d) => (veh === 'all' || d.vehicle === veh) && (state === 'all' || now(d.id) === state) && (!q || d.name.toLowerCase().includes(q.toLowerCase()) || d.plate.toLowerCase().includes(q.toLowerCase())))
  const tot = [...st.values()]
  const active = tot.filter((s) => s.trips > 0)
  return (
    <>
      <PageHead title="Drivers" sub="Tempo, pickup and tractor owners who carry Saanjha loads." />
      <KPIs items={[
        { label: 'Drivers', value: num(H.drivers.length), note: `${H.drivers.filter((d) => d.vehicle === 'Tata Ace').length} Ace, ${H.drivers.filter((d) => d.vehicle === 'Mahindra Pickup').length} Pickup, ${H.drivers.filter((d) => d.vehicle === 'Tractor trolley').length} Tractor` },
        { label: 'On a trip now', value: num(tot.filter((s) => s.onTrip).length), note: `${H.drivers.filter((d) => d.online).length} online in all` },
        { label: 'Earned per driver', value: inr(active.reduce((a, s) => a + s.earned, 0) / (active.length || 1) / 4.3), note: 'Per week, last 30 days' },
        { label: 'Average fill', value: `${Math.round((100 * active.reduce((a, s) => a + s.fill, 0)) / (active.reduce((a, s) => a + s.trips, 0) || 1))}%`, note: 'More fill, more money per km' },
      ]} />
      <div className="hq-filters">
        <input className="hq-search" placeholder="Name or number plate" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search drivers" />
        <select className="hq-select" value={veh} onChange={(e) => setVeh(e.target.value)} aria-label="Vehicle"><option value="all">Any vehicle</option>{Object.keys(VEHICLES).map((v) => <option key={v}>{v}</option>)}</select>
        <select className="hq-select" value={state} onChange={(e) => setState(e.target.value as any)} aria-label="Right now">
          <option value="all">Any status</option><option value="trip">On a trip</option><option value="online">Online, free</option><option value="offline">Offline</option>
        </select>
        <span className="hq-note" style={{ marginLeft: 'auto' }}>{rows.length} drivers</span>
      </div>
      <section className="hq-panel flush">
        <Table rowKey={(d) => d.id} rows={rows} onRow={(d) => setOpen(d.id)} pageSize={16} initialSort={{ key: 'earned', desc: true }} cols={[
          { key: 'n', head: 'Driver', cell: (d) => <><div className="strong">{d.name}</div><div className="tiny">{d.plate}</div></>, sort: (d) => d.name },
          { key: 'v', head: 'Vehicle', cell: (d) => d.vehicle, sort: (d) => VEHICLES[d.vehicle].cap },
          { key: 'vil', head: 'Based in', cell: (d) => d.village, sort: (d) => d.village },
          { key: 'now', head: 'Right now', cell: (d) => { const n = now(d.id); return <Status s={n === 'trip' ? 'in_transit' : n === 'online' ? 'delivered' : 'cancelled'} label={n === 'trip' ? 'On a trip' : n === 'online' ? 'Online, free' : 'Offline'} /> }, sort: (d) => now(d.id) },
          { key: 'r', head: 'Rating', num: true, cell: (d) => d.rating.toFixed(1), sort: (d) => d.rating },
          { key: 't', head: 'Trips, 30 days', num: true, cell: (d) => st.get(d.id)!.trips, sort: (d) => st.get(d.id)!.trips },
          { key: 'f', head: 'Avg fill', num: true, cell: (d) => (st.get(d.id)!.trips ? `${Math.round((100 * st.get(d.id)!.fill) / st.get(d.id)!.trips)}%` : '–'), sort: (d) => st.get(d.id)!.fill / (st.get(d.id)!.trips || 1) },
          { key: 'earned', head: 'Earned, 30 days', num: true, cell: (d) => inr(st.get(d.id)!.earned), sort: (d) => st.get(d.id)!.earned },
          { key: 'j', head: 'Joined', cell: (d) => dateShort(d.joined), sort: (d) => d.joined },
        ]} />
      </section>
      {open && <DriverDrawer id={open} onClose={() => setOpen(null)} />}
    </>
  )
}
