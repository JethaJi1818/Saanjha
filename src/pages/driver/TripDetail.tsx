import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { Screen, Sheet } from '../../components/Shell'
import { RouteMap, StatusPill } from '../../components/Bits'
import { cancelByDriver, deliver, me, messagesFor, pickUp, returnStep, tripById, tripLoads, useStore } from '../../data/store'
import { Calendar, Check, CircleCheckBig, MessageCircle, Phone, RefreshCw, Store, Truck, CropIcon, CornerDownLeft } from '../../components/Icons'
import { dayLabel, inr } from '../../lib'
import { startCall, toast } from '../../ui'

export function ActiveTrip() {
  const s = useStore()
  const u = me()!
  const t = s.trips.find((x) => x.driverId === u.id && ['accepted', 'picking', 'in_transit'].includes(x.status))
    ?? s.trips.find((x) => x.driverId === u.id && x.status === 'delivered' && x.returnLoad && x.returnLoad.status !== 'delivered')
  if (t) return <Navigate to={`/driver/trip/${t.id}`} replace />
  return (
    <Screen title="Current trip" back="/driver">
      <div className="page"><div className="card empty"><div className="e"><Truck size={26} /></div><b>No trip in progress</b><div className="small mt8">Accept a trip from the Trips tab.</div></div></div>
    </Screen>
  )
}

const REASONS = ['Vehicle broke down', 'Feeling unwell', 'Family emergency', 'Got stuck on another job', 'Other']

