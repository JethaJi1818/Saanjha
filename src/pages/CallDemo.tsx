import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Mark } from '../components/Shell'
import { acceptByCall, offersFor, postLoad, registerByCall, tripKg, tripLoads, useStore, waitingLoads, me, getState } from '../data/store'
import { CROPS, HINDI, VEHICLES } from '../data/geo'
import { quotes, type Quote } from '../data/pricing'
import type { VehicleType } from '../data/types'
import { inr } from '../lib'
import { speak, stopSpeaking } from '../voice/speech'
import { Phone, PhoneOff } from '../components/Icons'
import { ChevronLeft } from 'lucide-react'

type Lang = 'hi' | 'en'
type Step = { say: { hi: string; en: string }; keys: string[]; on: (k: string) => void }

const CROPK = ['Wheat', 'Paddy', 'Potato', 'Vegetables']
const QTY = [200, 400, 600, 1000]
const VILL = ['Kheri', 'Bhagwanpura', 'Rampur', 'Machhiwara']
const MAND = ['Khanna Mandi', 'Samrala Mandi', 'Ludhiana Mandi', 'Jagraon Mandi']
const VEH: VehicleType[] = ['Tata Ace', 'Mahindra Pickup', 'Tractor trolley']
const DVILL = ['Samrala', 'Kheri', 'Doraha', 'Machhiwara']

