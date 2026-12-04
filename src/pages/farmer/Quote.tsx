import { useEffect, useMemo, useState } from 'react'
import { Loc } from '../../components/Loc'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Screen } from '../../components/Shell'
import { TopUpSheet } from '../../components/Money'
import { CROPS, km } from '../../data/geo'
import { CropIcon, Lock, ShieldCheck, Wallet, Info } from '../../components/Icons'
import { quotes } from '../../data/pricing'
import { me, postLoad, useStore, waitingLoads, wallet } from '../../data/store'
import { dayLabel, inr } from '../../lib'
import { toast } from '../../ui'
import type { Draft } from './PostLoad'
import { clearDraft, draftComplete, setDraft, useDraft } from '../../voice/draft'

export default function Quote() {
  useStore()
  const loc = useLocation()
  const nav = useNavigate()
  const draft = useDraft()
  const fromDraft = draftComplete(draft) ? { crop: draft.crop!, kg: draft.kg!, from: draft.from!, to: draft.to! } : undefined
  const d = (loc.state as Draft | undefined) ?? fromDraft
  const same = !!d && !!fromDraft && d.crop === fromDraft.crop && d.kg === fromDraft.kg && d.from === fromDraft.from && d.to === fromDraft.to
  const perishable = !!CROPS.find((c) => c.id === d?.crop)?.perishable
  const qs = useMemo(() => (same && draft.options ? draft.options : d ? quotes({ ...d, perishable }, waitingLoads()) : []), [d?.crop, d?.kg, d?.from, d?.to, same && draft.options])
  const best = qs.find((q) => q.key === 'share1') ?? qs.filter((q) => q.share).sort((a, b) => a.price - b.price)[0]
  const [sel, setSelS] = useState((same && draft.picked) || best?.key || 'alone')
  const setSel = (k: string) => { setSelS(k); if (d) setDraft({ ...d, options: qs, picked: k }) }
  useEffect(() => { if (same && draft.by === 'voice' && draft.picked) setSelS(draft.picked) }, [draft.v])
  // keep Saathi in the picture when the farmer arrives here by hand
  useEffect(() => { if (d && !same) setDraft({ ...d, options: qs }) }, [d?.crop, d?.kg, d?.from, d?.to])
  const [top, setTop] = useState(false)
  const [err, setErr] = useState('')
  if (!d) return <Navigate to="/farmer/post" replace />
  const q = qs.find((x) => x.key === sel) ?? qs[0]
  const w = wallet(me()!.id)
  const short = Math.max(0, q.price - w.balance)
  function book() {
    try {
      const l = postLoad({ ...d!, day: q.day, share: q.share, price: q.price })
      clearDraft()
      toast('Booked. Price locked.')
      nav(`/farmer/load/${l.id}`, { replace: true })
    } catch (e: any) { setErr(e.message) }
  }
  return (
    <Screen title="Your price" back>
      <div className="page">
        <div className="card">
          <div className="meta"><CropIcon crop={d.crop} /> {d.crop} · {d.kg} kg</div>
          <div className="route">{d.from} <span className="ar">→</span> {d.to}</div>
          <div className="meta">{km(d.from, d.to)} km</div>
        </div>
        <div className="sec">Wait longer, pay less <span className="hi" style={{ textTransform: 'none', letterSpacing: 0 }}><Loc hi="जितना इंतज़ार, उतना सस्ता" pa="ਜਿੰਨੀ ਉਡੀਕ, ਓਨਾ ਸਸਤਾ" /></span></div>
        <div className="stack">
          {qs.map((x) => (
            <button key={x.key} className={'quote' + (sel === x.key ? ' sel' : '')} onClick={() => setSel(x.key)}>
              {x.key === best?.key && <span className="best">BEST DEAL</span>}
              <span className="radio" />
              <span className="grow">
                <b>{x.label}</b> <span className="hi small muted"><Loc hi={x.hi} pa={x.pa} /></span>
                <div className="small muted">{x.share ? `With ${x.neighbours} neighbour${x.neighbours > 1 ? 's' : ''} · ${dayLabel(x.day)}` : `Whole vehicle for you · ${dayLabel(0)}`}</div>
                <div className="fillbar"><div style={{ width: Math.round(x.fill * 100) + '%' }} /></div>
                <div className="tiny muted">Vehicle {Math.round(x.fill * 100)}% full</div>
              </span>
              <span className="center"><span className="price">{inr(x.price)}</span>{x.share && <div className="tiny" style={{ color: 'var(--ok)', fontWeight: 800 }}>save {inr(qs[0].price - x.price)}</div>}</span>
            </button>
          ))}
        </div>
        {qs.length === 1 && <div className="hint mt12">No neighbours are sending to {d.to} in the next few days. Try another mandi or go alone.</div>}
        {perishable && <div className="hint mt12"><Info size={15} className="i" /> {d.crop} can spoil, so we only show options up to tomorrow.</div>}

        <div className="card mt16">
          <div className="kv"><span className="row" style={{ gap: 8 }}><Lock size={16} /> Guaranteed price</span><b>{inr(q.price)}</b></div>
          <div className="small muted">Locked now. It can only go down, never up, even if the driver changes.</div>
          <div className="kv mt8"><span className="row" style={{ gap: 8 }}><ShieldCheck size={16} /> Payment security</span><b>Held by Saanjha</b></div>
          <div className="small muted">Your money is paid to the driver only after you share your delivery code.</div>
          <div className="kv mt8"><span className="row" style={{ gap: 8 }}><Wallet size={16} /> Wallet balance</span><b>{inr(w.balance)}</b></div>
        </div>
        {err && <div className="err mt12">{err}</div>}
        {short > 0 ? (
          <button className="btn sun mt16" onClick={() => setTop(true)}>Add {inr(short)} to wallet first</button>
        ) : (
          <button className="btn mt16" onClick={book}>Lock price & pay {inr(q.price)} <span className="hi small"><Loc hi="बुक करें" pa="ਬੁੱਕ ਕਰੋ" /></span></button>
        )}
      </div>
      <TopUpSheet open={top} onClose={() => setTop(false)} suggest={Math.ceil(short / 100) * 100} />
    </Screen>
  )
}
