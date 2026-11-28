import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Screen, MicIcon } from '../../components/Shell'
import { CROPS, MANDIS, VILLAGES, HINDI } from '../../data/geo'
import { me } from '../../data/store'
import { openSaathi } from '../../ui'
import { CropIcon, Store } from '../../components/Icons'

export interface Draft { crop: string; kg: number; from: string; to: string }

export default function PostLoad() {
  const nav = useNavigate()
  const u = me()!
  const [crop, setCrop] = useState('Wheat')
  const [unit, setUnit] = useState<'q' | 'kg'>('q')
  const [qty, setQty] = useState(4)
  const [from, setFrom] = useState(u.village === 'Samrala' ? 'Kheri' : u.village)
  const [to, setTo] = useState('Khanna Mandi')
  const kg = Math.round(unit === 'q' ? qty * 100 : qty)
  const err = kg < 20 ? 'Minimum 20 kg' : kg > 3500 ? 'Maximum 3,500 kg (35 quintals) per load. Split bigger loads.' : ''
  const step = unit === 'q' ? 1 : 50
  return (
    <Screen title="Send a load" back="/farmer">
      <div className="page">
        <button className="card row" style={{ width: '100%', textAlign: 'left', background: '#fff6e2', borderColor: '#f1d9a3' }} onClick={openSaathi}>
          <span className="round sun"><MicIcon size={24} color="#1a1612" /></span>
          <span className="grow"><b className="hi">फ़ॉर्म मुश्किल लग रहा है?</b><div className="small">Just speak. Saathi fills it for you.</div></span>
        </button>

        <div className="label">What are you sending? <span className="hi">क्या भेजना है?</span></div>
        <div className="chips">
          {CROPS.map((c) => (
            <button key={c.id} className={'chip' + (crop === c.id ? ' sel' : '')} onClick={() => setCrop(c.id)}><span className="e"><CropIcon crop={c.id} size={20} /></span>{c.id} <span className="hi small">{c.hi}</span></button>
          ))}
        </div>

        <div className="label">How much? <span className="hi">कितना?</span></div>
        <div className="seg" style={{ marginBottom: 8 }}>
          <button className={unit === 'q' ? 'on' : ''} onClick={() => { if (unit !== 'q') { setUnit('q'); setQty(Math.max(1, Math.round(qty / 100))) } }}>Quintal <span className="hi">क्विंटल</span></button>
          <button className={unit === 'kg' ? 'on' : ''} onClick={() => { if (unit !== 'kg') { setUnit('kg'); setQty(qty * 100) } }}>Kilo <span className="hi">किलो</span></button>
        </div>
        <div className="stepper">
          <button onClick={() => setQty(Math.max(unit === 'q' ? 1 : 20, qty - step))} aria-label="Less">−</button>
          <input className="input" inputMode="decimal" value={qty} onChange={(e) => setQty(Number(e.target.value.replace(/[^\d.]/g, '')) || 0)} />
          <button onClick={() => setQty(qty + step)} aria-label="More">+</button>
        </div>
        <div className="small muted mt8 center">= {kg.toLocaleString('en-IN')} kg</div>

        <div className="label">Pick up from <span className="hi">कहाँ से</span></div>
        <select className="select" value={from} onChange={(e) => setFrom(e.target.value)}>
          {VILLAGES.map((v) => <option key={v} value={v}>{v} · {HINDI[v]}</option>)}
        </select>
        <div className="label">Deliver to <span className="hi">कहाँ तक</span></div>
        <div className="chips">
          {MANDIS.map((m) => <button key={m} className={'chip' + (to === m ? ' sel' : '')} onClick={() => setTo(m)}><Store size={18} /> {m.replace(' Mandi', '')}</button>)}
        </div>
        {err && <div className="err mt12">{err}</div>}
        <button className="btn mt24" disabled={!!err} onClick={() => nav('/farmer/quote', { state: { crop, kg, from, to } satisfies Draft })}>See prices <span className="hi">भाड़ा देखें</span> →</button>
      </div>
    </Screen>
  )
}