export default function TripDetail() {
  const s = useStore()
  const { id } = useParams()
  const nav = useNavigate()
  const u = me()!
  const t = tripById(id)
  const [codes, setCodes] = useState<Record<string, string>>({})
  const [err, setErr] = useState('')
  const [cancel, setCancel] = useState(false)
  const [reason, setReason] = useState(REASONS[0])
  if (!t) return <Navigate to="/driver" replace />
  if (t.driverId !== u.id) {
    return (
      <Screen title="Trip" back="/driver"><div className="page"><div className="card empty"><div className="e"><RefreshCw size={26} /></div><b>This trip is with {t.driverName ?? 'another driver'} now</b><div className="small mt8">The farmers were re-matched at no extra cost.</div></div></div></Screen>
    )
  }
  const loads = tripLoads(t).filter((l) => l.status !== 'cancelled')
  const real = loads.filter((l) => !l.seed && !l.byCall)
  const r = t.returnLoad
  const msgs = messagesFor(t.id).length
  function callFarmer(name: string) {
    startCall({ name, sub: 'Farmer', lines: ['हाँ जी, सत श्री अकाल। माल तैयार है, आप आ जाइए।'] })
  }
  function doDeliver() {
    try { deliver(t!.id, codes); toast(`${inr(t!.fare)} added to your wallet`); setErr('') } catch (e: any) { setErr(e.message) }
  }
  return (
    <Screen title="Trip" back="/driver">
      <div className="page">
        <div className="between"><StatusPill status={t.status} /><span className="big" style={{ fontSize: 24 }}>{inr(t.fare + (r ? r.pay : 0))}</span></div>
        <div className="meta mt8"><Calendar size={15} className="i" /> {dayLabel(t.day)} · {t.km} km · {t.vehicleType}</div>
        <div className="mt12"><RouteMap trip={t} /></div>

        <div className="sec">Pickups · {loads.length} <button className="link small" onClick={() => nav(`/chat/${t.id}`)}><MessageCircle size={15} className="i" /> Chat{msgs ? ` (${msgs})` : ''}</button></div>
        {loads.map((l, i) => {
          const done = t.pickedLoadIds.includes(l.id)
          return (
            <div key={l.id} className="card" style={{ opacity: done ? .75 : 1 }}>
              <div className="between"><b>{i + 1}. {l.from}</b>{done ? <span className="pill ok"><Check size={13} strokeWidth={3} /> Picked</span> : <span className="pill dim">7:{30 + i * 20} AM</span>}</div>
              <div className="meta mt8">{l.farmerName} · <CropIcon crop={l.crop} /> {l.crop} {l.kg} kg{l.byCall ? ' · booked by call' : ''}</div>
              {!done && t.status !== 'delivered' && (
                <div className="btns b3 mt12">
                  <button className="btn sm light" onClick={() => callFarmer(l.farmerName)} aria-label="Call farmer"><Phone size={18} /></button>
                  <button className="btn sm light" onClick={() => nav(`/chat/${t.id}`)} aria-label="Chat"><MessageCircle size={18} /></button>
                  <button className="btn sm" onClick={() => { pickUp(t.id, l.id); toast(`Picked up ${l.kg} kg from ${l.farmerName}`) }}><Check size={18} strokeWidth={2.6} /> Picked</button>
                </div>
              )}
            </div>
          )
        })}

        {t.status === 'in_transit' && (
          <div className="card sun mt16">
            <h3 className="row" style={{ gap: 8 }}><Store size={20} /> Deliver at {t.to}</h3>
            {real.length > 0 ? <p className="small mt8">Ask each farmer for their 4-digit delivery code. It releases your payment.</p> : <p className="small mt8">Unload at the mandi and confirm.</p>}
            {real.map((l) => (
              <div key={l.id} className="mt12">
                <div className="label" style={{ margin: '0 0 6px' }}>{l.farmerName}'s code <span className="tiny muted">(demo: {l.deliveryCode})</span></div>
                <input className="input" inputMode="numeric" maxLength={4} value={codes[l.id] ?? ''} onChange={(e) => setCodes({ ...codes, [l.id]: e.target.value.replace(/\D/g, '') })} style={{ letterSpacing: 8, textAlign: 'center' }} />
              </div>
            ))}
            {err && <div className="err mt12">{err}</div>}
            <button className="btn mt12" onClick={doDeliver}>Confirm delivery · get {inr(t.fare)}</button>
          </div>
        )}

        {r && (
          <div className="card mt16" style={{ borderLeft: '6px solid #24598e' }}>
            <div className="between"><b className="row" style={{ gap: 6 }}><CornerDownLeft size={18} /> Return load</b><b>{inr(r.pay)}</b></div>
            <div className="meta mt8">{r.kg} kg {r.what} · {r.dealer}<br />{r.from} → {r.to}</div>
            {t.status !== 'delivered' && <div className="small muted mt8">Starts after you deliver at {t.to}.</div>}
            {t.status === 'delivered' && r.status === 'accepted' && <button className="btn mt12" onClick={() => { returnStep(t.id); toast('Return load on board') }}>Picked up return load</button>}
            {t.status === 'delivered' && r.status === 'picked' && <button className="btn mt12" onClick={() => { returnStep(t.id); toast(`${inr(r.pay)} added. No empty ride home!`) }}>Delivered at {r.to} · get {inr(r.pay)}</button>}
            {r.status === 'delivered' && <div className="save">Delivered. {inr(r.pay)} earned on the way home.</div>}
          </div>
        )}

        {t.status === 'delivered' && (
          <div className="card mt16 center"><div className="e good"><CircleCheckBig size={28} /></div><b>Trip complete. {inr(t.fare)} added to your wallet.</b><button className="btn light mt12" onClick={() => nav('/driver')}>Find next trip</button></div>
        )}

        {t.status === 'accepted' && <button className="btn danger mt24" onClick={() => setCancel(true)}>I can't do this trip</button>}
      </div>
      <Sheet open={cancel} onClose={() => setCancel(false)}>
        <h2>Cancel this trip?</h2>
        <p className="small mt8">The farmers won't be stranded: Saanjha re-matches them to another driver straight away, at the same price or less.</p>
        <div className="stack mt12">{REASONS.map((x) => <button key={x} className={'chip' + (reason === x ? ' sel' : '')} onClick={() => setReason(x)}>{x}</button>)}</div>
        <div className="btns mt16">
          <button className="btn light" onClick={() => setCancel(false)}>Keep trip</button>
          <button className="btn pink" onClick={() => { cancelByDriver(t.id, reason); setCancel(false); toast('Trip handed over. Farmers re-matched.'); nav('/driver') }}>Cancel trip</button>
        </div>
      </Sheet>
    </Screen>
  )
}
