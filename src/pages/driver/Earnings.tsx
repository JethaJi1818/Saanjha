import { Screen } from '../../components/Shell'
import { me, useStore, wallet } from '../../data/store'
import { inr, ago } from '../../lib'
import { useNavigate } from 'react-router-dom'
import { Scale, Truck } from '../../components/Icons'
import { VEHICLES } from '../../data/geo'

export default function Earnings() {
  const s = useStore()
  const nav = useNavigate()
  const u = me()!
  const all = s.pastTrips[u.id] ?? []
  const now = Date.now()
  const today = all.filter((p) => now - p.at < 864e5)
  const week = all.filter((p) => now - p.at < 7 * 864e5)
  const days = [...Array(7)].map((_, i) => {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (6 - i))
    const sum = all.filter((p) => p.at >= d.getTime() && p.at < d.getTime() + 864e5).reduce((a, p) => a + p.pay, 0)
    return { label: d.toLocaleDateString('en-IN', { weekday: 'short' }), sum, today: i === 6 }
  })
  const max = Math.max(1, ...days.map((d) => d.sum))
  const fill = week.length ? Math.round((week.reduce((a, p) => a + p.kg, 0) / week.length / (VEHICLES[u.vehicle?.type ?? 'Tata Ace'].cap)) * 100) : 0
  return (
    <Screen title="Earnings & trips" back="/driver">
      <div className="page">
        <div className="stats">
          <div className="stat"><b>{today.length}</b><span>Trips today</span></div>
          <div className="stat"><b>{week.length}</b><span>Trips this week</span></div>
          <div className="stat"><b>{all.length}</b><span>All trips</span></div>
        </div>
        <div className="card mt12">
          <div className="between"><div><div className="small muted">Earned this week</div><div className="big">{inr(week.reduce((a, p) => a + p.pay, 0))}</div></div><button className="btn sm sun" style={{ width: 'auto' }} onClick={() => nav('/wallet')}>Withdraw</button></div>
          <div className="bars">{days.map((d) => <div key={d.label} className={d.today ? 'today' : ''}><span>{d.sum ? Math.round(d.sum / 100) / 10 + 'k' : ''}</span><i style={{ height: (d.sum / max) * 80 + 2 + 'px' }} />{d.label}</div>)}</div>
        </div>
        <div className="card mt12 row"><span className="ico"><Scale size={22} /></span><div><b>Your tempo ran {fill}% full on average</b><div className="small muted">Shared loads keep your vehicle full, so every km pays.</div></div></div>
        <div className="sec">Trip history · wallet {inr(wallet(u.id).balance)}</div>
        {all.length === 0 && <div className="empty">No trips yet.</div>}
        {all.map((p) => (
          <div key={p.id} className="li"><span className="ic"><Truck size={20} /></span><span className="grow"><b className="small">{p.route}</b><div className="tiny muted">{p.km} km · {p.kg} kg · {ago(p.at)}</div></span><span className="amt plus">+{inr(p.pay)}</span></div>
        ))}
      </div>
    </Screen>
  )
}
