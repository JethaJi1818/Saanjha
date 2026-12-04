import { ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bot, CheckCircle2, MapPin, PackagePlus, Truck, Wallet } from 'lucide-react'
import { VEHICLES } from '../../data/geo'
import { hq, MANDI_POS, VILLAGE_POS, MANDIS, inr, compactInr, num, dateShort, ago, HTrip, DAY, MIN, HOUR, TRIP_STATUS } from '../data'
import { PageHead, KPIs, delta, useHQ, hqNow, Sev, isResolved, STATUS_COLOR } from '../ui'
import { Spark, Columns, HBars, ChartPanel, SERIES, Tooltip, Tip, Legend } from '../charts'
import { effectiveTrip } from './drawers'

const median = (a: number[]) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] }

export default function Overview() {
  const H = hq()
  const s = useHQ()
  const nav = useNavigate()
  const m = useMemo(() => {
    const byDay = (d: number) => H.loads.filter((l) => l.day === d)
    const last14 = Array.from({ length: 14 }, (_, i) => byDay(i - 13).length)
    const range = (a: number, b: number) => H.loads.filter((l) => l.day >= a && l.day <= b && l.status === 'delivered')
    const saved = (ls: typeof H.loads) => ls.reduce((x, l) => x + l.solo - l.price, 0)
    const fill = (a: number, b: number) => { const ts = H.trips.filter((t) => t.day >= a && t.day <= b && t.status !== 'cancelled'); return ts.reduce((x, t) => x + t.kg / VEHICLES[t.vehicle].cap, 0) / (ts.length || 1) }
    const match = (a: number, b: number) => median(H.trips.filter((t) => t.day >= a && t.day <= b && t.acceptedAt).map((t) => (t.acceptedAt! - t.createdAt) / MIN))
    const callsToday = H.calls.filter((c) => c.at >= H.today)
    const callsLastWk = H.calls.filter((c) => c.at >= H.today - 7 * DAY && c.at < H.today - 6 * DAY)
    const todays = H.trips.filter((t) => t.day === 0)
    return {
      today: byDay(0).length, lastWk: byDay(-7).length, last14,
      moving: todays.filter((t) => t.status === 'in_transit' || t.status === 'picking').length, todayTrips: todays.length,
      saved30: saved(range(-29, 0)), savedPrev: saved(range(-59, -30)), savedDaily: Array.from({ length: 14 }, (_, i) => saved(range(i - 13, i - 13))),
      fill7: fill(-6, 0), fillPrev: fill(-13, -7), fillDaily: Array.from({ length: 14 }, (_, i) => fill(i - 13, i - 13) * 100),
      match7: match(-6, 0), matchPrev: match(-13, -7), matchDaily: Array.from({ length: 14 }, (_, i) => match(i - 13, i - 13)),
      calls: callsToday.length, callsPrev: callsLastWk.length, booked: callsToday.filter((c) => c.outcome === 'booked' || c.outcome === 'trip_taken').length,
      days: Array.from({ length: 30 }, (_, i) => i - 29),
    }
  }, [])
  const perDay = m.days.map((d) => H.loads.filter((l) => l.day === d))
  const mandi = MANDIS.map((md) => ({
    label: md.replace(' Mandi', ''),
    value: H.loads.filter((l) => (l.day === 0 || l.day === 1) && l.to === md).length,
    parts: [
      { name: 'Today', value: H.loads.filter((l) => l.day === 0 && l.to === md).length, color: SERIES[0] },
      { name: 'Tomorrow', value: H.loads.filter((l) => l.day === 1 && l.to === md).length, color: SERIES[1] },
    ],
  })).sort((a, b) => b.value - a.value)
  const open = H.alerts.filter((a) => !isResolved(a.id, a.resolved) && a.severity !== 'good').slice(0, 4)

  return (
    <>
      <PageHead title="Today across the district" sub="Every farmer booking, tempo and payment in Ludhiana district, in one place." />
      <KPIs items={[
        { label: 'Loads booked for today', value: num(m.today), delta: delta(m.today, m.lastWk, true, 'vs last week'), spark: <Spark values={m.last14} /> },
        { label: 'Tempos on the road', value: num(m.moving), note: `of ${m.todayTrips} trips today` },
        { label: 'Farmers saved, 30 days', value: compactInr(m.saved30), delta: delta(m.saved30, m.savedPrev, true, 'vs the 30 days before'), spark: <Spark values={m.savedDaily} color={SERIES[2]} /> },
        { label: 'Tempo fill, 7 days', value: `${Math.round(m.fill7 * 100)}%`, delta: delta(m.fill7, m.fillPrev), spark: <Spark values={m.fillDaily} color={SERIES[6]} /> },
        { label: 'Time to find a driver', value: `${Math.round(m.match7)} min`, delta: delta(m.match7, m.matchPrev, false), spark: <Spark values={m.matchDaily} color={SERIES[1]} /> },
        { label: 'Saathi calls today', value: num(m.calls), note: `${Math.round((100 * m.booked) / (m.calls || 1))}% ended in a booking or trip`, spark: <Spark values={Array.from({ length: 14 }, (_, i) => H.calls.filter((c) => c.at >= H.today + (i - 13) * DAY && c.at < H.today + (i - 12) * DAY).length)} color={SERIES[4]} /> },
      ]} />

      <div className="hq-row" style={{ gridTemplateColumns: 'minmax(0,1fr) 360px' }}>
        <section className="hq-panel">
          <div className="hq-ph">
            <div><h2>Live map</h2><div className="sub">Trips running today. Hover a route for details, click to open it.</div></div>
          </div>
          <DistrictMap onOpen={(id) => nav(`/admin/trips?trip=${id}`)} assigned={s.assigned} />
        </section>
        <section className="hq-panel">
          <div className="hq-ph"><div><h2>What's happening</h2><div className="sub">Bookings, pickups and payments as they come in</div></div></div>
          <LiveFeed />
        </section>
      </div>

      <div className="hq-row" style={{ gridTemplateColumns: 'minmax(0,1.35fr) minmax(0,1fr) minmax(0,1fr)' }}>
        <ChartPanel title="Loads per day" sub="Last 30 days, by how they travelled"
          legend={[{ label: 'Shared tempo', color: SERIES[0] }, { label: 'Own tempo', color: SERIES[1] }]}
          table={{ head: ['Day', 'Shared', 'Own tempo'], rows: m.days.map((d, i) => [dateShort(H.today + d * DAY), perDay[i].filter((l) => l.share).length, perDay[i].filter((l) => !l.share).length]) }}>
          <Columns height={250} labels={m.days.map((d) => (d === 0 ? 'Today' : dateShort(H.today + d * DAY)))}
            series={[{ name: 'Shared tempo', color: SERIES[0], values: perDay.map((p) => p.filter((l) => l.share).length) }, { name: 'Own tempo', color: SERIES[1], values: perDay.map((p) => p.filter((l) => !l.share).length) }]}
            tipFmt={(v) => `${v} loads`} />
        </ChartPanel>
        <ChartPanel title="Where loads are going" sub="Loads booked for today and tomorrow"
          legend={[{ label: 'Today', color: SERIES[0] }, { label: 'Tomorrow', color: SERIES[1] }]}
          table={{ head: ['Mandi', 'Today', 'Tomorrow'], rows: mandi.map((b) => [b.label, b.parts[0].value, b.parts[1].value]) }}>
          <HBars bars={mandi} labelW={84} rowH={52} tipFmt={(v) => `${v} loads`} />
        </ChartPanel>
        <section className="hq-panel">
          <div className="hq-ph"><div><h2>Needs attention</h2><div className="sub">{open.length ? 'Oldest problems first' : 'All clear'}</div></div><div className="act"><Link className="hq-link" to="/admin/alerts">All alerts</Link></div></div>
          <div className="hq-stack">
            {open.map((a) => (
              <Link key={a.id} to="/admin/alerts" style={{ display: 'block' }}>
                <Sev s={a.severity} />
                <div style={{ fontWeight: 600, marginTop: 4 }}>{a.title}</div>
                <div className="hq-note">{ago(a.at, hqNow())}</div>
              </Link>
            ))}
            {!open.length && <p className="hq-note"><CheckCircle2 size={14} /> Nothing waiting on the team.</p>}
          </div>
        </section>
      </div>
    </>
  )
}

