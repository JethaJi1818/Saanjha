import { useState } from 'react'
import { Loc } from '../components/Loc'
import { Link, useNavigate } from 'react-router-dom'
import { createUser, findUser, login } from '../data/store'
import { VILLAGES } from '../data/geo'
import type { Role, VehicleType } from '../data/types'
import { Mark } from '../components/Shell'
import { LangSwitch } from '../components/LangSwitch'
import { ChevronRight, MessageSquareText, Smartphone, Sprout, Truck, LayoutDashboard } from '../components/Icons'
import { ChevronLeft } from 'lucide-react'
import { ThemeToggle } from '../components/ThemeToggle'

export default function Login() {
  const nav = useNavigate()
  const [step, setStep] = useState<'role' | 'phone' | 'otp' | 'details'>('role')
  const [role, setRole] = useState<Role>('farmer')
  const [phone, setPhone] = useState('')
  const [otp, setOtp] = useState('')
  const [sent, setSent] = useState('')
  const [name, setName] = useState('')
  const [village, setVillage] = useState('Kheri')
  const [vtype, setVtype] = useState<VehicleType>('Tata Ace')
  const [vno, setVno] = useState('')
  const [err, setErr] = useState('')

  const digits = phone.replace(/\D/g, '')
  function sendOtp() {
    if (digits.length !== 10) return setErr('Enter a 10-digit mobile number')
    setErr(''); setSent(String(1000 + Math.floor(Math.random() * 9000))); setOtp(''); setStep('otp')
  }
  function verify() {
    if (otp !== sent) return setErr('Wrong code. Check the SMS and try again.')
    setErr('')
    const u = findUser(digits, role)
    if (u) { login(u.id); nav('/') } else setStep('details')
  }
  function create() {
    if (name.trim().length < 2) return setErr('Please enter your name')
    if (role === 'driver' && vno.trim().length < 4) return setErr('Enter your vehicle number')
    const u = createUser({ role, name: name.trim(), phone: digits, village, vehicle: role === 'driver' ? { type: vtype, number: vno.trim().toUpperCase() } : undefined })
    login(u.id); nav('/')
  }
  function demo(id: string) { login(id); nav('/') }

  return (
    <div className="app nonav">
      <div className="login">
        <div className="loginhead">
          <ThemeToggle />
          <div className="row" style={{ gap: 10 }}><Mark size={34} /><span className="tiny" style={{ letterSpacing: 2, textTransform: 'uppercase', fontWeight: 700, color: '#cfe0d5' }}>Shared rural freight</span></div>
          <div className="logo mt24">saanjha</div>
          <div className="tag">When neighbours share a tempo, everyone pays less.</div>
          <div className="hc-band" />
        </div>

        {step === 'role' && (
          <div className="stack mt24">
            <LangSwitch />
            <div className="label">Who are you? <span className="hi"><Loc hi="आप कौन हैं?" pa="ਤੁਸੀਂ ਕੌਣ ਹੋ?" /></span></div>
            <button className={'rolecard' + (role === 'farmer' ? ' sel' : '')} onClick={() => { setRole('farmer'); setStep('phone') }}>
              <span className="e"><Sprout size={30} /></span><span className="grow"><b>Farmer / Shipper</b><span className="hi muted"><Loc hi="किसान · माल भेजना है" pa="ਕਿਸਾਨ · ਮਾਲ ਭੇਜਣਾ ਹੈ" /></span></span><ChevronRight size={22} className="muted" />
            </button>
            <button className={'rolecard' + (role === 'driver' ? ' sel' : '')} onClick={() => { setRole('driver'); setStep('phone') }}>
              <span className="e"><Truck size={30} /></span><span className="grow"><b>Driver / Owner</b><span className="hi muted"><Loc hi="ड्राइवर · गाड़ी है" pa="ਡਰਾਈਵਰ · ਗੱਡੀ ਹੈ" /></span></span><ChevronRight size={22} className="muted" />
            </button>
            <Link to="/admin" className="rolecard hqcard">
              <span className="e"><LayoutDashboard size={30} /></span><span className="grow"><b>Saanjha HQ</b><span className="muted">Team dashboard, opens on a laptop</span></span><ChevronRight size={22} className="muted" />
            </Link>
            <div className="label mt16">Quick demo <span className="hi"><Loc hi="डेमो" pa="ਡੈਮੋ" /></span></div>
            <div className="btns">
              <button className="btn ghost sm demo" onClick={() => demo('u-gurpreet')}>Gurpreet Singh<small>Farmer · Kheri</small></button>
              <button className="btn ghost sm demo" onClick={() => demo('u-balwinder')}>Balwinder Singh<small>Driver · Samrala</small></button>
            </div>
            <Link to="/call-demo" className="card mt8">
              <b className="row" style={{ gap: 8 }}><Smartphone size={18} /> No smartphone?</b>
              <div className="small muted" style={{ marginTop: 4 }}>See how small farmers and older drivers use Saanjha with a normal phone call →</div>
            </Link>
          </div>
        )}

        {step === 'phone' && (
          <div className="mt24">
            <button className="back" onClick={() => setStep('role')}><ChevronLeft size={24} />{role === 'farmer' ? 'Farmer' : 'Driver'}</button>
            <div className="label">Mobile number <span className="hi"><Loc hi="मोबाइल नंबर" pa="ਮੋਬਾਈਲ ਨੰਬਰ" /></span></div>
            <div className="row"><span className="big" style={{ fontSize: 22 }}>+91</span><input className="input" inputMode="numeric" autoFocus value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98140 00001" maxLength={12} /></div>
            {err && <div className="err mt12">{err}</div>}
            <button className="btn mt16" onClick={sendOtp}>Send code <span className="hi"><Loc hi="कोड भेजें" pa="ਕੋਡ ਭੇਜੋ" /></span></button>
            <p className="small muted mt12">Demo numbers: Gurpreet 9814000001 (farmer), Balwinder 9815000002 (driver). A new number creates a new account.</p>
          </div>
        )}

        {step === 'otp' && (
          <div className="mt24">
            <div className="card" style={{ color: 'var(--ink)' }}><MessageSquareText size={16} className="i" /> <b>SMS (demo):</b> Your Saanjha code is <b style={{ fontSize: 20, letterSpacing: 3 }}>{sent}</b></div>
            <div className="label">Enter the 4-digit code <span className="hi"><Loc hi="कोड डालें" pa="ਕੋਡ ਭਰੋ" /></span></div>
            <input className="input" inputMode="numeric" autoFocus maxLength={4} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} style={{ letterSpacing: 12, fontSize: 28, textAlign: 'center' }} />
            {err && <div className="err mt12">{err}</div>}
            <button className="btn mt16" onClick={verify}>Verify <span className="hi"><Loc hi="आगे" pa="ਅੱਗੇ" /></span></button>
            <button className="btn ghost mt8" onClick={() => setStep('phone')}>Change number</button>
          </div>
        )}

        {step === 'details' && (
          <div className="mt16">
            <div className="label">Your name <span className="hi"><Loc hi="आपका नाम" pa="ਤੁਹਾਡਾ ਨਾਂ" /></span></div>
            <input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Harpal Singh" />
            <div className="label">Your village <span className="hi"><Loc hi="आपका गाँव" pa="ਤੁਹਾਡਾ ਪਿੰਡ" /></span></div>
            <select className="select" value={village} onChange={(e) => setVillage(e.target.value)}>{VILLAGES.map((v) => <option key={v}>{v}</option>)}</select>
            {role === 'driver' && (<>
              <div className="label">Vehicle <span className="hi"><Loc hi="गाड़ी" pa="ਗੱਡੀ" /></span></div>
              <select className="select" value={vtype} onChange={(e) => setVtype(e.target.value as VehicleType)}>
                <option>Tata Ace</option><option>Mahindra Pickup</option><option>Tractor trolley</option>
              </select>
              <div className="label">Vehicle number <span className="hi"><Loc hi="गाड़ी नंबर" pa="ਗੱਡੀ ਨੰਬਰ" /></span></div>
              <input className="input" value={vno} onChange={(e) => setVno(e.target.value)} placeholder="PB-10-AB-1234" />
            </>)}
            {err && <div className="err mt12">{err}</div>}
            <button className="btn mt16" onClick={create}>Start <span className="hi"><Loc hi="शुरू करें" pa="ਸ਼ੁਰੂ ਕਰੋ" /></span></button>
          </div>
        )}
        <div style={{ flex: 1 }} />
      </div>
      <div className="phulband" />
    </div>
  )
}
