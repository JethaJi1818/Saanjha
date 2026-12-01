import { useState } from 'react'
import { Loc } from './Loc'
import { Sheet } from './Shell'
import { me, topUp, withdraw, wallet, updateMe } from '../data/store'
import { inr } from '../lib'
import { toast } from '../ui'

export function TopUpSheet({ open, onClose, suggest }: { open: boolean; onClose: () => void; suggest?: number }) {
  const [amt, setAmt] = useState(suggest ?? 1000)
  const [app, setApp] = useState('PhonePe')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  function pay() {
    setBusy(true)
    setTimeout(() => { topUp(amt, app); setBusy(false); setDone(true); setTimeout(() => { setDone(false); onClose(); toast(`${inr(amt)} added to your wallet`) }, 900) }, 1300)
  }
  return (
    <Sheet open={open} onClose={onClose}>
      <h2>Add money <span className="hi muted" style={{ fontSize: 16 }}><Loc hi="पैसे जोड़ें" pa="ਪੈਸੇ ਜੋੜੋ" /></span></h2>
      <div className="chips mt12">{[500, 1000, 2000, 5000, ...(suggest && ![500, 1000, 2000, 5000].includes(suggest) ? [suggest] : [])].map((a) => <button key={a} className={'chip' + (amt === a ? ' sel' : '')} onClick={() => setAmt(a)}>{inr(a)}</button>)}</div>
      <div className="label">Or type an amount</div>
      <input className="input" inputMode="numeric" value={amt} onChange={(e) => setAmt(Number(e.target.value.replace(/\D/g, '')) || 0)} />
      <div className="label">Pay with UPI</div>
      <div className="chips">{['PhonePe', 'Google Pay', 'Paytm', 'BHIM'].map((a) => <button key={a} className={'chip' + (app === a ? ' sel' : '')} onClick={() => setApp(a)}>{a}</button>)}</div>
      <p className="tiny muted mt12">Prototype: no real money moves. In the live app this opens your UPI app (Razorpay).</p>
      <button className="btn sun mt16" disabled={busy || amt < 10} onClick={pay}>{done ? 'Added' : busy ? `Waiting for ${app}…` : `Pay ${inr(amt)} with ${app}`}</button>
    </Sheet>
  )
}

export function WithdrawSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const u = me()!
  const w = wallet(u.id)
  const [amt, setAmt] = useState(w.balance)
  const [upi, setUpi] = useState(u.upi ?? '')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  function go() {
    if (!/^[\w.-]+@[\w]+$/.test(upi)) return setErr('Enter a UPI ID like name@upi')
    if (amt <= 0) return setErr('Enter an amount')
    setBusy(true)
    setTimeout(() => {
      try { withdraw(amt, upi); if (u.upi !== upi) updateMe({ upi }); onClose(); toast(`${inr(amt)} sent to ${upi}`) } catch (e: any) { setErr(e.message) }
      setBusy(false)
    }, 1100)
  }
  return (
    <Sheet open={open} onClose={onClose}>
      <h2>Withdraw to UPI <span className="hi muted" style={{ fontSize: 16 }}><Loc hi="पैसे निकालें" pa="ਪੈਸੇ ਕਢਵਾਓ" /></span></h2>
      <p className="small muted mt8">Available: {inr(w.balance)}</p>
      <div className="label">Amount</div>
      <input className="input" inputMode="numeric" value={amt} onChange={(e) => setAmt(Number(e.target.value.replace(/\D/g, '')) || 0)} />
      <div className="chips mt8">{[500, 1000, 2000].map((a) => <button key={a} className="chip" onClick={() => setAmt(Math.min(a, w.balance))}>{inr(a)}</button>)}<button className="chip" onClick={() => setAmt(w.balance)}>All</button></div>
      <div className="label">UPI ID</div>
      <input className="input" value={upi} onChange={(e) => setUpi(e.target.value.trim())} placeholder="name@upi" />
      {err && <div className="err mt12">{err}</div>}
      <p className="tiny muted mt12">Prototype: no real money moves.</p>
      <button className="btn mt16" disabled={busy} onClick={go}>{busy ? 'Sending…' : `Send ${inr(amt)} to bank`}</button>
    </Sheet>
  )
}
