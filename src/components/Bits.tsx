import type { Load, Trip } from '../data/types'
import { POS, km } from '../data/geo'
import { CropIcon } from './Icons'
import { tripLoads, tripProgress } from '../data/store'
import { split } from '../data/pricing'
import { inr } from '../lib'

const COLORS = ['#1d5a44', '#f2b705', '#c2255c', '#7a1238', '#2f8a64', '#24598e']

export function StatusPill({ status }: { status: string }) {
  const m: Record<string, [string, string]> = {
    searching: ['wait', 'Finding driver'], matched: ['info', 'Driver assigned'], picked: ['ok', 'Picked up'], in_transit: ['ok', 'On the way'],
    delivered: ['dim', 'Delivered'], cancelled: ['bad', 'Cancelled'], open: ['wait', 'Open'], accepted: ['info', 'Accepted'], picking: ['ok', 'Collecting'],
  }
  const [c, t] = m[status] ?? ['dim', status]
  return <span className={'pill dotted ' + c}>{t}</span>
}

export function RouteMap({ trip, highlight }: { trip: Trip; highlight?: string }) {
  const loads = tripLoads(trip).filter((l) => l.status !== 'cancelled')
  const stops = [...new Set(loads.map((l) => l.from))]
  const pts = [...stops, trip.to].map((p) => POS[p] ?? [0, 0])
  const prog = tripProgress(trip)
  // tempo position along the polyline
  const segs = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]))
  const total = segs.reduce((a, b) => a + b, 0) || 1
  let d = prog * total, pos = pts[0]
  for (let i = 0; i < segs.length; i++) {
    if (d <= segs[i]) { const a = pts[i], b = pts[i + 1], f = segs[i] ? d / segs[i] : 0; pos = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; break }
    d -= segs[i]; pos = pts[i + 1]
  }
  const showTempo = ['accepted', 'picking', 'in_transit', 'delivered'].includes(trip.status)
  const ret = trip.returnLoad && trip.returnLoad.status !== 'offered' ? trip.returnLoad : undefined
  // fit the view to this route
  const all = [...pts, ...(ret ? [POS[ret.to]] : [])]
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1])
  const pad = 46
  let w = Math.max(...xs) - Math.min(...xs) + pad * 2, h = Math.max(...ys) - Math.min(...ys) + pad * 2
  w = Math.max(w, 220); h = Math.max(h, 140)
  if (w / h < 520 / 340) w = (h * 520) / 340; else h = (w * 340) / 520
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2
  const k = w / 520
  const vb = `${cx - w / 2} ${cy - h / 2} ${w} ${h}`
  return (
    <svg className="map" viewBox={vb} role="img" aria-label="Route map">
      {Object.entries(POS).map(([n, [x, y]]) => <circle key={n} cx={x} cy={y} r={3 * k} fill="#cdbf9f" />)}
      {ret && <polyline points={[POS[ret.from], POS[ret.to]].map((p) => p.join(',')).join(' ')} fill="none" stroke="#24598e" strokeWidth={3 * k} strokeDasharray={`${7 * k} ${6 * k}`} />}
      <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="#1d5a44" strokeWidth={5 * k} strokeLinecap="round" strokeLinejoin="round" opacity=".9" />
      {stops.map((s, i) => {
        const [x, y] = POS[s]
        const r = 11 * k
        return (
          <g key={s}>
            <path d={`M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`} fill={s === highlight ? '#c2255c' : '#f2b705'} stroke="#fff" strokeWidth={2 * k} />
            <text x={x} y={y - 16 * k} textAnchor="middle" fontSize={15 * k} fontWeight="700" fill="#1a1612" stroke="#efe6d2" strokeWidth={4 * k} paintOrder="stroke">{s}</text>
            <text x={x} y={y + 4 * k} textAnchor="middle" fontSize={10 * k} fontWeight="800" fill="#1a1612">{i + 1}</text>
          </g>
        )
      })}
      <g>
        <rect x={POS[trip.to][0] - 11 * k} y={POS[trip.to][1] - 11 * k} width={22 * k} height={22 * k} rx={4 * k} fill="#0f3b2e" />
        <text x={POS[trip.to][0]} y={POS[trip.to][1] + 30 * k} textAnchor="middle" fontSize={15 * k} fontWeight="800" fill="#0f3b2e" stroke="#efe6d2" strokeWidth={4 * k} paintOrder="stroke">{trip.to}</text>
      </g>
      {ret && <text x={POS[ret.to][0]} y={POS[ret.to][1] + 24 * k} textAnchor="middle" fontSize={13 * k} fontWeight="700" fill="#24598e">Return · {ret.to}</text>}
      {showTempo && (
        <g transform={`translate(${pos[0]},${pos[1]}) scale(${k})`}>
          <circle r="18" fill="#c2255c" opacity=".18"><animate attributeName="r" values="14;24;14" dur="1.8s" repeatCount="indefinite" /></circle>
          <circle r="15" fill="#c2255c" stroke="#fff" strokeWidth="3" />
          <g transform="translate(-8.5,-6)" fill="#fff">
            <rect x="0" y="1" width="10.5" height="8" rx="1.2" />
            <path d="M11.5 3.5h2.6l2.4 2.8V9h-5z" />
            <circle cx="3.2" cy="10.6" r="1.8" stroke="#c2255c" strokeWidth="1" />
            <circle cx="13.3" cy="10.6" r="1.8" stroke="#c2255c" strokeWidth="1" />
          </g>
        </g>
      )}
    </svg>
  )
}

export function PriceSplit({ trip, youId }: { trip: Trip; youId?: string }) {
  const loads = tripLoads(trip).filter((l) => l.status !== 'cancelled')
  const shares = split(loads.map((l) => ({ from: l.from, kg: l.kg })), trip.to, trip.fare)
  const total = shares.reduce((a, b) => a + b, 0) || 1
  return (
    <div>
      <div className="kv"><span>Full trip ({trip.km} km, {trip.vehicleType})</span><b>{inr(trip.fare)}</b></div>
      <div className="splitbar">{shares.map((s, i) => <div key={i} style={{ width: (s / total) * 100 + '%', background: COLORS[i % COLORS.length] }} />)}</div>
      {loads.map((l, i) => {
        const shown = l.id === youId ? Math.min(l.quoted, shares[i]) : shares[i]
        return (
          <div key={l.id} className={'sl' + (l.id === youId ? ' you' : '')}>
            <span><span className="d" style={{ background: COLORS[i % COLORS.length] }} />{l.id === youId ? 'You' : l.farmerName} · {l.kg} kg · {km(l.from, trip.to)} km</span>
            <span>{inr(shown)}</span>
          </div>
        )
      })}
      <div className="formula">Each share = trip fare × (your kg × your km) ÷ (everyone's kg × km). Every shipper on this trip sees this same breakdown. No hidden charges.</div>
    </div>
  )
}

export function LoadLine({ l }: { l: Load }) {
  return <span><CropIcon crop={l.crop} /> {l.crop} · {l.kg} kg</span>
}
