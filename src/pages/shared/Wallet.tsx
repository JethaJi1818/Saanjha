import { useState } from 'react'
import { Screen } from '../../components/Shell'
import { TopUpSheet, WithdrawSheet } from '../../components/Money'
import { me, useStore, wallet } from '../../data/store'
import { ago, inr } from '../../lib'
import { Loc } from '../../components/Loc'
import { CirclePlus, Landmark, ShieldCheck, CircleCheckBig, Undo2, Truck } from '../../components/Icons'

export default function Wallet() {
  useStore()
  const u = me()!
  const w = wallet(u.id)
  const [top, setTop] = useState(false)
  const [out, setOut] = useState(false)
  const ic: Record<string, JSX.Element> = { topup: <CirclePlus size={20} />, held: <ShieldCheck size={20} />, released: <CircleCheckBig size={20} />, refund: <Undo2 size={20} />, earning: <Truck size={20} />, withdraw: <Landmark size={20} /> }
  return (
    <Screen title="Wallet" back>
      <div className="page">
        <div className="herocard">
          <p className="hc-k">Available balance · <Loc hi="बैलेंस" pa="ਬਕਾਇਆ" /></p>
          <div className="big" style={{ fontSize: 44, color: 'var(--sarson)' }}>{inr(w.balance)}</div>
          {u.role === 'farmer' && <div className="small row" style={{ gap: 6, color: '#cfe0d5' }}><ShieldCheck size={15} /> {inr(w.held)} held safely for your loads</div>}
          <div className="btns mt16">
            {u.role === 'farmer' ? <button className="btn sun" onClick={() => setTop(true)}><CirclePlus size={20} /> Add money</button> : <button className="btn sun" onClick={() => setOut(true)}><Landmark size={20} /> Withdraw</button>}
            {u.role === 'farmer' ? <button className="btn hc-ghost" onClick={() => setOut(true)}>Withdraw</button> : <button className="btn hc-ghost" onClick={() => setTop(true)}>Add money</button>}
          </div>
          <div className="hc-band" />
        </div>
        <div className="card mt12">
          <b className="row" style={{ gap: 8 }}><ShieldCheck size={18} color="var(--leaf)" /> How payment security works</b>
          <div className="tl mt8">
            <div className="st done"><span className="b">1</span><div><b>Farmer pays at booking</b><div>Price is locked; money goes into Saanjha, not to anyone yet.</div></div></div>
            <div className="st done"><span className="b">2</span><div><b>Saanjha holds it</b><div>If the trip is cancelled before pickup, it comes straight back.</div></div></div>
            <div className="st done"><span className="b">3</span><div><b>Released on delivery</b><div>Driver enters the farmer's delivery code → money lands in the driver's wallet → withdraw to UPI.</div></div></div>
          </div>
        </div>
        <div className="sec">Transactions</div>
        {w.txns.length === 0 && <div className="empty">No transactions yet.</div>}
        {w.txns.map((t) => (
          <div key={t.id} className="li"><span className="ic">{ic[t.kind]}</span><span className="grow small">{t.note}<div className="tiny muted">{ago(t.at)}</div></span>
            {t.amount !== 0 && <span className={'amt ' + (t.amount > 0 ? 'plus' : 'minus')}>{t.amount > 0 ? '+' : '−'}{inr(Math.abs(t.amount))}</span>}</div>
        ))}
      </div>
      <TopUpSheet open={top} onClose={() => setTop(false)} />
      {out && <WithdrawSheet open={out} onClose={() => setOut(false)} />}
    </Screen>
  )
}
