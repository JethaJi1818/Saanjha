import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Screen, MicIcon, Sheet } from '../../components/Shell'
import { Loc } from '../../components/Loc'
import { acceptTrip, me, offersFor, setOnline, skipTrip, tripKg, tripLoads, tripRoute, useStore, wallet } from '../../data/store'
import { VEHICLES } from '../../data/geo'
import { Calendar, ClipboardList, CropIcon, Fuel, MapIcon, MapPin, Moon, Power, TrendingUp, Wallet } from '../../components/Icons'
import { dayLabel, inr } from '../../lib'
import { openSaathi, toast } from '../../ui'
import { useLang } from '../../i18n'
import type { Trip } from '../../data/types'

export default function Offers() {
  const s = useStore()
  const nav = useNavigate()
  const lang = useLang()
  const u = me()!
  const online = u.online !== false
  const [confirmOff, setConfirmOff] = useState(false)
  const offers = online ? offersFor(u.id) : []
  const active = s.trips.find((t) => t.driverId === u.id && ['accepted', 'picking', 'in_transit'].includes(t.status))
  const week = (s.pastTrips[u.id] ?? []).filter((p) => Date.now() - p.at < 7 * 864e5)
  const earned = week.reduce((a, p) => a + p.pay, 0)
  const kg = week.reduce((a, p) => a + p.kg, 0)
  const yesNo = lang === 'pa' ? ['“ਹਾਂ”', '“ਨਹੀਂ”'] : lang === 'hi' ? ['“हाँ”', '“नहीं”'] : ['“yes”', '“no”']
  function toggle() {
    if (online) setConfirmOff(true)
    else { setOnline(true); toast("You're online. New trips will come to you.") }
  }
  return (
    <Screen>
      <div className="page" style={{ paddingBottom: 0 }}>
        <div className={'herocard' + (online ? '' : ' off')}>
          <div className="between" style={{ alignItems: 'flex-start' }}>
            <div><p className="hc-k">{u.vehicle?.type} · {u.vehicle?.number}</p><h1>{u.name.split(' ')[0]} ji</h1>
              <p className="hc-sub">{online ? `Receiving trips near ${u.village} · up to ${VEHICLES[u.vehicle?.type ?? 'Tata Ace'].cap} kg` : 'Offline · new trip offers are paused'}</p></div>
            <button className={'hc-toggle' + (online ? ' on' : '')} onClick={toggle} aria-pressed={online} aria-label={online ? 'Go offline' : 'Go online'}>
              <span className="lbl">{online ? 'Online' : 'Offline'}</span> <span className={'sw' + (online ? ' on' : '')} />
            </button>
          </div>
          <div className="hc-stats">
            <div><b>{inr(earned)}</b><span>This week</span></div>
            <div><b>{week.length}</b><span>Trips this week</span></div>
            <div><b>{kg >= 1000 ? (kg / 1000).toFixed(1) + ' t' : kg + ' kg'}</b><span>Carried this week</span></div>
          </div>
          <div className="hc-band" />
        </div>
      </div>
      <div className="page lift">
        {online ? (
          <button className="miccta" onClick={openSaathi}>
            <span className="m"><MicIcon size={30} color="#f2b705" /></span>
            <span><b className="hi"><Loc hi="बोलकर काम लीजिए" pa="ਬੋਲ ਕੇ ਕੰਮ ਲਓ" /></b><b style={{ fontSize: 16, marginTop: 2 }}>Hear offers, say {yesNo[0]} or {yesNo[1]}</b></span>
          </button>
        ) : (
          <div className="card offcard">
            <div className="e"><Moon size={28} /></div>
            <h2>You're offline</h2>
            <p className="small muted mt8">New trip offers are paused and farmers won't see you as available.{active ? ' Your current trip continues as normal.' : ''}</p>
            <button className="btn mt16" onClick={toggle}><Power size={20} /> Go online</button>
          </div>
        )}

        {active && (
          <Link to={`/driver/trip/${active.id}`} className="card accent mt16" style={{ display: 'block' }}>
            <div className="between"><b className="row" style={{ gap: 8 }}><MapIcon size={18} /> Current trip</b><span className="pill wait">{active.status === 'in_transit' ? 'On the way' : active.status === 'picking' ? 'Collecting' : 'Accepted'}</span></div>
            <div className="route">{tripRoute(active)}</div>
            <div className="small muted">{inr(active.fare)} · tap to open</div>
          </Link>
        )}

        {online && (
          <>
            <div className="sec">New trips near you <span className="pill pink">{offers.length}</span></div>
            {offers.length === 0 && <div className="card empty"><div className="e"><ClipboardList size={26} /></div><b>No new trips right now</b><div className="small mt8">We'll notify you when farmers near you post loads.</div></div>}
            {offers.map((t) => <OfferCard key={t.id} t={t} busy={!!active} onOpen={(id) => nav(`/driver/trip/${id}`)} />)}
            <p className="small muted center mt16">You choose every load. Skipping never affects your rating.</p>
          </>
        )}

        <div className="sec">Your earnings</div>
        <div className="tiles">
          <Link to="/driver/earnings" className="tile t-green"><span className="ic"><TrendingUp size={22} /></span><b>{week.length} trips</b><span>Count & history</span></Link>
          <Link to="/wallet" className="tile t-sun"><span className="ic"><Wallet size={22} /></span><b>{inr(wallet(u.id).balance)}</b><span>Withdraw to UPI</span></Link>
        </div>
      </div>
      <Sheet open={confirmOff} onClose={() => setConfirmOff(false)}>
        <div className="row"><span className="ico"><Moon size={22} /></span><h2>Go offline?</h2></div>
        <p className="mt12">You won't get new trip offers until you come back online.</p>
        {active && <div className="hint mt12">Your current trip ({tripRoute(active)}) continues as normal.</div>}
        <div className="btns mt16">
          <button className="btn light" onClick={() => setConfirmOff(false)}>Stay online</button>
          <button className="btn" onClick={() => { setOnline(false); setConfirmOff(false); toast('You are offline. New offers paused.') }}>Go offline</button>
        </div>
      </Sheet>
    </Screen>
  )
}

function OfferCard({ t, busy, onOpen }: { t: Trip; busy: boolean; onOpen: (id: string) => void }) {
  const u = me()!
  const [err, setErr] = useState('')
  const loads = tripLoads(t)
  const kg = tripKg(t)
  const cap = VEHICLES[t.vehicleType].cap
  const myCap = VEHICLES[u.vehicle?.type ?? 'Tata Ace'].cap
  const fuel = Math.round(t.km * 2 * 7.5)
  const stops = [...new Set(loads.map((l) => l.from))]
  function accept() {
    try { acceptTrip(t.id); toast('Trip accepted. Farmers notified.'); onOpen(t.id) } catch (e: any) { setErr(e.message) }
  }
  return (
    <div className="card offer">
      <div className="between">
        <span className={'pill ' + (loads.length > 1 ? 'wait' : 'info')}>{loads.length > 1 ? `Shared · ${loads.length} shippers` : 'Single load'}{loads.some((l) => l.byCall) ? ' · by call' : ''}</span>
        <span className="big" style={{ fontSize: 26 }}>{inr(t.fare)}</span>
      </div>
      <div className="stops">
        {stops.map((st) => {
          const here = loads.filter((l) => l.from === st)
          return <div key={st} className="stop"><b>{st}</b> <span className="muted small">· {here.map((l, i) => <span key={l.id}>{i ? ', ' : ''}<CropIcon crop={l.crop} size={14} /> {l.crop} {l.kg} kg</span>)}</span></div>
        })}
        <div className="stop end"><b>{t.to}</b> <span className="muted small">· drop</span></div>
      </div>
      <div className="small muted">Load {kg} / {cap} kg · needs {t.vehicleType}</div>
      <div className="fillbar"><div style={{ width: Math.min(100, (kg / cap) * 100) + '%' }} /></div>
      <div className="row small muted mt8" style={{ gap: 14 }}><span><Calendar size={14} className="i" /> {dayLabel(t.day)}</span><span><MapPin size={14} className="i" /> {t.km} km</span><span><Fuel size={14} className="i" /> ~{inr(fuel)}</span></div>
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
