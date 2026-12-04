// Hands-free "call Saathi": a compact call bar over the app. Saathi (Lyzr agent) talks and listens in a loop,
// and every action it takes shows up on the screen behind the bar.
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ChevronDown, ChevronUp, Keyboard, Mic, PhoneOff, SendHorizontal } from 'lucide-react'
import { hangUpSaathi, openClassicSaathi, startCall, useUI } from '../ui'
import { me, useStore } from '../data/store'
import type { Lang } from '../data/types'
import { canListen, listen, speak, stopSpeaking, type Listener } from '../voice/speech'
import { confirmAsk, execute, greetLine, netLine, numbersOk, okLine, payload, resultLine, snapshot, talk, type Turn } from '../voice/call'

type Phase = 'connecting' | 'speaking' | 'listening' | 'thinking' | 'paused'
interface Line { who: 'me' | 'ai'; text: string }
const L = (lang: Lang, hi: string, en: string, pa: string) => (lang === 'pa' ? pa : lang === 'en' ? en : hi)

export function CallBar() {
  const ui = useUI()
  const s = useStore()
  const nav = useNavigate()
  const loc = useLocation()
  const lang = s.settings.lang as Lang
  const [phase, setPhase] = useState<Phase>('connecting')
  const [caption, setCaption] = useState('')
  const [live, setLive] = useState('')
  const [log, setLog] = useState<Line[]>([])
  const [open, setOpen] = useState(false)
  const [typing, setTyping] = useState(!canListen)
  const [text, setText] = useState('')
  const [secs, setSecs] = useState(0)
  const alive = useRef(false)
  const session = useRef('')
  const lastUser = useRef('')
  const rec = useRef<Listener | null>(null)
  const misses = useRef(0)
  const turnNo = useRef(0)
  const releaseSpeech = useRef<(() => void) | null>(null)
  const path = useRef(loc.pathname)
  const typingRef = useRef(typing)
  const langRef = useRef(lang)
  path.current = loc.pathname
  typingRef.current = typing
  langRef.current = lang

  useEffect(() => {
    if (ui.calling) start()
    else stopAll()
    document.body.classList.toggle('oncall', ui.calling)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ui.calling])
  useEffect(() => {
    if (!ui.calling) return
    const t = setInterval(() => setSecs((x) => x + 1), 1000)
    return () => clearInterval(t)
  }, [ui.calling])
  useEffect(() => () => stopAll(), [])

  function stopAll() {
    alive.current = false
    turnNo.current++
    stopSpeaking()
    releaseSpeech.current?.()
    rec.current?.stop()
    rec.current = null
  }
  function end() { stopAll(); hangUpSaathi() }

  async function start() {
    const u = me()
    if (!u) { hangUpSaathi(); return }
    stopAll()
    alive.current = true
    session.current = u.id + '-' + Math.random().toString(36).slice(2, 8)
    setLog([]); setCaption(''); setLive(''); setSecs(0); setOpen(false); setPhase('connecting')
    misses.current = 0
    lastUser.current = ''
    const my = ++turnNo.current
    const t = await talk(session.current, payload('start', path.current))
    if (!alive.current || my !== turnNo.current) return
    if (t === 'off') { end(); openClassicSaathi(); return } // AI not set up: classic Saathi
    if (!t) { await say(greetLine(langRef.current), my); if (my === turnNo.current) listenNext(); return }
    await run(t, my)
  }

  function say(t: string, my: number) {
    return new Promise<void>((res) => {
      if (!alive.current || my !== turnNo.current || !t.trim()) return res()
      setCaption(t)
      setLog((l) => [...l, { who: 'ai', text: t }])
      setPhase('speaking')
      releaseSpeech.current = res
      speak(t, langRef.current, () => { releaseSpeech.current = null; res() })
    })
  }

  /** run one agent turn: do its action, speak, and (if the action produced news) speak the agent's take on it */
  async function run(t: Turn, my: number) {
    const before = snapshot()
    const out = execute(t.action, { lastUser: lastUser.current, lang: langRef.current })
    let first = t.say
    if (out.blocked) first = confirmAsk(langRef.current)
    else if (!numbersOk(first, before, lastUser.current)) first = out.result ? '' : okLine(langRef.current)
    if (out.go && out.go !== path.current) nav(out.go, { state: out.goState })
    else if (out.go && out.goState) nav(out.go, { state: out.goState, replace: true })
    if (out.result) {
      // ask the agent how to put the news while the first line is being spoken
      const second = talk(session.current, payload('result', out.go ?? path.current, { result: out.result }))
      await say(first, my)
      if (!alive.current || my !== turnNo.current) return
      setPhase('thinking')
      const r2 = await second
      if (!alive.current || my !== turnNo.current) return
      const ok = !!r2 && r2 !== 'off' && numbersOk(r2.say, out.result, snapshot(), before)
      await say(ok ? (r2 as Turn).say : resultLine(out.result, langRef.current), my)
      // a news turn may only move between screens; anything else waits for the user's own words
      if (ok && (r2 as Turn).action?.do === 'open') {
        const o2 = execute((r2 as Turn).action, { lastUser: '', lang: langRef.current })
        if (o2.go) nav(o2.go)
      }
    } else {
      await say(first, my)
    }
    if (!alive.current || my !== turnNo.current) return
    if (out.human) {
      const h = out.human
      end()
      startCall({ name: h.name, sub: h.sub, lines: [h.line], lang: langRef.current })
      return
    }
    if (out.end) { end(); return }
    listenNext()
  }

  async function userSaid(t: string) {
    if (!alive.current || !t.trim()) return
    const my = ++turnNo.current
    stopSpeaking()
    releaseSpeech.current?.()
    rec.current?.stop()
    rec.current = null
    lastUser.current = t
    misses.current = 0
    setLive('')
    setLog((l) => [...l, { who: 'me', text: t }])
    setPhase('thinking')
    const r = await talk(session.current, payload('user', path.current, { user_said: t }))
    if (!alive.current || my !== turnNo.current) return
    if (r === 'off') { end(); openClassicSaathi(); return }
    if (!r) { await say(netLine(langRef.current), my); if (my === turnNo.current) listenNext(); return }
    await run(r, my)
  }

  function listenNext() {
    if (!alive.current) return
    if (typingRef.current || !canListen) { setPhase('paused'); return }
    setPhase('listening')
    setLive('')
    let heard = ''
    rec.current = listen(langRef.current, {
      onPartial: (x) => { heard = x; setLive(x) },
      onFinal: (x) => { heard = x },
      onEnd: () => {
        rec.current = null
        if (!alive.current) return
        if (heard.trim()) { userSaid(heard.trim()); return }
        if (misses.current < 2) { misses.current++; listenNext() } else setPhase('paused')
      },
      onError: (e) => { if (e === 'not-allowed' || e === 'service-not-allowed') { typingRef.current = true; setTyping(true) } },
    })
    if (!rec.current) setPhase('paused')
  }

  /** the big round button: interrupt Saathi, stop listening, or start listening again */
  function tap() {
    if (phase === 'speaking') {
      turnNo.current++
      stopSpeaking()
      releaseSpeech.current?.()
      misses.current = 0
      if (typingRef.current) { typingRef.current = false; setTyping(false) }
      listenNext()
    } else if (phase === 'listening') rec.current?.stop()
    else if (phase === 'paused') {
      misses.current = 0
      if (typingRef.current && canListen) { typingRef.current = false; setTyping(false) }
      listenNext()
    }
  }

  if (!ui.calling) return null
  const u = me()
  const mm = String(Math.floor(secs / 60)).padStart(2, '0') + ':' + String(secs % 60).padStart(2, '0')
  const status = {
    connecting: L(lang, 'साथी को कॉल लग रही है…', 'Calling Saathi…', 'ਸਾਥੀ ਨੂੰ ਕਾਲ ਲੱਗ ਰਹੀ ਹੈ…'),
    speaking: L(lang, 'साथी बोल रहा है · रोकने के लिए दबाएँ', 'Saathi is speaking · tap to interrupt', 'ਸਾਥੀ ਬੋਲ ਰਿਹਾ ਹੈ · ਰੋਕਣ ਲਈ ਦਬਾਓ'),
    listening: L(lang, 'सुन रहा हूँ… बोलिए', 'Listening… go ahead', 'ਸੁਣ ਰਿਹਾ ਹਾਂ… ਬੋਲੋ'),
    thinking: L(lang, 'समझ रहा हूँ…', 'Understanding…', 'ਸਮਝ ਰਿਹਾ ਹਾਂ…'),
    paused: typing ? L(lang, 'नीचे लिखिए', 'Type below', 'ਹੇਠਾਂ ਲਿਖੋ') : L(lang, 'बोलने के लिए दबाएँ', 'Tap to speak', 'ਬੋਲਣ ਲਈ ਦਬਾਓ'),
  }[phase]
  // yes/no buttons only for real yes/no questions (book it? take it? add money?)
  const asking = /(दूँ|दें|लेंगे|लूँ|करूँ|जोड़ूँ|ठीक है\?|सही है\?|है ना\?|ਦਿਆਂ|ਲਓਗੇ|ਕਰਾਂ|ਜੋੜਾਂ|ਠੀਕ ਹੈ\?|ਸਹੀ ਹੈ\?|shall i|should i|take it|book it|okay\?|right\?|"हाँ"|"ਹਾਂ")/i.test(caption.slice(-45))
  const idle = phase === 'listening' || phase === 'paused'
  const starters = u?.role === 'driver'
    ? [L(lang, 'काम सुनाओ', 'Read me the trips', 'ਕੰਮ ਸੁਣਾਓ'), L(lang, 'इस हफ़्ते कितना कमाया?', 'How much did I earn this week?', 'ਇਸ ਹਫ਼ਤੇ ਕਿੰਨਾ ਕਮਾਇਆ?')]
    : [L(lang, 'लोड भेजना है', 'I want to send a load', 'ਲੋਡ ਭੇਜਣਾ ਹੈ'), L(lang, 'मेरा लोड कहाँ है?', 'Where is my load?', 'ਮੇਰਾ ਲੋਡ ਕਿੱਥੇ ਹੈ?')]
  const chips = !idle ? [] : log.length <= 1 ? starters : asking ? [L(lang, 'हाँ', 'Yes', 'ਹਾਂ'), L(lang, 'नहीं', 'No', 'ਨਹੀਂ')] : []

  return (
    <div className={'callbar ' + phase + (open ? ' open' : '')} role="dialog" aria-label="Call with Saathi">
      <div className="cb-row">
        <button className="cb-av" onClick={tap} aria-label={phase === 'speaking' ? 'Interrupt' : phase === 'listening' ? 'Stop listening' : 'Speak'}>
          <Mic size={26} />
        </button>
        <div className="cb-who">
          <b>Saathi <span className="cb-ai">Lyzr AI</span></b>
          <span>{status}{phase !== 'connecting' ? ` · ${mm}` : ''}</span>
        </div>
        <button className={'cb-btn' + (typing ? ' on' : '')} onClick={() => { const v = !typing; typingRef.current = v; setTyping(v); if (v) { rec.current?.stop() } }} aria-label="Type instead"><Keyboard size={20} /></button>
        <button className="cb-btn" onClick={() => setOpen(!open)} aria-label={open ? 'Hide conversation' : 'Show conversation'}>{open ? <ChevronDown size={20} /> : <ChevronUp size={20} />}</button>
        <button className="cb-end" onClick={end} aria-label="End call"><PhoneOff size={20} /></button>
      </div>
      {open && (
        <div className="cb-log">
          {log.map((m, i) => <div key={i} className={'cb-m ' + m.who}>{m.text}</div>)}
        </div>
      )}
      {!open && <div className="cb-cap">{phase === 'connecting' ? L(lang, 'जुड़ते ही साथी आपसे बात करेगा।', 'Saathi will talk to you as soon as the call connects.', 'ਜੁੜਦੇ ਹੀ ਸਾਥੀ ਤੁਹਾਡੇ ਨਾਲ ਗੱਲ ਕਰੇਗਾ।') : caption}</div>}
      {live && <div className="cb-live">“{live}”</div>}
      {phase === 'thinking' && <div className="cb-dots" aria-label="Thinking"><i /><i /><i /></div>}
      {chips.length > 0 && <div className="cb-chips">{chips.map((c) => <button key={c} onClick={() => userSaid(c)}>{c}</button>)}</div>}
      {typing && (
        <form className="cb-type" onSubmit={(e) => { e.preventDefault(); const t = text.trim(); if (t) { setText(''); userSaid(t) } }}>
          <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder={L(lang, 'यहाँ लिखें…', 'Type here…', 'ਇੱਥੇ ਲਿਖੋ…')} />
          <button className="cb-send" aria-label="Send"><SendHorizontal size={20} /></button>
        </form>
      )}
    </div>
  )
}
