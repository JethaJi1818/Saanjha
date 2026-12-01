// Thin wrappers over the browser's speech APIs (text-to-speech + speech recognition)
type Lang = 'hi' | 'pa' | 'en'
const SR: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
export const canListen = !!SR
export const canSpeak = 'speechSynthesis' in window

// Gurmukhi and Devanagari share a parallel Unicode layout, so Punjabi text can be read by a Hindi voice when no Punjabi voice exists
export function gurmukhiToDevanagari(t: string) {
  let out = ''
  for (const ch of t) {
    const c = ch.codePointAt(0)!
    if (c < 0x0a00 || c > 0x0a7f) { out += ch; continue }
    if (c === 0x0a70) out += '\u0902'
    else if (c === 0x0a71) out += ''
    else if (c === 0x0a72) out += 'इ'
    else if (c === 0x0a73) out += 'उ'
    else if (c === 0x0a75) out += '्य'
    else out += String.fromCodePoint(c - 0x100)
  }
  return out
}
function speakable(t: string, lang: Lang) {
  const rs = lang === 'hi' ? ' रुपये' : lang === 'pa' ? ' ਰੁਪਏ' : ' rupees'
  const to = lang === 'hi' ? ' से ' : lang === 'pa' ? ' ਤੋਂ ' : ' to '
  return t
    .replace(/₹\s?([\d,]+)\s?[–-]\s?₹?\s?([\d,]+)/g, (_, a, b) => a.replace(/,/g, '') + to + b.replace(/,/g, '') + rs)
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
  const vs = speechSynthesis.getVoices()
  let said = speakable(text, lang)
  let tag = lang === 'hi' ? 'hi-IN' : lang === 'pa' ? 'pa-IN' : 'en-IN'
  let v = vs.find((x) => x.lang.replace('_', '-') === tag) || vs.find((x) => x.lang.startsWith(tag.slice(0, 2)) && (lang !== 'en' || x.lang.includes('IN')))
  if (lang === 'pa' && !v) {
    // no Punjabi voice on this device: read it with a Hindi voice
    said = gurmukhiToDevanagari(said)
    tag = 'hi-IN'
    v = vs.find((x) => x.lang.replace('_', '-') === 'hi-IN') || vs.find((x) => x.lang.startsWith('hi'))
  }
  const u = new SpeechSynthesisUtterance(said)
  u.lang = tag
  u.rate = lang === 'en' ? 1 : 0.95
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
  rec.lang = lang === 'hi' ? 'hi-IN' : lang === 'pa' ? 'pa-IN' : 'en-IN'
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
