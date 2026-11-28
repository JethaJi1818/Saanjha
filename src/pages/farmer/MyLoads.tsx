import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Screen } from '../../components/Shell'
import { StatusPill } from '../../components/Bits'
import { me, useStore } from '../../data/store'
import { CropIcon, Package } from '../../components/Icons'
import { dayLabel, inr } from '../../lib'

export default function MyLoads() {
  const s = useStore()
  const u = me()!
  const [tab, setTab] = useState<'active' | 'past'>('active')
  const mine = s.loads.filter((l) => l.farmerId === u.id).sort((a, b) => b.createdAt - a.createdAt)
  const list = mine.filter((l) => (tab === 'active' ? !['delivered', 'cancelled'].includes(l.status) : ['delivered', 'cancelled'].includes(l.status)))
  return (
    <Screen title="My loads" back="/farmer">
      <div className="page">
        <div className="seg"><button className={tab === 'active' ? 'on' : ''} onClick={() => setTab('active')}>Active</button><button className={tab === 'past' ? 'on' : ''} onClick={() => setTab('past')}>Past</button></div>
        <div className="mt16">
          {list.length === 0 && <div className="empty"><div className="e"><Package size={26} /></div>{tab === 'active' ? 'No active loads.' : 'Nothing here yet.'}<div className="mt12"><Link to="/farmer/post" className="link">Send a load</Link></div></div>}
          {list.map((l) => (
            <Link key={l.id} to={`/farmer/load/${l.id}`} className="card tap">
              <div className="between"><StatusPill status={l.status} /><b>{inr(l.quoted)}</b></div>
              <div className="route">{l.from} <span className="ar">→</span> {l.to}</div>
              <div className="meta"><CropIcon crop={l.crop} /> {l.crop} · {l.kg} kg · {dayLabel(l.day)}{l.share ? ' · shared' : ''}</div>
              {l.status === 'delivered' && l.soloFare > l.quoted && <div className="meta mt8" style={{ color: 'var(--ok)', fontWeight: 700 }}>Saved {inr(l.soloFare - l.quoted)} by sharing</div>}
            </Link>
          ))}
        </div>
      </div>
    </Screen>
  )
}
