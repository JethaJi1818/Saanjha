import { useEffect, useRef, useState } from 'react'
import { Loc } from '../../components/Loc'
import { Navigate, useParams } from 'react-router-dom'
import { Screen } from '../../components/Shell'
import { me, messagesFor, sendMessage, tripById, tripLoads, useStore } from '../../data/store'
import { time } from '../../lib'
import { startCall, toast } from '../../ui'
import { Lock, Mic, Phone, Send, Square } from '../../components/Icons'
import { useLang } from '../../i18n'
import { line } from '../../voice/lines'

const QUICK = {
  hi: ['मैं रास्ते में हूँ', 'माल तैयार है', '10 मिनट में पहुँच रहा हूँ', 'कृपया फ़ोन करें'],
  pa: ['ਮੈਂ ਰਸਤੇ ਵਿੱਚ ਹਾਂ', 'ਮਾਲ ਤਿਆਰ ਹੈ', '10 ਮਿੰਟ ਵਿੱਚ ਪਹੁੰਚ ਰਿਹਾ ਹਾਂ', 'ਕਿਰਪਾ ਕਰਕੇ ਫ਼ੋਨ ਕਰੋ'],
  en: ['I am on the way', 'Goods are ready', 'Reaching in 10 minutes', 'Please call me'],
}

export default function Chat() {
  useStore()
  const { tripId } = useParams()
  const u = me()!
  const t = tripById(tripId)
  const lang = useLang()
  const [text, setText] = useState('')
  const [rec, setRec] = useState(false)
  const [secs, setSecs] = useState(0)
  const mr = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])
  const started = useRef(0)
  const end = useRef<HTMLDivElement>(null)
  const msgs = t ? messagesFor(t.id) : []
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs.length])
  useEffect(() => {
    if (!rec) return
    const i = setInterval(() => { const s = Math.round((Date.now() - started.current) / 1000); setSecs(s); if (s >= 30) stopRec() }, 300)
    return () => clearInterval(i)
  }, [rec])
  if (!t) return <Navigate to="/" replace />
  const other = u.role === 'farmer' ? `${t.driverName ?? 'Driver'} · ${t.vehicleNo ?? ''}` : tripLoads(t).filter((l) => !l.seed).map((l) => l.farmerName).join(', ') || 'Farmers on this trip'

  async function startRec() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { toast('Voice notes need a newer browser'); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const r = new MediaRecorder(stream)
      chunks.current = []
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data)
      r.onstop = () => {
        stream.getTracks().forEach((x) => x.stop())
        const blob = new Blob(chunks.current, { type: r.mimeType || 'audio/webm' })
        const seconds = Math.max(1, Math.round((Date.now() - started.current) / 1000))
        const fr = new FileReader()
        fr.onload = () => sendMessage(t!.id, { kind: 'voice', audio: String(fr.result), seconds })
        fr.readAsDataURL(blob)
      }
      mr.current = r
      started.current = Date.now()
      setSecs(0)
      r.start()
      setRec(true)
    } catch { toast('Microphone permission is needed for voice notes') }
  }
  function stopRec() { mr.current?.state === 'recording' && mr.current.stop(); setRec(false) }
  function send(x = text) { if (!x.trim()) return; sendMessage(t!.id, { kind: 'text', text: x.trim() }); setText('') }

  return (
    <Screen title="Chat" back nav={false} fab={false}>
      <div className="card" style={{ borderRadius: 0, borderLeft: 0, borderRight: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
        <div className="grow"><b>{other}</b><div className="tiny muted"><Lock size={12} className="i" /> Numbers stay private · voice notes & text</div></div>
        <button className="round" onClick={() => startCall({ name: u.role === 'farmer' ? t.driverName ?? 'Driver' : 'Farmer', sub: 'Saanjha call', lines: [line(u.role === 'farmer' ? 'driverOnWay' : 'farmerAnswers', lang)], lang })} aria-label="Call"><Phone size={20} /></button>
      </div>
      <div className="chat">
        {msgs.length === 0 && <div className="empty small">Say hello, or hold the mic to send a voice note.<br /><span className="hi"><Loc hi="बोलकर वॉइस नोट भेजें" pa="ਬੋਲ ਕੇ ਵੌਇਸ ਨੋਟ ਭੇਜੋ" /></span></div>}
        {msgs.map((m) => (
          <div key={m.id} className={'bub ' + (m.fromId === u.id ? 'mine' : 'them')}>
            {m.fromId !== u.id && <div className="tiny" style={{ fontWeight: 800 }}>{m.fromName}</div>}
            {m.kind === 'text' ? m.text : m.audio ? <audio controls src={m.audio} /> : <span><Mic size={14} className="i" /> Voice note ({m.seconds}s)</span>}
            <div className="t">{time(m.at)}{m.kind === 'voice' ? ` · voice ${m.seconds}s` : ''}</div>
          </div>
        ))}
        <div ref={end} />
      </div>
      <div className="composer" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
        <div className="row" style={{ overflowX: 'auto', gap: 6 }}>{QUICK[lang].map((q) => <button key={q} className="chip" style={{ minHeight: 36, fontSize: 13, flexShrink: 0 }} onClick={() => send(q)}>{q}</button>)}</div>
        <div className="row">
          {rec ? <div className="grow input" style={{ display: 'flex', alignItems: 'center', color: 'var(--bad)', fontWeight: 800 }}>● Recording {secs}s… tap ■ to send</div>
            : <input className="input grow" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder="Message…" />}
          {text && !rec ? <button className="round" onClick={() => send()} aria-label="Send"><Send size={20} /></button>
            : <button className={'round ' + (rec ? 'rec' : 'sun')} onClick={() => (rec ? stopRec() : startRec())} aria-label={rec ? 'Stop and send' : 'Record voice note'}>{rec ? <Square size={18} fill="currentColor" /> : <Mic size={22} />}</button>}
        </div>
      </div>
    </Screen>
  )
}
