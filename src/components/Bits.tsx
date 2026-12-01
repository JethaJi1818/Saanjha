import type { Load, Trip } from '../data/types'
import { POS, km } from '../data/geo'
import { CropIcon } from './Icons'
import { tripLoads, tripProgress } from '../data/store'
import { inr } from '../lib'


export function StatusPill({ status }: { status: string }) {
  const m: Record<string, [string, string]> = {
    searching: ['wait', 'Finding driver'], matched: ['info', 'Driver assigned'], picked: ['ok', 'Picked up'], in_transit: ['ok', 'On the way'],
    delivered: ['dim', 'Delivered'], cancelled: ['bad', 'Cancelled'], open: ['wait', 'Open'], accepted: ['info', 'Accepted'], picking: ['ok', 'Collecting'],
  }
  const [c, t] = m[status] ?? ['dim', status]
  return <span className={'pill dotted ' + c}>{t}</span>
}

// `only` = the farmer's own load: the map then shows just their pickup and the mandi (other shippers stay private)
export function RouteMap({ trip, highlight, only }: { trip: Trip; highlight?: string; only?: Load }) {
  const loads = tripLoads(trip).filter((l) => l.status !== 'cancelled')
  const stops = only ? [only.from] : [...new Set(loads.map((l) => l.from))]
  const pts = [...stops, trip.to].map((p) => POS[p] ?? [0, 0])
  const raw = tripProgress(trip)
  const prog = !only ? raw
    : only.status === 'delivered' ? 1
    : only.status === 'in_transit' ? Math.min(0.97, 0.1 + ((raw - 0.5) / 0.5) * 0.9)
    : only.status === 'picked' ? 0.05 : 0
  // tempo position along the polyline
  const segs = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]))
  const total = segs.reduce((a, b) => a + b, 0) || 1
  let d = prog * total, pos = pts[0]
  for (let i = 0; i < segs.length; i++) {
    if (d <= segs[i]) { const a = pts[i], b = pts[i + 1], f = segs[i] ? d / segs[i] : 0; pos = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; break }
    d -= segs[i]; pos = pts[i + 1]
  }
  const showTempo = ['accepted', 'picking', 'in_transit', 'delivered'].includes(trip.status)
  // fit the view to this route
  const all = pts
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
      {Object.entries(POS).map(([n, [x, y]]) => <circle key={n} className="mdot" cx={x} cy={y} r={3 * k} fill="#cdbf9f" />)}
      <polyline className="mroad" points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="#1d5a44" strokeWidth={5 * k} strokeLinecap="round" strokeLinejoin="round" opacity=".9" />
      {stops.map((s, i) => {
        const [x, y] = POS[s]
        const r = 11 * k
        return (
          <g key={s}>
            <path d={`M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`} className="mpin" fill={s === highlight ? '#c2255c' : '#f2b705'} stroke="#fff" strokeWidth={2 * k} />
            <text className="mlbl" x={x} y={y - 16 * k} textAnchor="middle" fontSize={15 * k} fontWeight="700" fill="#1a1612" stroke="#efe6d2" strokeWidth={4 * k} paintOrder="stroke">{s}</text>
            {!only && <text x={x} y={y + 4 * k} textAnchor="middle" fontSize={10 * k} fontWeight="800" fill="#1a1612">{i + 1}</text>}
          </g>
        )
      })}
      <g>
        <rect x={POS[trip.to][0] - 11 * k} y={POS[trip.to][1] - 11 * k} width={22 * k} height={22 * k} rx={4 * k} className="mandi" fill="#0f3b2e" />
        <text className="mandil" x={POS[trip.to][0]} y={POS[trip.to][1] + 30 * k} textAnchor="middle" fontSize={15 * k} fontWeight="800" fill="#0f3b2e" stroke="#efe6d2" strokeWidth={4 * k} paintOrder="stroke">{trip.to}</text>
      </g>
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

// The farmer's own price breakdown. Other shippers on the trip stay private: no names, villages, weights or charges.
export function PriceSplit({ trip, you }: { trip: Trip; you: Load }) {
  const loads = tripLoads(trip).filter((l) => l.status !== 'cancelled')
  const w = loads.map((l) => l.kg * km(l.from, trip.to))
  const total = w.reduce((a, b) => a + b, 0) || 1
  const mine = you.kg * km(you.from, trip.to)
  const pct = Math.round((mine / total) * 100)
  const share = Math.round((trip.fare * mine) / total)
  const others = loads.length - 1
  return (
    <div>
      <div className="kv"><span>Full tempo fare ({trip.km} km, {trip.vehicleType})</span><b>{inr(trip.fare)}</b></div>
      <div className="kv"><span>Your load</span><b>{you.kg} kg × {km(you.from, trip.to)} km</b></div>
      <div className="kv"><span>Your part of the trip</span><b>{pct}%</b></div>
      <div className="splitbar"><div style={{ width: pct + '%', background: 'var(--field2)' }} /><div style={{ width: 100 - pct + '%', background: 'var(--rule)' }} /></div>
      <div className="kv"><span><b>Your share ({pct}% of {inr(trip.fare)})</b></span><b>{inr(Math.min(you.quoted, share))}</b></div>
      {others > 0 && <div className="small muted mt8">Shared with {others} other shipper{others > 1 ? 's' : ''}. Their details are private, and yours are private to them.</div>}
      <div className="formula">Everyone's share is worked out the same way: trip fare × (your kg × your km) ÷ (all kg × km on the trip). Your locked price never goes up.</div>
    </div>
  )
}

export function LoadLine({ l }: { l: Load }) {
  return <span><CropIcon crop={l.crop} /> {l.crop} · {l.kg} kg</span>
}