/* ---------------- the district map ---------------- */
const P: Record<string, [number, number]> = { ...VILLAGE_POS, ...MANDI_POS }
const ROADS: { d: string; name?: string; at?: [number, number] }[] = [
  { d: 'M0,330 L120,372 L300,300 L430,300 L545,330 L640,345 L868,352 L1000,372', name: 'NH 44', at: [952, 360] },
  { d: 'M430,300 L528,228 L598,140 L655,186 L745,182 L760,150 L700,70', name: 'Samrala road', at: [560, 190] },
  { d: 'M760,150 L828,205 L868,352 L880,540' },
  { d: 'M430,300 L362,172 L262,182 L172,222' },
  { d: 'M430,300 L460,392 L520,440 L600,530' },
  { d: 'M300,300 L300,520' },
  { d: 'M640,345 L705,462 L812,470 L935,440 L925,262 L868,352' },
  { d: 'M545,330 L625,285 L690,232 L735,290 L800,255 L868,352' },
]

function routePts(t: HTrip) {
  const m = P[t.to]
  const froms = [...t.froms].sort((a, b) => Math.hypot(P[b][0] - m[0], P[b][1] - m[1]) - Math.hypot(P[a][0] - m[0], P[a][1] - m[1]))
  return [...froms.map((f) => P[f]), m]
}
function along(pts: [number, number][], f: number): [number, number] {
  const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]))
  let d = seg.reduce((a, b) => a + b, 0) * Math.max(0, Math.min(1, f))
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i]) { const k = d / (seg[i] || 1); return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k] }
    d -= seg[i]
  }
  return pts[pts.length - 1]
}

