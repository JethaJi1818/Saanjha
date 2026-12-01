import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Screen, Sheet } from '../../components/Shell'
import { logout, me, resetDemo, setSetting, updateMe, useStore } from '../../data/store'
import { VILLAGES } from '../../data/geo'
import type { VehicleType } from '../../data/types'
import { toast } from '../../ui'
import { LangSwitch } from '../../components/LangSwitch'
import { ThemeSwitch } from '../../components/ThemeToggle'
import { Bell, ChevronRight, CircleHelp, LogOut, Pencil, RotateCcw, Wallet } from '../../components/Icons'

export default function Profile() {
  const s = useStore()
  const nav = useNavigate()
  const u = me()!
  const [edit, setEdit] = useState(false)
  const [name, setName] = useState(u.name)
  const [village, setVillage] = useState(u.village)
  const [vtype, setVtype] = useState<VehicleType>(u.vehicle?.type ?? 'Tata Ace')
  const [vno, setVno] = useState(u.vehicle?.number ?? '')
  const [upi, setUpi] = useState(u.upi ?? '')
  const [reset, setReset] = useState(false)
  function save() {
    updateMe({ name: name.trim() || u.name, village, upi: upi || undefined, ...(u.role === 'driver' ? { vehicle: { type: vtype, number: vno.toUpperCase() } } : {}) })
    setEdit(false); toast('Saved')
  }
  return (
    <Screen title="Profile" back>
      <div className="page">
        <div className="card row">
          <div className="round sun" style={{ width: 64, height: 64, fontFamily: 'var(--head)', fontWeight: 800, fontSize: 24 }}>{u.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</div>
          <div className="grow"><h2>{u.name}</h2><div className="small muted">{u.role === 'farmer' ? 'Farmer' : 'Driver'} · {u.village} · +91 {u.phone.slice(0, 5)} {u.phone.slice(5)}</div>
            {u.vehicle && <div className="small muted">{u.vehicle.type} · {u.vehicle.number}</div>}</div>
        </div>
        <button className="btn light mt12" onClick={() => setEdit(true)}><Pencil size={18} /> Edit details</button>

        <div className="sec">Language · ਭਾਸ਼ਾ · भाषा</div>
        <LangSwitch />
        <p className="tiny muted mt8">Changes Saathi's voice and the helper text shown beside English.</p>

        <div className="sec">Appearance</div>
        <ThemeSwitch />
        <p className="tiny muted mt8">Dark mode is easier on the eyes at night and saves battery on most phones.</p>

        <div className="sec">Help</div>
        <Link to="/help" className="li"><span className="ic"><CircleHelp size={20} /></span><span className="grow"><b>Help & how it works</b></span><ChevronRight size={20} className="muted" /></Link>
        <Link to="/notices" className="li"><span className="ic"><Bell size={20} /></span><span className="grow"><b>Notifications</b></span><ChevronRight size={20} className="muted" /></Link>
        <Link to="/wallet" className="li"><span className="ic"><Wallet size={20} /></span><span className="grow"><b>Wallet & payments</b></span><ChevronRight size={20} className="muted" /></Link>

        <div className="sec">Demo controls</div>
        <button className="toggle" onClick={() => { setSetting('autoMatch', !s.settings.autoMatch); toast(!s.settings.autoMatch ? 'Auto-match on: drivers accept new loads after ~12 s' : 'Auto-match off') }}>
          <span className="grow"><b>Auto-match drivers</b><div className="small muted">A simulated driver accepts your new loads after ~12 seconds and completes the trip, so you can see tracking and payment on one phone.</div></span>
          <span className={'sw' + (s.settings.autoMatch ? ' on' : '')} />
        </button>
        <button className="btn light mt12" onClick={() => setReset(true)}><RotateCcw size={18} /> Reset demo data</button>
        <button className="btn mt12" onClick={() => { logout(); nav('/login') }}><LogOut size={18} /> Log out / switch role</button>
        <p className="tiny muted center mt16">Saanjha prototype · data is stored on this device only</p>
      </div>
      <Sheet open={edit} onClose={() => setEdit(false)}>
        <h2>Edit details</h2>
        <div className="label">Name</div><input className="input" value={name} onChange={(e) => setName(e.target.value)} />
        <div className="label">Village</div><select className="select" value={village} onChange={(e) => setVillage(e.target.value)}>{VILLAGES.map((v) => <option key={v}>{v}</option>)}</select>
        {u.role === 'driver' && (<>
          <div className="label">Vehicle</div><select className="select" value={vtype} onChange={(e) => setVtype(e.target.value as VehicleType)}><option>Tata Ace</option><option>Mahindra Pickup</option><option>Tractor trolley</option></select>
          <div className="label">Vehicle number</div><input className="input" value={vno} onChange={(e) => setVno(e.target.value)} />
        </>)}
        <div className="label">UPI ID</div><input className="input" value={upi} onChange={(e) => setUpi(e.target.value.trim())} placeholder="name@upi" />
        <button className="btn mt16" onClick={save}>Save</button>
      </Sheet>
      <Sheet open={reset} onClose={() => setReset(false)}>
        <h2>Reset all demo data?</h2>
        <p className="mt8">Loads, trips, wallets and messages go back to the starting sample data on this device.</p>
        <div className="btns mt16"><button className="btn light" onClick={() => setReset(false)}>Keep</button><button className="btn pink" onClick={() => { resetDemo(); setReset(false); toast('Demo data reset') }}>Reset</button></div>
      </Sheet>
    </Screen>
  )
}
