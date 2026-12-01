import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { closeSaathi, startCall, useUI } from '../ui'
import { me, useStore } from '../data/store'
import { driverAgent, farmerAgent, type Agent, type Reply } from '../voice/agents'
import { canListen, listen, speak, stopSpeaking, type Listener } from '../voice/speech'
import { MicIcon } from './Shell'
import { Check, Keyboard, Play, Send, X } from './Icons'
import { LangSwitch } from './LangSwitch'
import { line } from '../voice/lines'
import { understand } from '../voice/ai'
import { Sparkles } from 'lucide-react'

type Msg = { who: 'ai' | 'me' | 'sys'; text: string }

export function Saathi() {
  const ui = useUI()
  if (!ui.saathi || !me()) return null
  return <SaathiBox />
}

function SaathiBox() {
  const s = useStore()
  const nav = useNavigate()
  const lang = s.settings.lang
  const T3 = (hi: string, en: string, pa: string) => (lang === 'hi' ? hi : lang === 'pa' ? pa : en)
  const [log, setLog] = useState<Msg[]>([])
  const [chips, setChips] = useState<string[]>([])
  const [slots, setSlots] = useState<Reply['slots']>()
  const [state, setState] = useState<'idle' | 'listen' | 'speak' | 'think'>('idle')
  const [ai, setAi] = useState(false)
  const session = useRef('')
  const lastSay = useRef('')
  const busy = useRef(false)
  const [live, setLive] = useState('')
  const [typing, setTyping] = useState(!canListen)
  const [text, setText] = useState('')
  const agent = useRef<Agent>()
  const rec = useRef<Listener | null>(null)
  const demo = useRef<string[] | null>(null)
  const logEl = useRef<HTMLDivElement>(null)
  const alive = useRef(true)

  useEffect(() => { alive.current = true; begin(); return () => { alive.current = false; stopSpeaking(); rec.current?.stop() } }, [lang])
  useEffect(() => { logEl.current?.scrollTo(0, 1e6) }, [log, live])

  function begin(playDemo = false) {
    stopSpeaking(); rec.current?.stop()
    busy.current = false
    const u = me()!
    agent.current = u.role === 'farmer' ? farmerAgent(lang) : driverAgent(lang)
    session.current = u.id + '-' + Math.random().toString(36).slice(2, 9)
    demo.current = playDemo ? [...agent.current.demo[lang]] : null
    setLog(playDemo ? [{ who: 'sys', text: T3('डेमो बातचीत', 'Demo conversation', 'ਡੈਮੋ ਗੱਲਬਾਤ') }] : [])
    respond(agent.current.start())
  }
  function respond(r: Reply) {
    lastSay.current = r.say
    setLog((l) => [...l, { who: 'ai', text: r.say }])
    setChips(r.chips ?? [])
    if (r.slots) setSlots(r.slots)
    if (r.nav) setTimeout(() => nav(r.nav!), 300)
    if (r.call === 'helpline') setTimeout(() => { closeSaathi(); startCall({ name: 'Saanjha Helpline', sub: 'Support · Hindi / Punjabi', lines: [line('helpline', lang)], lang }) }, 1800)
    setState('speak')
    speak(r.say, lang, () => {
      if (!alive.current) return
      setState('idle')
      if (demo.current) {
        const line = demo.current.shift()
        if (line) setTimeout(() => user(line), 900)
        else { demo.current = null; setLog((l) => [...l, { who: 'sys', text: T3('— डेमो खत्म —', '— end of demo —', '— ਡੈਮੋ ਖ਼ਤਮ —') }]) }
      } else if (canListen && !typing) startListening()
    })
  }
  async function user(t: string) {
    if (busy.current) return
    busy.current = true
    rec.current?.stop(); rec.current = null
    stopSpeaking()
    setLive('')
    setLog((l) => [...l, { who: 'me', text: t }])
    setChips([])
    setState('think')
    const a = agent.current!
    const started = Date.now()
    // 1) ask the Lyzr agent what the user meant; 2) fall back to the built-in word lists
    const d = await understand({ text: t, lang, role: me()!.role, state: a.state(), saathiSaid: lastSay.current, sessionId: session.current })
    if (!alive.current) return
    let r: Reply | null = null
    if (d) { setAi(true); try { r = a.handleAI(d, t) } catch { r = null } }
    const wait = Math.max(0, 300 - (Date.now() - started))
    setTimeout(() => { busy.current = false; if (alive.current) respond(r ?? a.handle(t)) }, wait)
  }
  function startListening() {
    stopSpeaking()
    const r = listen(lang, {
      onPartial: (t) => setLive(t),
      onFinal: (t) => user(t),
      onEnd: () => { setState((x) => (x === 'listen' ? 'idle' : x)); setLive('') },
      onError: () => setState('idle'),
    })
    if (r) { rec.current = r; setState('listen') } else setTyping(true)
  }
  function micTap() {
    if (state === 'think') return
    if (state === 'listen') { rec.current?.stop(); setState('idle'); return }
    demo.current = null
    if (!canListen) { setTyping(true); return }
    startListening()
  }
  const status = { think: T3('समझ रहा हूँ…', 'Understanding…', 'ਸਮਝ ਰਿਹਾ ਹਾਂ…'), idle: T3('बोलने के लिए दबाएँ', 'Tap to speak', 'ਬੋਲਣ ਲਈ ਦਬਾਓ'), listen: T3('सुन रहा हूँ…', 'Listening…', 'ਸੁਣ ਰਿਹਾ ਹਾਂ…'), speak: T3('बोल रहा हूँ… (दबाकर रोकें)', 'Speaking… (tap to interrupt)', 'ਬੋਲ ਰਿਹਾ ਹਾਂ… (ਦਬਾ ਕੇ ਰੋਕੋ)') }[state]

  return (
    <div className="sa" onClick={(e) => e.target === e.currentTarget && closeSaathi()}>
      <div className="box">
        <div className="hd">
          <div className="av"><MicIcon size={20} /></div>
          <div><b>Saanjha Saathi</b><div className="tiny muted">{ai ? <span className="aibadge"><Sparkles size={11} /> Lyzr AI</span> : T3('बोलकर सब काम करें', 'Do everything by voice', 'ਬੋਲ ਕੇ ਸਾਰਾ ਕੰਮ ਕਰੋ')}</div></div>
          <LangSwitch compact className="lang" />
          <button className="iconbtn" style={{ background: 'var(--n30)', border: 'none' }} onClick={closeSaathi} aria-label="Close"><X size={20} /></button>
        </div>
        {slots && me()?.role === 'farmer' && (
          <div className="slots">{slots.map((x) => <div key={x.label} className={'slot' + (x.value ? ' ok' : '')}>{x.value ? <Check size={11} strokeWidth={3} className="i" /> : null} {x.label}<b>{x.value ?? '—'}</b></div>)}</div>
        )}
        <div className="log" ref={logEl}>
          {log.map((m, i) => m.who === 'sys' ? <div key={i} className="tiny muted center">{m.text}</div> : <div key={i} className={'m ' + m.who}>{m.text}</div>)}
          {live && <div className="m me live">{live}</div>}
          {state === 'think' && <div className="m ai typing" aria-label="Thinking"><i /><i /><i /></div>}
        </div>
        <div className="sug">{chips.map((c) => <button key={c} disabled={state === 'think'} onClick={() => user(c)}>{c}</button>)}</div>
        {typing && (
          <form className="typer" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { user(text.trim()); setText('') } }}>
            <input className="input" style={{ minHeight: 48, fontSize: 16 }} value={text} onChange={(e) => setText(e.target.value)} placeholder={T3('यहाँ लिखें…', 'Type here…', 'ਇੱਥੇ ਲਿਖੋ…')} />
            <button className="round" type="submit" aria-label="Send"><Send size={20} /></button>
          </form>
        )}
        <div className="bar">
          <button className="side" onClick={() => setTyping((x) => !x)} title="Type instead" aria-label="Type instead"><Keyboard size={20} /></button>
          <div>
            <button className={'mic ' + (state === 'listen' ? 'listen' : state === 'speak' || state === 'think' ? 'speak' : '')} onClick={micTap} aria-label="Speak"><MicIcon size={34} /></button>
            <div className="stat">{canListen ? status : T3('इस ब्राउज़र में माइक नहीं: नीचे बटन दबाएँ या लिखें', 'Mic not supported here: tap a reply or type', 'ਇਸ ਬ੍ਰਾਊਜ਼ਰ ਵਿੱਚ ਮਾਈਕ ਨਹੀਂ: ਹੇਠਾਂ ਬਟਨ ਦਬਾਓ ਜਾਂ ਲਿਖੋ')}</div>
          </div>
          <button className="side" onClick={() => begin(true)} title="Play a demo conversation" aria-label="Play demo"><Play size={18} /></button>
        </div>
      </div>
    </div>
  )
}
