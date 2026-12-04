import { Link } from 'react-router-dom'
import { Screen } from '../../components/Shell'
import { openSaathi, startCall } from '../../ui'
import { useLang } from '../../i18n'
import { line } from '../../voice/lines'
import { Headphones, Mic, Smartphone, ChevronRight } from '../../components/Icons'

const FAQ = [
  ['How is my price set?', 'A shared tempo costs the same as one going alone. That fare is split among everyone on the trip by weight × distance, so you pay only for your part. Everyone on the trip sees the same breakdown.'],
  ['Why is waiting cheaper?', 'If you can wait a day, more neighbours can join the same tempo, so each person pays less. You choose: today, tomorrow or day after.'],
  ['Can my price go up?', 'No. The price is locked when you book. It can only go down, for example if a cheaper vehicle is re-matched.'],
  ['What if the driver cancels?', 'Saanjha re-matches you to another driver in seconds at the same price or less, and tells you. You don’t have to do anything.'],
  ['When is the driver paid?', 'Your money is held by Saanjha. It goes to the driver only after you share your 4-digit delivery code when your goods arrive.'],
  ['I don’t have a smartphone', 'Call the Saanjha number from any phone. Saathi books your load or reads you trip offers by voice, and you reply by speaking or pressing 1 / 2.'],
  ['Can other farmers see my details?', 'No. You only see how many others share your tempo, never their names, villages or what they pay. They can’t see yours either.'],
  ['Which languages does Saanjha speak?', 'Hindi, Punjabi and English. Change it any time in Profile, or with the language buttons inside Saathi.'],
]
export default function Help() {
  const lang = useLang()
  return (
    <Screen title="Help" back>
      <div className="page">
        <div className="btns">
          <button className="btn sun" onClick={openSaathi}><Mic size={20} /> Call Saathi</button>
          <button className="btn" onClick={() => startCall({ name: 'Saanjha Helpline', sub: 'Support · Hindi / Punjabi', lines: [line('helpline', lang)], lang })}><Headphones size={20} /> Talk to a person</button>
        </div>
        <div className="sec">Questions</div>
        {FAQ.map(([q, a]) => (
          <details key={q} className="card" style={{ marginTop: 10 }}>
            <summary style={{ fontWeight: 800, cursor: 'pointer', fontSize: 16 }}>{q}</summary>
            <p className="small mt8">{a}</p>
          </details>
        ))}
        <Link to="/call-demo" className="card mt16 row"><span className="ico"><Smartphone size={20} /></span><span className="grow"><b>Try the phone-call version</b><div className="small muted">See how it works on a basic keypad phone.</div></span><ChevronRight size={20} className="muted" /></Link>
      </div>
    </Screen>
  )
}
