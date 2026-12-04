import { useEffect, useState } from 'react'
import { Loc } from '../../components/Loc'
import { useNavigate } from 'react-router-dom'
import { Screen, MicIcon } from '../../components/Shell'
import { CROPS, MANDIS, VILLAGES, VEGETABLES, cropOf, isVeg, placeLocal } from '../../data/geo'
import { useLang } from '../../i18n'
import { me } from '../../data/store'
import { openSaathi } from '../../ui'
import { getDraft, setDraft, useDraft } from '../../voice/draft'
import { ChevronDown, CropIcon, Store, SaladIcon as Salad } from '../../components/Icons'

export interface Draft { crop: string; kg: number; from: string; to: string }

export default function PostLoad() {
  const nav = useNavigate()
  const u = me()!
  const lang = useLang()
  const d0 = getDraft()
  const [crop, setCropS] = useState(d0.crop ?? 'Wheat')
  const [vegOpen, setVegOpen] = useState(false)
  const local = (c: { hi: string; pa: string }) => (lang === 'pa' ? c.pa : c.hi)
  const TOP = CROPS.filter((c) => c.group !== 'veg')
  const [unit, setUnit] = useState<'q' | 'kg'>(d0.kg && d0.kg % 100 ? 'kg' : 'q')
  const [qty, setQtyS] = useState(d0.kg ? (d0.kg % 100 ? d0.kg : d0.kg / 100) : 4)
  const [from, setFromS] = useState(d0.from ?? (u.village === 'Samrala' ? 'Kheri' : u.village))
  const [to, setToS] = useState(d0.to ?? 'Khanna Mandi')
  const kg = Math.round(unit === 'q' ? qty * 100 : qty)
  // what the farmer taps reaches Saathi; what Saathi hears shows up here
  const setCrop = (c: string) => { setCropS(c); setDraft({ crop: c }) }
  const setQty = (n: number) => { setQtyS(n); setDraft({ kg: Math.round(unit === 'q' ? n * 100 : n) }) }
  const setFrom = (v: string) => { setFromS(v); setDraft({ from: v }) }
  const setTo = (v: string) => { setToS(v); setDraft({ to: v }) }
  const draft = useDraft()
  useEffect(() => {
    if (draft.by !== 'voice') return
    if (draft.crop) setCropS(draft.crop)
    if (draft.kg) { const q = draft.kg % 100 === 0; setUnit(q ? 'q' : 'kg'); setQtyS(q ? draft.kg / 100 : draft.kg) }
    if (draft.from) setFromS(draft.from)
    if (draft.to) setToS(draft.to)
  }, [draft.v])
  const err = kg < 20 ? 'Minimum 20 kg' : kg > 3500 ? 'Maximum 3,500 kg (35 quintals) per load. Split bigger loads.' : ''
  const step = unit === 'q' ? 1 : 50
  return (
    <Screen title="Send a load" back="/farmer">
      <div className="page">
        <button className="card row suncard" style={{ width: '100%', textAlign: 'left' }} onClick={openSaathi}>
          <span className="round sun"><MicIcon size={24} color="#1a1612" /></span>
          <span className="grow"><b className="hi"><Loc hi="फ़ॉर्म मुश्किल लग रहा है?" pa="ਫ਼ਾਰਮ ਔਖਾ ਲੱਗ ਰਿਹਾ ਹੈ?" /></b><div className="small">Just speak. Saathi fills it for you.</div></span>
        </button>

        <div className="label">What are you sending? <span className="hi"><Loc hi="क्या भेजना है?" pa="ਕੀ ਭੇਜਣਾ ਹੈ?" /></span></div>
        <div className="chips">
          {TOP.slice(0, 3).map((c) => (
            <button key={c.id} className={'chip' + (crop === c.id ? ' sel' : '')} onClick={() => { setCrop(c.id); setVegOpen(false) }}><span className="e"><CropIcon crop={c.id} size={20} /></span>{c.id} <span className="hi small">{local(c)}</span></button>
          ))}
          <button className={'chip' + (isVeg(crop) ? ' sel' : '')} onClick={() => setVegOpen(!vegOpen)} aria-expanded={vegOpen}>
            <span className="e"><Salad size={20} /></span>{isVeg(crop) ? crop : 'Vegetables'} <span className="hi small">{isVeg(crop) ? local(cropOf(crop)!) : lang === 'pa' ? 'ਸਬਜ਼ੀਆਂ' : 'सब्ज़ियाँ'}</span><ChevronDown size={16} style={{ transform: vegOpen ? 'rotate(180deg)' : 'none' }} />
          </button>
          {TOP.slice(3).map((c) => (
            <button key={c.id} className={'chip' + (crop === c.id ? ' sel' : '')} onClick={() => { setCrop(c.id); setVegOpen(false) }}><span className="e"><CropIcon crop={c.id} size={20} /></span>{c.id} <span className="hi small">{local(c)}</span></button>
          ))}
        </div>
        {vegOpen && (
          <div className="veggrid">
            <div className="small muted" style={{ gridColumn: '1 / -1' }}>Choose a vegetable <span className="hi">· {lang === 'pa' ? 'ਸਬਜ਼ੀ ਚੁਣੋ' : 'सब्ज़ी चुनें'}</span></div>
            {[...VEGETABLES, cropOf('Vegetables')!].map((c) => (
              <button key={c.id} className={'veg' + (crop === c.id ? ' sel' : '')} onClick={() => { setCrop(c.id); setVegOpen(false) }}>
                <CropIcon crop={c.id} size={18} /><span><b>{c.id === 'Vegetables' ? 'Mixed' : c.id}</b><span className="hi">{local(c)}</span></span>
              </button>
            ))}
          </div>
        )}

        <div className="label">How much? <span className="hi"><Loc hi="कितना?" pa="ਕਿੰਨਾ?" /></span></div>
        <div className="seg" style={{ marginBottom: 8 }}>
          <button className={unit === 'q' ? 'on' : ''} onClick={() => { if (unit !== 'q') { setUnit('q'); setQtyS(Math.max(1, Math.round(qty / 100))) } }}>Quintal <span className="hi"><Loc hi="क्विंटल" pa="ਕੁਇੰਟਲ" /></span></button>
          <button className={unit === 'kg' ? 'on' : ''} onClick={() => { if (unit !== 'kg') { setUnit('kg'); setQtyS(qty * 100) } }}>Kilo <span className="hi"><Loc hi="किलो" pa="ਕਿੱਲੋ" /></span></button>
        </div>
        <div className="stepper">
          <button onClick={() => setQty(Math.max(unit === 'q' ? 1 : 20, qty - step))} aria-label="Less">−</button>
          <input className="input" inputMode="decimal" value={qty} onChange={(e) => setQty(Number(e.target.value.replace(/[^\d.]/g, '')) || 0)} />
          <button onClick={() => setQty(qty + step)} aria-label="More">+</button>
        </div>
        <div className="small muted mt8 center">= {kg.toLocaleString('en-IN')} kg</div>

        <div className="label">Pick up from <span className="hi"><Loc hi="कहाँ से" pa="ਕਿੱਥੋਂ" /></span></div>
        <select className="select" value={from} onChange={(e) => setFrom(e.target.value)}>
          {VILLAGES.map((v) => <option key={v} value={v}>{v} · {placeLocal(v, lang)}</option>)}
        </select>
        <div className="label">Deliver to <span className="hi"><Loc hi="कहाँ तक" pa="ਕਿੱਥੇ ਤੱਕ" /></span></div>
        <div className="chips">
          {MANDIS.map((m) => <button key={m} className={'chip' + (to === m ? ' sel' : '')} onClick={() => setTo(m)}><Store size={18} /> {m.replace(' Mandi', '')}</button>)}
        </div>
        {err && <div className="err mt12">{err}</div>}
        <button className="btn mt24" disabled={!!err} onClick={() => nav('/farmer/quote', { state: { crop, kg, from, to } satisfies Draft })}>See prices <span className="hi"><Loc hi="भाड़ा देखें" pa="ਭਾੜਾ ਵੇਖੋ" /></span> →</button>
      </div>
    </Screen>
  )
}
