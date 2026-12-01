import { Link, useNavigate } from 'react-router-dom'
import { Loc } from '../../components/Loc'
import { Screen, MicIcon } from '../../components/Shell'
import { StatusPill } from '../../components/Bits'
import { me, tripById, tripLoads, useStore, wallet } from '../../data/store'
import { CircleCheckBig, CircleHelp, CropIcon, Handshake, Headphones, Info, Lock, Package, Pencil, TriangleAlert, Truck, Wallet, Wheat, PartyPopper } from '../../components/Icons'
import { dayLabel, inr, ago } from '../../lib'
import { openSaathi, startCall } from '../../ui'
import { useLang } from '../../i18n'
import { line } from '../../voice/lines'

export default function FarmerHome() {
  const s = useStore()
  const nav = useNavigate()
  const u = me()!
  const mine = s.loads.filter((l) => l.farmerId === u.id).sort((a, b) => b.createdAt - a.createdAt)
  const active = mine.filter((l) => !['delivered', 'cancelled'].includes(l.status))
  const saved = mine.filter((l) => l.status === 'delivered').reduce((a, l) => a + Math.max(0, l.soloFare - l.quoted), 0)
  const alert = s.notices.find((n) => n.userId === u.id && n.tone === 'warn' && !n.read)
  const w = wallet(u.id)
  const lang = useLang()
  return (
    <Screen>
      <div className="page" style={{ paddingBottom: 0 }}>
        <div className="herocard">
          <p className="hc-k">{u.village} · Farmer</p>
          <h1>Sat Sri Akal, {u.name.split(' ')[0]}</h1>
          <p className="hc-sub">{active.length ? `${active.length} load${active.length > 1 ? 's' : ''} on the move` : 'Ready when your harvest is'}</p>
          <div className="hc-stats">
            <div><b>{active.length}</b><span>Active loads</span></div>
            <div><b>{inr(saved)}</b><span>Saved by sharing</span></div>
            <div><b>{inr(w.balance)}</b><span>Wallet</span></div>
          </div>
          <div className="hc-band" />
        </div>
      </div>
      <div className="page lift">
        <button className="miccta" onClick={openSaathi}>
          <span className="m"><MicIcon size={32} color="#f2b705" /></span>
          <span><b className="hi"><Loc hi="बोलकर लोड भेजें" pa="ਬੋਲ ਕੇ ਲੋਡ ਭੇਜੋ" /></b><b style={{ fontSize: 17, marginTop: 2 }}>Speak to send a load</b><span className="hi"><Loc hi="“4 क्विंटल गेहूं, खेड़ी से खन्ना, कल”" pa="“4 ਕੁਇੰਟਲ ਕਣਕ, ਖੇੜੀ ਤੋਂ ਖੰਨਾ, ਕੱਲ੍ਹ”" /></span></span>
        </button>
        <button className="btn ghost mt12" onClick={() => nav('/farmer/post')}><Pencil size={18} /> Or fill a simple form <span className="hi small"><Loc hi="फ़ॉर्म भरें" pa="ਫ਼ਾਰਮ ਭਰੋ" /></span></button>

        {alert && (
          <Link to={alert.link ?? '/notices'} className="card mt16" style={{ display: 'block', background: '#fff6e2', borderColor: '#f1d9a3' }}>
            <b className="row" style={{ gap: 8 }}><TriangleAlert size={18} color="var(--warn)" /> Update on your load</b><div className="small mt8">{alert.text}</div>
          </Link>
        )}

        <div className="sec">On the move <Link to="/farmer/loads">All loads →</Link></div>
        {active.length === 0 && (
          <div className="card empty"><div className="e"><Wheat size={26} /></div><b>No loads right now</b><div className="small mt8">Tap the yellow button and just say what you want to send.</div></div>
        )}
        {active.map((l) => {
          const t = tripById(l.tripId)
          const n = t ? tripLoads(t).length - 1 : 0
          return (
            <Link key={l.id} to={`/farmer/load/${l.id}`} className={'card tap st-' + l.status}>
              <div className="between"><StatusPill status={l.status} /><span className="lock"><Lock size={12} strokeWidth={2.6} /> {inr(l.quoted)}</span></div>
              <div className="route">{l.from} <span className="ar">→</span> {l.to}</div>
              <div className="meta"><CropIcon crop={l.crop} /> {l.crop} · {l.kg} kg · {dayLabel(l.day)}</div>
              {n > 0 && <div className="meta mt8"><Handshake size={15} className="i" /> Sharing with {n} neighbour{n > 1 ? 's' : ''} · saving {inr(l.soloFare - l.quoted)}</div>}
              {t?.driverName && <div className="meta mt8"><Truck size={15} className="i" /> {t.driverName} · {t.vehicleNo}</div>}
            </Link>
          )
        })}

        <div className="sec">Quick actions</div>
        <div className="tiles">
          <Link to="/farmer/loads" className="tile t-green"><span className="ic"><Package size={22} /></span><b>My loads</b><span>Track and see history</span></Link>
          <Link to="/wallet" className="tile t-sun"><span className="ic"><Wallet size={22} /></span><b>{inr(w.balance)}</b><span>Wallet · {inr(w.held)} held safely</span></Link>
          <button className="tile t-pink" onClick={() => startCall({ name: 'Saanjha Helpline', sub: 'Support · Hindi / Punjabi', lines: [line('helpline', lang)], lang })}><span className="ic"><Headphones size={22} /></span><b>Talk to a person</b><span>Free helpline call</span></button>
          <Link to="/help" className="tile t-blue"><span className="ic"><CircleHelp size={22} /></span><b>How it works</b><span>Prices, safety, payments</span></Link>
        </div>

        {saved > 0 && <div className="card sun mt16"><b className="row" style={{ gap: 8 }}><PartyPopper size={20} /> You've saved {inr(saved)} by sharing tempos</b></div>}
        <div className="sec">Recent</div>
        {s.notices.filter((n) => n.userId === u.id).slice(0, 3).map((n) => (
          <Link key={n.id} to={n.link ?? '/notices'} className="li"><span className={'ic ' + (n.tone ?? 'info')}>{n.tone === 'good' ? <CircleCheckBig size={20} /> : n.tone === 'warn' ? <TriangleAlert size={20} /> : <Info size={20} />}</span><span className="grow small">{n.text}<div className="tiny muted mt8">{ago(n.at)}</div></span></Link>
        ))}
      </div>
    </Screen>
  )
}