export default function CallDemo() {
  useStore()
  const [lang, setLang] = useState<Lang>('hi')
  const [live, setLive] = useState(false)
  const [step, setStep] = useState<Step | null>(null)
  const [log, setLog] = useState<string[]>([])
  const data = useRef<any>({})
  const logEl = useRef<HTMLDivElement>(null)
  useEffect(() => () => stopSpeaking(), [])
  useEffect(() => { logEl.current?.scrollTo(0, 1e6) }, [log])

  const T = (hi: string, en: string) => ({ hi, en })
  function go(s: Step | null, extra?: { hi: string; en: string }) {
    const text = (extra ? extra[lang] + ' ' : '') + (s ? s.say[lang] : '')
    if (text.trim()) { setLog((l) => [...l, 'SAATHI: ' + text]); speak(text, lang) }
    setStep(s)
    if (!s) setTimeout(() => setLive(false), 600)
  }
  function press(k: string) {
    if (!live) { if (k === 'call') start(); return }
    if (k === 'end') { stopSpeaking(); setLive(false); setStep(null); setLog((l) => [...l, '— Call ended —']); return }
    if (!step || !step.keys.includes(k)) return
    setLog((l) => [...l, '> You pressed ' + k])
    step.on(k)
  }
  function start() {
    data.current = {}
    setLog(['Calling Saanjha Saathi…'])
    setLive(true)
    go(menu)
  }
  const menu: Step = {
    say: T('सांझा में आपका स्वागत है। किसान हैं और माल भेजना है तो 1 दबाइए। ड्राइवर हैं और गाड़ी है तो 2 दबाइए।', 'Welcome to Saanjha. Farmers sending goods, press 1. Drivers with a vehicle, press 2.'),
    keys: ['1', '2'],
    on: (k) => go(k === '1' ? fCrop : dVeh),
  }
  // ---- farmer by call ----
  const fCrop: Step = { say: T('क्या भेजना है? गेहूं के लिए 1, धान 2, आलू 3, सब्ज़ी 4।', 'What are you sending? Wheat 1, paddy 2, potato 3, vegetables 4.'), keys: ['1', '2', '3', '4'], on: (k) => { data.current.crop = CROPK[+k - 1]; go(fQty) } }
  const fQty: Step = { say: T('कितना? 2 क्विंटल के लिए 1, 4 क्विंटल 2, 6 क्विंटल 3, 10 क्विंटल 4।', 'How much? 2 quintals 1, 4 quintals 2, 6 quintals 3, 10 quintals 4.'), keys: ['1', '2', '3', '4'], on: (k) => { data.current.kg = QTY[+k - 1]; go(fFrom) } }
  const fFrom: Step = { say: T('आपका गाँव? खेड़ी 1, भगवानपुरा 2, रामपुर 3, माछीवाड़ा 4।', 'Your village? Kheri 1, Bhagwanpura 2, Rampur 3, Machhiwara 4.'), keys: ['1', '2', '3', '4'], on: (k) => { data.current.from = VILL[+k - 1]; go(fTo) } }
  const fTo: Step = {
    say: T('कौन सी मंडी? खन्ना 1, समराला 2, लुधियाना 3, जगराओं 4।', 'Which mandi? Khanna 1, Samrala 2, Ludhiana 3, Jagraon 4.'), keys: ['1', '2', '3', '4'],
    on: (k) => {
      const d = data.current
      d.to = MAND[+k - 1]
      const qs = quotes({ kg: d.kg, from: d.from, to: d.to, perishable: !!CROPS.find((c) => c.id === d.crop)?.perishable }, waitingLoads())
      d.alone = qs[0]
      d.shared = qs.find((q) => q.key === 'share1') ?? qs.find((q) => q.share)
      go(fPrice(d.alone, d.shared))
    },
  }
  const fPrice = (alone: Quote, shared?: Quote): Step => ({
    say: shared
      ? T(`अकेले गाड़ी ${inr(alone.price)} की है। पड़ोसियों के साथ शेयर करें तो ${inr(shared.price)}। शेयर के लिए 1, अकेले के लिए 2 दबाइए।`, `A vehicle alone costs ${inr(alone.price)}. Shared with neighbours it's ${inr(shared.price)}. Press 1 to share, 2 to go alone.`)
      : T(`अकेले गाड़ी ${inr(alone.price)} की है। बुक करने के लिए 2 दबाइए।`, `A vehicle alone costs ${inr(alone.price)}. Press 2 to book.`),
    keys: shared ? ['1', '2'] : ['2'],
    on: (k) => { data.current.q = k === '1' ? shared : alone; go(fConfirm()) },
  })
  const fConfirm = (): Step => {
    const d = data.current
    return {
      say: T(`${d.kg} किलो ${CROPS.find((c) => c.id === d.crop)?.hi}, ${HINDI[d.from]} से ${HINDI[d.to]}, भाड़ा ${inr(d.q.price)}, पक्का। बुक करने के लिए 1, रद्द करने के लिए 2।`, `${d.kg} kg ${d.crop.toLowerCase()}, ${d.from} to ${d.to}, fare ${inr(d.q.price)}, locked. Press 1 to book, 2 to cancel.`),
      keys: ['1', '2'],
      on: (k) => {
        if (k === '2') return go(null, T('ठीक है, रद्द कर दिया। धन्यवाद।', 'Okay, cancelled. Thank you.'))
        const l = postLoad({ crop: d.crop, kg: d.kg, from: d.from, to: d.to, day: d.q.day, share: d.q.share, price: d.q.price, byCall: true, farmerId: 'call', farmerName: 'Caller (keypad phone)' })
        go(null, T(`बुक हो गया! ड्राइवर मिलते ही आपको फ़ोन और SMS आएगा। पैसा डिलीवरी पर नकद या UPI से दीजिए। आपका डिलीवरी कोड ${l.deliveryCode.split('').join(' ')} है। धन्यवाद।`, `Booked! You'll get a call and an SMS when a driver accepts. Pay cash or UPI on delivery. Your delivery code is ${l.deliveryCode.split('').join(' ')}. Thank you.`))
        setLog((x) => [...x, '[OK] Load created in the app. Drivers can now see it (marked “by call”).'])
      },
    }
  }
  // ---- driver by call ----
  const dVeh: Step = { say: T('चलिए आपको जोड़ते हैं। आपकी गाड़ी? टाटा ऐस 1, पिकअप 2, ट्रैक्टर ट्रॉली 3।', "Let's sign you up. Your vehicle? Tata Ace 1, pickup 2, tractor trolley 3."), keys: ['1', '2', '3'], on: (k) => { data.current.veh = VEH[+k - 1]; go(dVill) } }
  const dVill: Step = {
    say: T('गाड़ी किस गाँव में खड़ी होती है? समराला 1, खेड़ी 2, दोराहा 3, माछीवाड़ा 4।', 'Where is it parked? Samrala 1, Kheri 2, Doraha 3, Machhiwara 4.'), keys: ['1', '2', '3', '4'],
    on: (k) => {
      const v = DVILL[+k - 1]
      const phone = '9' + String(Math.floor(100000000 + Math.random() * 899999999))
      const u = registerByCall('Mohan Lal', v, { type: data.current.veh, number: 'PB-10-' + String.fromCharCode(65 + Math.floor(Math.random() * 26)) + '-' + (1000 + Math.floor(Math.random() * 9000)) }, phone)
      data.current.driver = u
      setLog((x) => [...x, `[OK] Driver registered by call: ${u.name}, ${u.vehicle?.type}, ${v} (phone number = ID)`])
      go(dOffer(), T('बस हो गया, आप सांझा से जुड़ गए! आपका फ़ोन नंबर ही आपकी पहचान है।', "Done, you're on Saanjha! Your phone number is your ID."))
    },
  }
  const dOffer = (): Step | null => {
    const u = data.current.driver
    const cap = VEHICLES[u.vehicle.type as VehicleType].cap
    const t = offersFor(u.id).find((x) => tripKg(x) <= cap && !(data.current.skipped ?? []).includes(x.id))
    if (!t) return { say: T('अभी आपके पास कोई काम नहीं है। नया काम आते ही हम फ़ोन करेंगे। धन्यवाद।', "No trips near you right now. We'll call you when one comes. Thank you."), keys: [], on: () => {} }
    const ls = tripLoads(t)
    const stops = [...new Set(ls.map((l) => l.from))]
    return {
      say: T(`नया काम: ${tripKg(t)} किलो, ${stops.map((s) => HINDI[s] ?? s).join(', ')} से ${HINDI[t.to]}। ${t.km} किलोमीटर, कमाई ${inr(t.fare)}। लेने के लिए 1, छोड़ने के लिए 2।`,
        `New trip: ${tripKg(t)} kg, ${stops.join(', ')} to ${t.to}. ${t.km} km, you earn ${inr(t.fare)}. Press 1 to take it, 2 to skip.`),
      keys: ['1', '2'],
      on: (k) => {
        if (k === '1') {
          acceptByCall(t.id, u.id)
          setLog((x) => [...x, `[OK] Trip accepted by call. Farmers notified; it now shows as assigned in the app.`])
          go(null, T('बढ़िया! किसानों को बता दिया। रात को पूरा रूट SMS पर भेज देंगे। धन्यवाद।', "Great! The farmers have been told. We'll SMS the full route tonight. Thank you."))
        } else {
          data.current.skipped = [...(data.current.skipped ?? []), t.id]
          go(dOffer(), T('ठीक है, छोड़ दिया।', 'Okay, skipped.'))
        }
      },
    }
  }

  const keys = [['1', ''], ['2', 'abc'], ['3', 'def'], ['4', 'ghi'], ['5', 'jkl'], ['6', 'mno'], ['7', 'pqrs'], ['8', 'tuv'], ['9', 'wxyz'], ['*', ''], ['0', '+'], ['#', '']]
  const back = me() ? '/' : '/login'
  return (
    <div className="app nonav">
      <header className="top"><Link to={back} className="back"><ChevronLeft size={24} />Back</Link><div className="sp" /><div className="brand" style={{ fontSize: 18 }}><Mark size={22} />saanjha</div></header>
      <div className="page">
        <h2>No smartphone? Just call.</h2>
        <p className="small muted mt8">Small farmers and older drivers use the same Saanjha over an ordinary phone call. Saathi talks; they answer by pressing a key. Try it below; it creates real loads and drivers in the demo data.</p>
        <div className="seg mt12"><button className={lang === 'hi' ? 'on' : ''} onClick={() => setLang('hi')}>हिंदी</button><button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>English</button></div>
        <div className="feature">
          <div className="kp">
            <div className="scr" ref={logEl} style={{ height: 170, overflowY: 'auto' }}>
              <b>{live ? '● Saanjha Saathi  ' + (step ? 'keys: ' + step.keys.join(' / ') : '') : 'Dial 1800-SAANJHA'}</b>
              {log.length === 0 ? <div>Press the green key to call.</div> : log.map((x, i) => <div key={i} style={{ marginTop: 4 }}>{x}</div>)}
            </div>
            <div className="keys">
              <button className="g" onClick={() => press('call')} aria-label="Call"><Phone size={20} /></button>
              <span />
              <button className="r" onClick={() => press('end')} aria-label="End"><PhoneOff size={20} /></button>
              {keys.map(([k, sub]) => <button key={k} className={live && step?.keys.includes(k) ? 'hl' : ''} onClick={() => press(k)}>{k}<small>{sub}</small></button>)}
            </div>
          </div>
        </div>
        <div className="card">
          <b>What this shows</b>
          <ul className="small mt8" style={{ paddingLeft: 18, lineHeight: 1.6 }}>
            <li><b>Farmer (press 1):</b> books a load with 4 key presses and hears the shared vs alone price.</li>
            <li><b>Driver (press 2):</b> signs up in one call (phone number is the ID), then hears trip offers and accepts with 1.</li>
            <li>Same matching engine, same prices as the app. In the live version this runs on a real phone number (Exotel/Twilio + Hindi/Punjabi speech).</li>
          </ul>
        </div>
        {getState().users.filter((u) => u.joinedByCall).length > 0 && <p className="tiny muted center mt12">{getState().users.filter((u) => u.joinedByCall).length} driver(s) joined by call in this demo.</p>}
      </div>
    </div>
  )
}
