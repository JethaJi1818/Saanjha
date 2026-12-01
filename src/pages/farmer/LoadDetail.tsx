import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { Screen, Sheet } from '../../components/Shell'
import { PriceSplit, RouteMap, StatusPill } from '../../components/Bits'
import { cancelLoad, getState, loadById, messagesFor, SIM_DRIVERS, tripById, tripLoads, useStore } from '../../data/store'
import { Banknote, Check, CircleCheckBig, CropIcon, Handshake, Lock, MessageCircle, Phone, RefreshCw, Search, ShieldCheck, Star, Undo2 } from '../../components/Icons'
import { dayLabel, inr, time } from '../../lib'
import { startCall, toast } from '../../ui'
import { useLang } from '../../i18n'
import { line } from '../../voice/lines'
import { Loc } from '../../components/Loc'

const ORDER = ['searching', 'matched', 'picked', 'in_transit', 'delivered']

export default function LoadDetail() {
  const s = useStore()
  const { id } = useParams()
  const nav = useNavigate()
  const l = loadById(id!)
  const lang = useLang()
  const [confirm, setConfirm] = useState(false)
  const [rated, setRated] = useState(0)
  const [showSplit, setShowSplit] = useState(true)
  if (!l) return <Navigate to="/farmer/loads" replace />
  const t = tripById(l.tripId)
  const n = t ? tripLoads(t).length - 1 : 0
  const idx = ORDER.indexOf(l.status)
  const at = (st: string) => t?.history.find((h) => h.status === st)?.at
  const steps = [
    { k: 'searching', t: 'Booked · price locked & paid safely', d: `${inr(l.quoted)} held by Saanjha`, when: l.createdAt },
    { k: 'matched', t: t?.driverName ? `Driver assigned: ${t.driverName}` : 'Finding a driver', d: t?.vehicleNo ? `${t.vehicleNo} · pickup ${dayLabel(l.day).split(' · ')[0].toLowerCase()} 7:30 AM` : 'We offer your trip to nearby drivers', when: at('accepted') },
    { k: 'picked', t: 'Picked up', d: `From ${l.from}`, when: undefined },
    { k: 'in_transit', t: 'On the way', d: `To ${l.to}`, when: at('in_transit') },
    { k: 'delivered', t: 'Delivered & driver paid', d: 'After you share your delivery code', when: at('delivered') },
  ]
  const sim = SIM_DRIVERS.find((d) => d.id === t?.driverId)
  const driverPhone = sim?.phone ?? getState().users.find((u) => u.id === t?.driverId)?.phone
  const unread = t ? messagesFor(t.id).filter((m) => m.fromId !== l.farmerId).length : 0
  function call() {
    startCall({ name: t!.driverName!, sub: `Driver · ${t!.vehicleNo}`, lines: [line('driverAnswers', lang)], lang })
  }
  return (
    <Screen title={`Load #${l.id.slice(2, 6).toUpperCase()}`} back="/farmer/loads">
      <div className="page">
        <div className="between"><StatusPill status={l.status} /><span className="lock"><Lock size={12} strokeWidth={2.6} /> Locked {inr(l.quoted)}</span></div>
        <div className="route">{l.from} <span className="ar">→</span> {l.to}</div>
        <div className="meta"><CropIcon crop={l.crop} /> {l.crop} · {l.kg} kg · {dayLabel(l.day)}{l.byCall ? ' · booked by phone call' : ''}</div>

        {t?.rematchedFrom && l.status !== 'delivered' && (
          <div className="card mt12" style={{ background: '#fff6e2', borderColor: '#f1d9a3' }}>
            <b className="row" style={{ gap: 8 }}><RefreshCw size={18} color="var(--warn)" /> Driver changed, nothing for you to do</b>
            <div className="small mt8">{t.rematchedFrom} cancelled. Saanjha re-matched you to {t.driverName} in seconds, at the same price or less.</div>
          </div>
        )}

        {l.status === 'searching' && (
          <div className="card dark mt12">
            <div className="row"><span className="ico dark"><Search size={22} /></span><div><b>Finding a driver…</b><div className="small muted">Your trip is on offer to tempo owners near {l.from}.</div></div></div>
            {n > 0 && <div className="small mt12"><Handshake size={15} className="i" /> Sharing the tempo with {n} other shipper{n > 1 ? 's' : ''} going to {l.to}.</div>}
            <div className="tiny mt12" style={{ opacity: .7 }}>Demo: log out and log in as a driver to accept it, or turn on “Auto-match drivers” in Profile.</div>
          </div>
        )}

        {t && l.status !== 'cancelled' && <div className="mt12"><RouteMap trip={t} highlight={l.from} only={l} />{n > 0 && <div className="tiny muted mt8 center">Your pickup and the mandi. The tempo also stops for {n} other shipper{n > 1 ? 's' : ''} on the way.</div>}</div>}

        {t?.driverName && !['searching', 'cancelled'].includes(l.status) && (
          <div className="card mt12">
            <div className="row">
              <div className="round sun" style={{ fontWeight: 800, fontFamily: 'var(--head)' }}>{t.driverName.split(' ').map((w) => w[0]).join('')}</div>
              <div className="grow"><b>{t.driverName}</b><div className="small muted">{t.vehicleType} · {t.vehicleNo}{driverPhone ? ` · ${'•••• ' + driverPhone.slice(-4)}` : ''}</div></div>
            </div>
            <div className="btns mt12">
              <button className="btn sm" onClick={call}><Phone size={18} /> Call</button>
              <button className="btn sm light" onClick={() => nav(`/chat/${t.id}`)}><MessageCircle size={18} /> Chat {unread > 0 ? `(${unread})` : ''}</button>
            </div>
          </div>
        )}

        {['matched', 'picked', 'in_transit'].includes(l.status) && (
          <div className="card sun mt12 center">
            <div className="small" style={{ fontWeight: 700 }}>Delivery code · <Loc hi="डिलीवरी कोड" pa="ਡਿਲੀਵਰੀ ਕੋਡ" /></div>
            <div className="big" style={{ fontSize: 44, letterSpacing: 10 }}>{l.deliveryCode}</div>
            <div className="small">Tell this to the driver only when your goods reach {l.to}. That releases your payment.</div>
          </div>
        )}

        <div className="sec">Progress</div>
        <div className="card">
          {l.status === 'cancelled' ? <div><b>Cancelled.</b> {inr(l.quoted)} refunded to your wallet.</div> : (
            <div className="tl">
              {steps.map((st, i) => (
                <div key={st.k} className={'st ' + (i < idx || l.status === 'delivered' ? 'done' : i === idx ? 'now' : '')}>
                  <span className="b">{i < idx || l.status === 'delivered' ? <Check size={14} strokeWidth={3} /> : ''}</span>
                  <div><b>{st.t}</b><div>{st.d}{st.when && (i <= idx) ? ` · ${time(st.when)}` : ''}</div></div>
                </div>
              ))}
            </div>
          )}
        </div>

        {t && (
          <>
            <div className="sec">Your price <button className="link small" onClick={() => setShowSplit(!showSplit)}>{showSplit ? 'Hide' : 'How it was set'}</button></div>
            <div className="card">
              <div className="kv"><span>Vehicle alone would cost</span><s className="muted">{inr(l.soloFare)}</s></div>
              <div className="kv"><span><b>You pay (locked)</b></span><b>{inr(l.quoted)}</b></div>
              {l.soloFare > l.quoted && <div className="save">You save {inr(l.soloFare - l.quoted)} by sharing</div>}
              {showSplit && n > 0 && <div className="mt12"><PriceSplit trip={t} you={l} /></div>}
            </div>
          </>
        )}

        <div className="sec">Payment</div>
        <div className="card">
          <div className="row">
            <span className={'ico ' + (l.payment === 'released' ? 'good' : '')}>{l.payment === 'released' ? <CircleCheckBig size={22} /> : l.payment === 'refunded' ? <Undo2 size={22} /> : l.payment === 'none' ? <Banknote size={22} /> : <ShieldCheck size={22} />}</span>
            <div><b>{l.payment === 'held' ? `${inr(l.quoted)} held safely by Saanjha` : l.payment === 'released' ? `${inr(l.quoted)} paid to ${t?.driverName}` : l.payment === 'refunded' ? `${inr(l.quoted)} refunded to wallet` : 'Pay cash or UPI on delivery'}</b>
              <div className="small muted">{l.payment === 'held' ? 'Released to the driver only after delivery.' : l.payment === 'released' ? 'Released after your delivery code was confirmed.' : ''}</div></div>
          </div>
          <Link to="/wallet" className="link small mt8" style={{ display: 'inline-block' }}>Open wallet</Link>
        </div>

        {l.status === 'delivered' && (
          <div className="card mt12 center">
            <b>How was {t?.driverName}?</b>
            <div className="row mt8" style={{ justifyContent: 'center', gap: 6 }}>
              {[1, 2, 3, 4, 5].map((x) => <button key={x} onClick={() => { setRated(x); toast('Thanks for rating!') }} aria-label={`${x} stars`}><Star size={34} color="var(--sarson)" fill={x <= rated ? 'var(--sarson)' : 'none'} /></button>)}
            </div>
          </div>
        )}

        {['searching', 'matched'].includes(l.status) && <button className="btn danger mt24" onClick={() => setConfirm(true)}>Cancel this load</button>}
      </div>
      <Sheet open={confirm} onClose={() => setConfirm(false)}>
        <h2>Cancel this load?</h2>
        <p className="mt8">You get the full {inr(l.quoted)} back in your wallet, because it hasn't been picked up yet.</p>
        <div className="btns mt16">
          <button className="btn light" onClick={() => setConfirm(false)}>Keep it</button>
          <button className="btn pink" onClick={() => { cancelLoad(l.id); setConfirm(false); toast(`${inr(l.quoted)} refunded`) }}>Yes, cancel</button>
        </div>
      </Sheet>
    </Screen>
  )
}
