import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { closeSaathi, startCall, useUI } from '../ui'
import { me, setSetting, useStore } from '../data/store'
import { driverAgent, farmerAgent, type Agent, type Reply } from '../voice/agents'
import { canListen, listen, speak, stopSpeaking, type Listener } from '../voice/speech'
import { MicIcon } from './Shell'
import { Check, Keyboard, Play, Send, X } from './Icons'

type Msg = { who: 'ai' | 'me' | 'sys'; text: string }

export function Saathi() {
  const ui = useUI()
  if (!ui.saathi || !me()) return null
  return <SaathiBox />
}

function SaathiBox() {
  const s = useStore()
  const nav = useNavigate()
  const lang = s.settings.voiceLang
  const [log, setLog] = useState<Msg[]>([])
  const [chips, setChips] = useState<string[]>([])
  const [slots, setSlots] = useState<Reply['slots']>()
  const [state, setState] = useState<'idle' | 'listen' | 'speak'>('idle')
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
    const u = me()!
    agent.current = u.role === 'farmer' ? farmerAgent(lang) : driverAgent(lang)
    demo.current = playDemo ? [...agent.current.demo[lang]] : null
    setLog(playDemo ? [{ who: 'sys', text: lang === 'hi' ? 'डेमो बातचीत' : 'Demo conversation' }] : [])
    respond(agent.current.start())
  }
  function respond(r: Reply) {
    setLog((l) => [...l, { who: 'ai', text: r.say }])
    setChips(r.chips ?? [])
    if (r.slots) setSlots(r.slots)
    if (r.nav) setTimeout(() => nav(r.nav!), 300)
    if (r.call === 'helpline') setTimeout(() => { closeSaathi(); startCall({ name: 'Saanjha Helpline', sub: 'Support · Hindi / Punjabi', lines: [lang === 'hi' ? 'सत श्री अकाल, सांझा हेल्पलाइन से हरप्रीत बोल रही हूँ। बताइए, मैं आपकी क्या मदद करूँ?' : 'Sat Sri Akal, this is Harpreet from the Saanjha helpline. How can I help you?'], lang }) }, 1800)
    setState('speak')
    speak(r.say, lang, () => {
      if (!alive.current) return
      setState('idle')
      if (demo.current) {
        const line = demo.current.shift()
        if (line) setTimeout(() => user(line), 900)
        else { demo.current = null; setLog((l) => [...l, { who: 'sys', text: lang === 'hi' ? '— डेमो खत्म —' : '— end of demo —' }]) }
      } else if (canListen && !typing) startListening()
    })
  }
  function user(t: string) {
    rec.current?.stop(); rec.current = null
    setLive('')
    setLog((l) => [...l, { who: 'me', text: t }])
    setChips([])
    setTimeout(() => respond(agent.current!.handle(t)), 300)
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
    if (state === 'listen') { rec.current?.stop(); setState('idle'); return }
    demo.current = null
    if (!canListen) { setTyping(true); return }
    startListening()
  }
  const status = { idle: lang === 'hi' ? 'बोलने के लिए दबाएँ' : 'Tap to speak', listen: lang === 'hi' ? 'सुन रहा हूँ…' : 'Listening…', speak: lang === 'hi' ? 'बोल रहा हूँ… (दबाकर रोकें)' : 'Speaking… (tap to interrupt)' }[state]

  return (
    <div className="sa" onClick={(e) => e.target === e.currentTarget && closeSaathi()}>
      <div className="box">
        <div className="hd">
          <div className="av"><MicIcon size={20} /></div>
          <div><b>Saanjha Saathi</b><div className="tiny muted">{lang === 'hi' ? 'बोलकर सब काम करें' : 'Do everything by voice'}</div></div>
          <div className="lang">
            <button className={lang === 'hi' ? 'on' : ''} onClick={() => setSetting('voiceLang', 'hi')}>हिंदी</button>
            <button className={lang === 'en' ? 'on' : ''} onClick={() => setSetting('voiceLang', 'en')}>EN</button>
          </div>
          <button className="iconbtn" style={{ background: '#f3ecdc' }} onClick={closeSaathi} aria-label="Close"><X size={20} /></button>
        </div>
        {slots && me()?.role === 'farmer' && (
          <div className="slots">{slots.map((x) => <div key={x.label} className={'slot' + (x.value ? ' ok' : '')}>{x.value ? <Check size={11} strokeWidth={3} className="i" /> : null} {x.label}<b>{x.value ?? '—'}</b></div>)}</div>
        )}
        <div className="log" ref={logEl}>
          {log.map((m, i) => m.who === 'sys' ? <div key={i} className="tiny muted center">{m.text}</div> : <div key={i} className={'m ' + m.who}>{m.text}</div>)}
          {live && <div className="m me live">{live}</div>}
        </div>
        <div className="sug">{chips.map((c) => <button key={c} onClick={() => user(c)}>{c}</button>)}</div>
        {typing && (
          <form className="typer" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { user(text.trim()); setText('') } }}>
            <input className="input" style={{ minHeight: 48, fontSize: 16 }} value={text} onChange={(e) => setText(e.target.value)} placeholder={lang === 'hi' ? 'यहाँ लिखें…' : 'Type here…'} />
            <button className="round" type="submit" aria-label="Send"><Send size={20} /></button>
          </form>
        )}
        <div className="bar">
          <button className="side" onClick={() => setTyping((x) => !x)} title="Type instead" aria-label="Type instead"><Keyboard size={20} /></button>
          <div>
            <button className={'mic ' + (state === 'listen' ? 'listen' : state === 'speak' ? 'speak' : '')} onClick={micTap} aria-label="Speak"><MicIcon size={34} /></button>
            <div className="stat">{canListen ? status : lang === 'hi' ? 'इस ब्राउज़र में माइक नहीं: नीचे बटन या लिखें' : 'Mic not supported here: tap a reply or type'}</div>
          </div>
          <button className="side" onClick={() => begin(true)} title="Play a demo conversation" aria-label="Play demo"><Play size={18} /></button>
        </div>
      </div>
    </div>
  )
}
