import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Screen, MicIcon } from '../../components/Shell'
import { acceptTrip, getState, me, offersFor, skipTrip, tripKg, tripLoads, updateMe, useStore, wallet } from '../../data/store'
import { VEHICLES } from '../../data/geo'
import { Calendar, ClipboardList, CornerDownLeft, CropIcon, Fuel, MapIcon, MapPin, Moon, Phone, TrendingUp, Wallet, Wheat } from '../../components/Icons'
import { dayLabel, inr } from '../../lib'
import { openSaathi, toast } from '../../ui'
import type { Trip } from '../../data/types'

export default function Offers() {
  const s = useStore()
  const nav = useNavigate()
  const u = me()!
  const offers = offersFor(u.id)
  const active = s.trips.find((t) => t.driverId === u.id && ['accepted', 'picking', 'in_transit'].includes(t.status))
  const week = (s.pastTrips[u.id] ?? []).filter((p) => Date.now() - p.at < 7 * 864e5)
  const earned = week.reduce((a, p) => a + p.pay, 0)
  const returns = week.filter((p) => p.route.startsWith('Return'))
  return (
    <Screen>
      <div className="hero">
        <div className="between">
          <div><h1>{u.name.split(' ')[0]} ji</h1><p>{u.vehicle?.type} · {u.vehicle?.number} · {VEHICLES[u.vehicle?.type ?? 'Tata Ace'].cap} kg</p></div>
          <button className="row" onClick={() => { updateMe({ online: !u.online }); toast(u.online ? 'You are offline. No new trips.' : 'You are online') }} style={{ background: 'rgba(255,255,255,.1)', borderRadius: 20, padding: '6px 8px 6px 12px', color: 'var(--paper)', fontWeight: 700 }}>
            {u.online ? 'Online' : 'Offline'} <span className={'sw' + (u.online ? ' on' : '')} />
          </button>
        </div>
        <div className="stats mt16 dark" style={{ background: 'transparent' }}>
          <div className="stat"><b>{inr(earned)}</b><span>This week</span></div>
          <div className="stat"><b>{week.length}</b><span>Trips this week</span></div>
          <div className="stat"><b>{returns.reduce((a, p) => a + p.km, 0)} km</b><span>Empty km saved</span></div>
        </div>
      </div>
      <div className="page lift">
        <button className="miccta" onClick={openSaathi}>
          <span className="m"><MicIcon size={30} color="#f2b705" /></span>
          <span><b className="hi">बोलकर काम लीजिए</b><b style={{ fontSize: 16, marginTop: 2 }}>Hear offers, say “हाँ” or “नहीं”</b></span>
        </button>

        {active && (
          <Link to={`/driver/trip/${active.id}`} className="card dark mt16" style={{ display: 'block' }}>
            <div className="between"><b className="row" style={{ gap: 8 }}><MapIcon size={18} /> Current trip</b><span className="pill wait">{active.status === 'in_transit' ? 'On the way' : active.status === 'picking' ? 'Collecting' : 'Accepted'}</span></div>
            <div className="route" style={{ color: 'var(--paper)' }}>{[...new Set(tripLoads(active).map((l) => l.from))].join(' → ')} → {active.to}</div>
            <div className="small" style={{ opacity: .8 }}>{inr(active.fare)}{active.returnLoad ? ` + return ${inr(active.returnLoad.pay)}` : ''} · tap to open</div>
          </Link>
        )}

        <div className="sec">New trips near you <span className="pill pink">{u.online ? offers.length : 0}</span></div>
        {!u.online && <div className="card empty"><div className="e"><Moon size={26} /></div><b>You're offline</b><div className="small mt8">Go online to see new trips.</div><button className="btn mt12" onClick={() => updateMe({ online: true })}>Go online</button></div>}
        {u.online && offers.length === 0 && <div className="card empty"><div className="e"><ClipboardList size={26} /></div><b>No new trips right now</b><div className="small mt8">We'll notify you when farmers near you post loads.</div></div>}
        {u.online && offers.map((t) => <OfferCard key={t.id} t={t} busy={!!active} onOpen={(id) => nav(`/driver/trip/${id}`)} />)}
        <p className="small muted center mt16">You choose every load. Skipping never affects your rating.</p>
        <div className="sec">Your earnings</div>
        <div className="tiles">
          <Link to="/driver/earnings" className="tile"><span className="ic"><TrendingUp size={22} /></span><b>{week.length} trips</b><span>Count & history</span></Link>
          <Link to="/wallet" className="tile"><span className="ic"><Wallet size={22} /></span><b>{inr(wallet(u.id).balance)}</b><span>Withdraw to UPI</span></Link>
        </div>
      </div>
    </Screen>
  )
}

function OfferCard({ t, busy, onOpen }: { t: Trip; busy: boolean; onOpen: (id: string) => void }) {
  const u = me()!
  const [ret, setRet] = useState(!!t.returnLoad)
  const [err, setErr] = useState('')
  const loads = tripLoads(t)
  const kg = tripKg(t)
  const cap = VEHICLES[t.vehicleType].cap
  const myCap = VEHICLES[u.vehicle?.type ?? 'Tata Ace'].cap
  const fuel = Math.round(t.km * 2 * 7.5)
  const stops = [...new Set(loads.map((l) => l.from))]
  function accept() {
    try { acceptTrip(t.id, ret); toast('Trip accepted. Farmers notified.'); onOpen(t.id) } catch (e: any) { setErr(e.message) }
  }
  return (
    <div className="card">
      <div className="between">
        <span className={'pill ' + (loads.length > 1 ? 'wait' : 'info')}>{loads.length > 1 ? `Shared · ${loads.length} shippers` : 'Single load'}{loads.some((l) => l.byCall) ? ' · by call' : ''}</span>
        <span className="big" style={{ fontSize: 26 }}>{inr(t.fare + (ret && t.returnLoad ? t.returnLoad.pay : 0))}</span>
      </div>
      <div className="stops">
        {stops.map((st) => {
          const here = loads.filter((l) => l.from === st)
          return <div key={st} className="stop"><b>{st}</b> <span className="muted small">· {here.map((l, i) => <span key={l.id}>{i ? ', ' : ''}<CropIcon crop={l.crop} size={14} /> {l.kg} kg</span>)}</span></div>
        })}
        <div className="stop end"><b>{t.to}</b> <span className="muted small">· drop</span></div>
      </div>
      <div className="small muted">Load {kg} / {cap} kg · needs {t.vehicleType}</div>
      <div className="fillbar"><div style={{ width: Math.min(100, (kg / cap) * 100) + '%' }} /></div>
      <div className="row small muted mt8" style={{ gap: 14 }}><span><Calendar size={14} className="i" /> {dayLabel(t.day)}</span><span><MapPin size={14} className="i" /> {t.km} km</span><span><Fuel size={14} className="i" /> ~{inr(fuel)}</span></div>
      {t.returnLoad && (
        <button className={'retbox' + (ret ? ' on' : '')} style={{ width: '100%', textAlign: 'left' }} onClick={() => setRet(!ret)}>
          <span className={'sw' + (ret ? ' on' : '')} />
          <span className="grow small"><b><CornerDownLeft size={14} className="i" /> Return load +{inr(t.returnLoad.pay)}</b><br />{t.returnLoad.kg} kg {t.returnLoad.what.toLowerCase()}, {t.returnLoad.from} → {t.returnLoad.to} ({t.returnLoad.dealer}). No empty ride home.</span>
        </button>
      )}
      {kg > myCap && <div className="hint mt8">Too heavy for your {u.vehicle?.type} ({myCap} kg).</div>}
      {busy && <div className="hint mt8">Finish your current trip before taking another.</div>}
      {err && <div className="err mt8">{err}</div>}
      <div className="btns mt12" style={{ gridTemplateColumns: '1fr 2fr' }}>
        <button className="btn light" onClick={() => { skipTrip(t.id); toast('Skipped. Offered to another driver.') }}>Skip</button>
        <button className="btn" disabled={kg > myCap || busy} onClick={accept}>Accept trip</button>
      </div>
    </div>
  )
}