function DistrictMap({ onOpen, assigned }: { onOpen: (id: string) => void; assigned: Record<string, string> }) {
  const H = hq()
  const [tick, setTick] = useState(0)
  const [hover, setHover] = useState<string | null>(null)
  const [tip, setTip] = useState<Tip | null>(null)
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  useEffect(() => { if (reduce) return; const t = setInterval(() => setTick((x) => x + 1), 1200); return () => clearInterval(t) }, [reduce])
  const trips = H.trips.filter((t) => t.day === 0 && ['in_transit', 'picking', 'accepted', 'open'].includes(t.status)).map((t) => effectiveTrip(t, assigned))
  const waitingByVillage = new Map<string, number>()
  trips.filter((t) => t.status === 'open').forEach((t) => t.froms.forEach((f) => waitingByVillage.set(f, (waitingByVillage.get(f) ?? 0) + 1)))
  const today = (md: string) => H.loads.filter((l) => l.day === 0 && l.to === md).length
  const order = ['accepted', 'picking', 'in_transit']
  const show = trips.filter((t) => t.status !== 'open').sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status))
  const tripTip = (e: React.MouseEvent, t: HTrip) => {
    const dr = t.driverId ? H.driver[t.driverId] : undefined
    setHover(t.id)
    setTip({ x: e.clientX, y: e.clientY, title: `Trip ${t.id} to ${t.to}`, rows: [
      { color: STATUS_COLOR[t.status], label: 'Status', value: TRIP_STATUS[t.status] },
      { label: 'Pickups', value: t.froms.join(', ') },
      { label: 'Load', value: `${num(t.kg)} kg, ${t.loadIds.length} ${t.loadIds.length === 1 ? 'farmer' : 'farmers'}` },
      { label: 'Driver', value: dr ? dr.name : 'None yet' },
    ] })
  }
  return (
    <div className="hq-map" onMouseLeave={() => { setHover(null); setTip(null) }}>
      <svg viewBox="0 0 1000 620" role="img" aria-label={`Map of ${show.length} trips running today`}>
        <path d="M0,150 C140,118 250,150 360,128 S560,96 680,38 S880,12 1000,4" fill="none" stroke="#cfe0f6" strokeWidth={14} strokeLinecap="round" />
        <text x={470} y={98} className="roadlbl" style={{ fill: '#7fa3d1' }} transform="rotate(-9 470 98)">Sutlej</text>
        {ROADS.map((r, i) => <path key={i} className="road" d={r.d} />)}
        {ROADS.filter((r) => r.name).map((r) => <text key={r.name} x={r.at![0]} y={r.at![1]} className="roadlbl" textAnchor="middle">{r.name}</text>)}
        {show.map((t) => {
          const pts = routePts(t)
          const d = 'M' + pts.map((p) => p.join(',')).join('L')
          const dim = hover && hover !== t.id
          return (
            <g key={t.id}>
              <path className={'route' + (dim ? ' dim' : '')} d={d} stroke={STATUS_COLOR[t.status]} strokeDasharray={t.status === 'accepted' ? '5 5' : undefined} strokeWidth={hover === t.id ? 3.5 : 2} />
              <path className="route hit" d={d} onMouseMove={(e) => tripTip(e, t)} onClick={() => onOpen(t.id)} />
            </g>
          )
        })}
        {Object.entries(VILLAGE_POS).map(([v, [x, y]]) => (
          <g key={v}>
            <circle className="vil" cx={x} cy={y} r={5} />
            <text className="vlabel" x={x + 9} y={y + 4}>{v}</text>
          </g>
        ))}
        {[...waitingByVillage].map(([v, n]) => (
          <g key={'w' + v} onMouseMove={(e) => { setHover(null); setTip({ x: e.clientX, y: e.clientY, title: v, rows: [{ color: STATUS_COLOR.open, label: 'Loads waiting', value: String(n) }] }) }}
>
            <circle className="wait" cx={P[v][0]} cy={P[v][1]} r={6 + Math.min(4, n)} />
          </g>
        ))}
        {show.filter((t) => t.status !== 'accepted').map((t) => {
          const speed = t.status === 'in_transit' ? 0.012 : 0.006
          const f = reduce ? t.progress : Math.min(t.status === 'picking' ? 0.45 : 0.97, t.progress + (tick * speed) % 0.6)
          const [x, y] = along(routePts(t), f)
          return <circle key={'tm' + t.id} className="tempo" cx={x} cy={y} r={7} fill={STATUS_COLOR[t.status]} style={{ transition: reduce ? undefined : 'cx 1.2s linear, cy 1.2s linear', pointerEvents: 'none', opacity: hover && hover !== t.id ? 0.25 : 1 }} />
        })}
        {MANDIS.map((md) => {
          const [x, y] = MANDI_POS[md]
          return (
            <g key={md}>
              <rect className="mandi" x={x - 9} y={y - 9} width={18} height={18} rx={4} />
              <text className="mlabel" x={x} y={y - 30} textAnchor="middle">{md}</text>
              <text className="vlabel" x={x} y={y - 15} textAnchor="middle">{today(md)} loads today</text>
            </g>
          )
        })}
      </svg>
      <div className="hq-maplegend">
        <Legend items={[
          { label: `On the way (${trips.filter((t) => t.status === 'in_transit').length})`, color: STATUS_COLOR.in_transit, line: true },
          { label: `Collecting (${trips.filter((t) => t.status === 'picking').length})`, color: STATUS_COLOR.picking, line: true },
          { label: `Driver assigned (${trips.filter((t) => t.status === 'accepted').length})`, color: STATUS_COLOR.accepted, line: true },
          { label: `Waiting for a driver (${trips.filter((t) => t.status === 'open').length})`, color: STATUS_COLOR.open },
        ]} />
      </div>
      <Tooltip tip={tip} />
    </div>
  )
}

