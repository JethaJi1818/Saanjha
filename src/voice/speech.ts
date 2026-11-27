// Thin wrappers over the browser's speech APIs (text-to-speech + speech recognition)
type Lang = 'hi' | 'en'
const SR: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
export const canListen = !!SR
export const canSpeak = 'speechSynthesis' in window

function speakable(t: string, lang: Lang) {
  const rs = lang === 'hi' ? ' रुपये' : ' rupees'
  return t
    .replace(/₹\s?([\d,]+)\s?[–-]\s?₹?\s?([\d,]+)/g, (_, a, b) => a.replace(/,/g, '') + (lang === 'hi' ? ' से ' : ' to ') + b.replace(/,/g, '') + rs)
    .replace(/₹\s?([\d,]+)/g, (_, n) => n.replace(/,/g, '') + rs)
    .replace(/[\u{1F300}-\u{1FAFF}☀-➿]/gu, '')
}

let token = 0
export function stopSpeaking() { token++; if (canSpeak) speechSynthesis.cancel() }
export function speak(text: string, lang: Lang, onEnd?: () => void) {
  const my = ++token
  let done = false
  const fin = () => { if (done || my !== token) return; done = true; onEnd?.() }
  if (!canSpeak) { setTimeout(fin, 400); return }
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(speakable(text, lang))
  u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN'
  u.rate = lang === 'hi' ? 0.95 : 1
  const vs = speechSynthesis.getVoices()
  const v = vs.find((x) => x.lang === u.lang) || vs.find((x) => x.lang.startsWith(lang === 'hi' ? 'hi' : 'en-IN'))
  if (v) u.voice = v
  u.onend = fin
  u.onerror = fin
  speechSynthesis.speak(u)
  setTimeout(fin, Math.max(2500, text.length * (lang === 'hi' ? 95 : 70))) // safety net if onend never fires
}

export interface Listener { stop: () => void }
export function listen(lang: Lang, h: { onPartial: (t: string) => void; onFinal: (t: string) => void; onEnd: () => void; onError: (e: string) => void }): Listener | null {
  if (!SR) return null
  const rec = new SR()
  rec.lang = lang === 'hi' ? 'hi-IN' : 'en-IN'
  rec.interimResults = true
  rec.maxAlternatives = 1
  let final = ''
  rec.onresult = (e: any) => {
    let interim = ''
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i]
      if (r.isFinal) final += r[0].transcript
      else interim += r[0].transcript
    }
    h.onPartial(final || interim)
  }
  rec.onerror = (e: any) => h.onError(e.error || 'error')
  rec.onend = () => { if (final.trim()) h.onFinal(final.trim()); h.onEnd() }
  try { rec.start() } catch { return null }
  return { stop: () => { try { rec.stop() } catch {} } }
}
