import { useEffect, useState } from 'react'
import { endCall, useUI } from '../ui'
import { speak, stopSpeaking } from '../voice/speech'
import { Lock, Mic, MicOff, PhoneOff, Repeat, Volume2 } from './Icons'

export function Toast() {
  const ui = useUI()
  if (!ui.toast) return null
  return <div className="toast" key={ui.toast.id}>{ui.toast.text}</div>
}

export function CallScreen() {
  const ui = useUI()
  const c = ui.call
  const [phase, setPhase] = useState<'ring' | 'live'>('ring')
  const [secs, setSecs] = useState(0)
  const [said, setSaid] = useState('')
  const [mute, setMute] = useState(false)
  const [spk, setSpk] = useState(false)
  useEffect(() => {
    if (!c) return
    setPhase('ring'); setSecs(0); setSaid(''); setMute(false); setSpk(false)
    const a = setTimeout(() => {
      setPhase('live')
      const line = c.lines?.[0]
      if (line) { setSaid(line); speak(line, c.lang ?? 'hi') }
    }, 2200)
    return () => { clearTimeout(a); stopSpeaking() }
  }, [c])
  useEffect(() => {
    if (phase !== 'live') return
    const t = setInterval(() => setSecs((x) => x + 1), 1000)
    return () => clearInterval(t)
  }, [phase])
  if (!c) return null
  const mm = String(Math.floor(secs / 60)).padStart(2, '0') + ':' + String(secs % 60).padStart(2, '0')
  return (
    <div className="call">
      <div className={'av' + (phase === 'ring' ? ' ring' : '')}>{c.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</div>
      <h2>{c.name}</h2>
      <div className="sub">{phase === 'ring' ? 'Calling…' : mm} · {c.sub}</div>
      <div className="mask"><Lock size={13} className="i" /> Saanjha masked call · numbers stay private</div>
      {said && <div className="said">“{said}”</div>}
      <div className="ctrl">
        <button className={mute ? 'on' : ''} onClick={() => setMute(!mute)}><span>{mute ? <MicOff size={24} /> : <Mic size={24} />}</span>{mute ? 'Unmute' : 'Mute'}</button>
        <button className={spk ? 'on' : ''} onClick={() => setSpk(!spk)}><span><Volume2 size={24} /></span>Speaker</button>
        <button onClick={() => { const l = c.lines?.[0]; if (l) speak(l, c.lang ?? 'hi') }}><span><Repeat size={24} /></span>Repeat</button>
        <span />
        <button className="end" onClick={() => { stopSpeaking(); endCall() }}><span><PhoneOff size={26} /></span>End</button>
        <span />
      </div>
    </div>
  )
}