/* ---------------- live feed ---------------- */
interface Ev { id: string; at: number; icon: ReactNode; text: ReactNode; meta: string; fresh?: boolean }
function LiveFeed() {
  const H = hq()
  const seed = useMemo(() => {
    const ev: Ev[] = []
    H.loads.filter((l) => l.createdAt >= H.today - 2 * HOUR && l.createdAt <= H.now).forEach((l) => ev.push({
      id: 'b' + l.id, at: l.createdAt, icon: <PackagePlus size={16} />, text: <><b>{H.farmer[l.farmerId].name}</b> booked {num(l.kg)} kg {l.crop.toLowerCase()}</>, meta: `${l.from} to ${l.to}, ${l.channel === 'app' ? 'on the app' : l.channel === 'saathi' ? 'by talking to Saathi' : 'by keypad call'}`,
    }))
    H.trips.filter((t) => t.day === 0).forEach((t) => {
      const dr = t.driverId ? H.driver[t.driverId] : undefined
      if (dr && t.acceptedAt && t.acceptedAt >= H.today) ev.push({ id: 'a' + t.id, at: t.acceptedAt, icon: <Truck size={16} />, text: <><b>{dr.name}</b> took trip {t.id}</>, meta: `${t.loadIds.length} farmers, ${num(t.kg)} kg to ${t.to}` })
      if (dr && t.pickedAt) ev.push({ id: 'p' + t.id, at: t.pickedAt, icon: <MapPin size={16} />, text: <><b>{dr.name}</b> picked up in {t.froms[0]}</>, meta: `Trip ${t.id}` })
      if (dr && t.deliveredAt) ev.push({ id: 'd' + t.id, at: t.deliveredAt, icon: <Wallet size={16} />, text: <><b>{inr(t.fare)}</b> released to {dr.name}</>, meta: `Delivery code matched at ${t.to}` })
    })
    H.calls.filter((c) => c.at >= H.today && c.at <= H.now).slice(0, 25).forEach((c) => ev.push({
      id: 'c' + c.id, at: c.at, icon: <Bot size={16} />, text: <>Saathi call in {c.lang === 'pa' ? 'Punjabi' : c.lang === 'hi' ? 'Hindi' : 'English'}</>, meta: `${c.role === 'farmer' ? 'Farmer' : 'Driver'}, ${c.outcome === 'booked' ? 'booked a load' : c.outcome === 'trip_taken' ? 'took a trip' : c.outcome === 'tracking' ? 'asked where a load is' : c.outcome === 'handed_to_human' ? 'passed to helpline' : c.outcome === 'dropped' ? 'hung up early' : 'asked a question'}`,
    }))
    return ev.sort((a, b) => b.at - a.at).slice(0, 30)
  }, [])
  const [list, setList] = useState(seed)
  const n = useRef(0)
  useEffect(() => {
    const t = setInterval(() => {
      const r = Math.random()
      const f = H.farmers[Math.floor(Math.random() * H.farmers.length)]
      const d = H.drivers[Math.floor(Math.random() * H.drivers.length)]
      const crops = ['potato', 'cauliflower', 'peas', 'wheat', 'carrot', 'mustard greens']
      const md = MANDIS[Math.floor(Math.random() * 4)]
      const kg = 100 + 50 * Math.floor(Math.random() * 12)
      const e: Ev = r < 0.45
        ? { id: 'x' + n.current++, at: hqNow(), icon: <PackagePlus size={16} />, text: <><b>{f.name}</b> booked {kg} kg {crops[Math.floor(Math.random() * crops.length)]}</>, meta: `${f.village} to ${md}, ${Math.random() < 0.4 ? 'by talking to Saathi' : 'on the app'}`, fresh: true }
        : r < 0.7 ? { id: 'x' + n.current++, at: hqNow(), icon: <Bot size={16} />, text: <>Saathi call in {Math.random() < 0.6 ? 'Punjabi' : 'Hindi'}</>, meta: `${Math.random() < 0.7 ? 'Farmer' : 'Driver'}, ${Math.random() < 0.5 ? 'booked a load' : 'asked where a load is'}`, fresh: true }
          : r < 0.88 ? { id: 'x' + n.current++, at: hqNow(), icon: <MapPin size={16} />, text: <><b>{d.name}</b> picked up in {f.village}</>, meta: `${d.vehicle}, heading to ${md}`, fresh: true }
            : { id: 'x' + n.current++, at: hqNow(), icon: <Wallet size={16} />, text: <><b>{inr(1000 + 50 * Math.floor(Math.random() * 30))}</b> released to {d.name}</>, meta: `Delivery code matched at ${md}`, fresh: true }
      setList((l) => [e, ...l.map((x) => ({ ...x, fresh: false }))].slice(0, 40))
    }, 9000)
    return () => clearInterval(t)
  }, [])
  const now = hqNow()
  return (
    <ul className="hq-feed" aria-live="polite">
      {list.map((e) => (
        <li key={e.id} className={e.fresh ? 'fresh' : ''}>
          <span className="ic">{e.icon}</span>
          <div><div>{e.text}</div><div className="meta">{e.meta}</div></div>
          <time>{ago(e.at, now)}</time>
        </li>
      ))}
    </ul>
  )
}
