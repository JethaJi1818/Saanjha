import { CROPS, MANDIS, VILLAGES, cropLocal, placeLocal } from '../data/geo'
import type { AIResult, Intent } from './ai'
import { quotes, type Quote } from '../data/pricing'
import { acceptTrip, getState, me, offersFor, postLoad, skipTrip, tripById, tripKg, tripLoads, updateMe, wallet, waitingLoads, tripRoute } from '../data/store'
import { inr } from '../lib'
import { has, NO, norm, parseLoad, YES } from './parse'

export type Lang = 'hi' | 'pa' | 'en'
export interface Reply { say: string; chips?: string[]; nav?: string; call?: 'helpline'; slots?: { label: string; value?: string }[] }
export interface Agent {
  start(): Reply
  handle(raw: string): Reply
  /** act on the Lyzr agent's structured reading of what the user said; null = let the rule-based brain handle it */
  handleAI(d: AIResult, raw: string): Reply | null
  /** what Saathi knows right now, sent to the AI as context */
  state(): unknown
  demo: Record<Lang, string[]>
}
const VALID = { crop: new Set(CROPS.map((c) => c.id)), from: new Set<string>(VILLAGES), to: new Set<string>(MANDIS) }

const L = (lang: Lang, hi: string, en: string, pa: string) => (lang === 'hi' ? hi : lang === 'pa' ? pa : en)
const C = <T,>(lang: Lang, hi: T, en: T, pa: T) => (lang === 'hi' ? hi : lang === 'pa' ? pa : en)
const pl = (p: string, lang: Lang) => (lang === 'en' ? p : placeLocal(p, lang))
const cr = (c: string, lang: Lang) => (lang === 'en' ? c.toLowerCase() : cropLocal(c, lang))
const dayW = (d: number, lang: Lang) => C(lang, ['आज', 'कल', 'परसों'], ['today', 'tomorrow', 'day after tomorrow'], ['ਅੱਜ', 'ਕੱਲ੍ਹ', 'ਪਰਸੋਂ'])[d]
const dan = (lang: Lang) => (lang === 'en' ? '. ' : '। ')

const W = {
  human: ['insaan', 'human', 'helpline', 'person', 'इंसान', 'हेल्पलाइन', 'बात करा', 'call', 'ਬੰਦੇ ਨਾਲ', 'ਇਨਸਾਨ', 'ਹੈਲਪਲਾਈਨ', 'ਗੱਲ ਕਰਾ'],
  wallet: ['wallet', 'balance', 'paise', 'paisa', 'वॉलेट', 'पैसे', 'बैलेंस', 'ਵਾਲਿਟ', 'ਪੈਸੇ', 'ਬਕਾਇਆ'],
  where: ['kahan', 'kidhar', 'where', 'status', 'track', 'कहाँ', 'कहां', 'किधर', 'पहुंच', 'पहुँच', 'ਕਿੱਥੇ', 'ਕਿੱਧਰ', 'ਪਹੁੰਚ'],
  price: ['kaise', 'why', 'kyun', 'kyon', 'hisab', 'hisaab', 'split', 'कैसे', 'क्यों', 'हिसाब', 'price', 'ਕਿਵੇਂ', 'ਕਿਉਂ', 'ਹਿਸਾਬ'],
  newl: ['new load', 'naya', 'another', 'नया', 'दूसरा लोड', 'ਨਵਾਂ', 'ਹੋਰ ਲੋਡ'],
  cancel: ['cancel', 'रद्द', 'कैंसल', 'ਰੱਦ'],
  alone: ['akele', 'alone', 'अकेले', 'akela', 'ਇਕੱਲੇ', 'ਇਕੱਲਾ'],
  share: ['share', 'शेयर', 'ਸਾਂਝੀ', 'ਸਾਂਝਾ', 'ਸ਼ੇਅਰ'],
  earn: ['कमा', 'kamai', 'kamaya', 'earn', 'kitna', 'कितना', 'payment', 'ਕਮਾਈ', 'ਕਿੰਨੀ', 'ਕਿੰਨਾ'],
  offline: ['offline', 'band', 'बंद', 'chutti', 'छुट्टी', 'ऑफ़लाइन', 'ਆਫ਼ਲਾਈਨ', 'ਆਫਲਾਈਨ', 'ਬੰਦ', 'ਛੁੱਟੀ'],
  online: ['online', 'chalu', 'चालू', 'ऑनलाइन', 'ਔਨਲਾਈਨ', 'ਆਨਲਾਈਨ', 'ਚਾਲੂ'],
  route: ['route', 'rasta', 'रास्ता', 'रूट', 'kahan', 'कहाँ', 'where', 'ਰਸਤਾ', 'ਰੂਟ', 'ਕਿੱਥੇ'],
  offer: ['kaam', 'काम', 'offer', 'trip', 'load', 'लोड', 'ਕੰਮ', 'ਲੋਡ', 'ਟ੍ਰਿਪ'],
  again: ['dobara', 'phir', 'again', 'repeat', 'दोबारा', 'फिर से', 'ਮੁੜ', 'ਦੁਬਾਰਾ'],
}

/* ---------------- Farmer ---------------- */
export function farmerAgent(lang: Lang): Agent {
  const u = me()!
  const home = () => (u.village && u.village !== 'Samrala' ? u.village : undefined)
  let S: { crop?: string; kg?: number; from?: string; to?: string } = { from: home() }
  let stage: 'collect' | 'option' | 'confirm' | 'done' = 'collect'
  let asking: 'crop' | 'kg' | 'from' | 'to' = 'crop'
  let qs: Quote[] = []
  let pick: Quote | undefined

  const Q = {
    crop: L(lang, 'आप क्या भेजना चाहते हैं? गेहूं, धान, या कौन सी सब्ज़ी?', 'What do you want to send? Wheat, paddy, or which vegetable?', 'ਤੁਸੀਂ ਕੀ ਭੇਜਣਾ ਚਾਹੁੰਦੇ ਹੋ? ਕਣਕ, ਝੋਨਾ, ਜਾਂ ਕਿਹੜੀ ਸਬਜ਼ੀ?'),
    kg: L(lang, 'कितना वज़न है? किलो या क्विंटल में बताइए।', 'How much does it weigh? Kilos or quintals is fine.', 'ਕਿੰਨਾ ਵਜ਼ਨ ਹੈ? ਕਿੱਲੋ ਜਾਂ ਕੁਇੰਟਲ ਵਿੱਚ ਦੱਸੋ।'),
    from: L(lang, 'माल किस गाँव से उठाना है?', 'Which village should we pick it up from?', 'ਮਾਲ ਕਿਸ ਪਿੰਡ ਤੋਂ ਚੁੱਕਣਾ ਹੈ?'),
    to: L(lang, 'कहाँ पहुँचाना है? खन्ना, समराला, लुधियाना या जगराओं मंडी?', 'Where should it go? Khanna, Samrala, Ludhiana or Jagraon mandi?', 'ਕਿੱਥੇ ਪਹੁੰਚਾਉਣਾ ਹੈ? ਖੰਨਾ, ਸਮਰਾਲਾ, ਲੁਧਿਆਣਾ ਜਾਂ ਜਗਰਾਓਂ ਮੰਡੀ?'),
  }
  const CH = {
    crop: C(lang, ['गेहूं', 'धान', 'आलू', 'टमाटर', 'प्याज़', 'फूलगोभी'], ['Wheat', 'Paddy', 'Potato', 'Tomato', 'Onion', 'Cauliflower'], ['ਕਣਕ', 'ਝੋਨਾ', 'ਆਲੂ', 'ਟਮਾਟਰ', 'ਪਿਆਜ਼', 'ਫੁੱਲ ਗੋਭੀ']),
    kg: C(lang, ['4 क्विंटल', '600 किलो', '10 क्विंटल'], ['4 quintals', '600 kg', '10 quintals'], ['4 ਕੁਇੰਟਲ', '600 ਕਿੱਲੋ', '10 ਕੁਇੰਟਲ']),
    from: C(lang, ['खेड़ी', 'भगवानपुरा', 'रामपुर', 'माछीवाड़ा'], ['Kheri', 'Bhagwanpura', 'Rampur', 'Machhiwara'], ['ਖੇੜੀ', 'ਭਗਵਾਨਪੁਰਾ', 'ਰਾਮਪੁਰ', 'ਮਾਛੀਵਾੜਾ']),
    to: C(lang, ['खन्ना मंडी', 'समराला मंडी', 'लुधियाना मंडी', 'जगराओं मंडी'], ['Khanna mandi', 'Samrala mandi', 'Ludhiana mandi', 'Jagraon mandi'], ['ਖੰਨਾ ਮੰਡੀ', 'ਸਮਰਾਲਾ ਮੰਡੀ', 'ਲੁਧਿਆਣਾ ਮੰਡੀ', 'ਜਗਰਾਓਂ ਮੰਡੀ']),
    after: C(lang, ['गाड़ी कहाँ है?', 'भाड़ा कैसे बना?', 'वॉलेट में कितने पैसे?', 'इंसान से बात कराओ', 'नया लोड'],
      ['Where is my tempo?', 'How was my price set?', 'Wallet balance?', 'Talk to a person', 'New load'],
      ['ਗੱਡੀ ਕਿੱਥੇ ਹੈ?', 'ਭਾੜਾ ਕਿਵੇਂ ਬਣਿਆ?', 'ਵਾਲਿਟ ਵਿੱਚ ਕਿੰਨੇ ਪੈਸੇ?', 'ਕਿਸੇ ਬੰਦੇ ਨਾਲ ਗੱਲ ਕਰਾਓ', 'ਨਵਾਂ ਲੋਡ']),
  }
  const slots = () => [
    { label: L(lang, 'फसल', 'Crop', 'ਫ਼ਸਲ'), value: S.crop && (lang === 'en' ? S.crop : cropLocal(S.crop, lang)) },
    { label: L(lang, 'वज़न', 'Weight', 'ਵਜ਼ਨ'), value: S.kg ? S.kg + ' kg' : undefined },
    { label: L(lang, 'कहाँ से', 'From', 'ਕਿੱਥੋਂ'), value: S.from && pl(S.from, lang) },
    { label: L(lang, 'कहाँ तक', 'To', 'ਕਿੱਥੇ ਤੱਕ'), value: S.to && pl(S.to, lang) },
    { label: L(lang, 'कब / भाड़ा', 'When / fare', 'ਕਦੋਂ / ਭਾੜਾ'), value: pick ? `${pick.share ? dayW(pick.day, lang) : L(lang, 'अकेले', 'alone', 'ਇਕੱਲੇ')} · ${inr(pick.price)}` : undefined },
    { label: L(lang, 'भुगतान', 'Payment', 'ਭੁਗਤਾਨ'), value: stage === 'done' ? L(lang, 'सुरक्षित', 'Held safely', 'ਸੁਰੱਖਿਅਤ') : undefined },
  ]
  let lastChips: string[] | undefined = CH.crop
  const R = (say: string, chips?: string[], extra: Partial<Reply> = {}): Reply => { lastChips = chips; return { say, chips, slots: slots(), ...extra } }
  const yesNo = () => C(lang, ['हाँ, बुक करो', 'नहीं, बदलना है'], ['Yes, book it', 'No, change something'], ['ਹਾਂ, ਬੁੱਕ ਕਰੋ', 'ਨਹੀਂ, ਬਦਲਣਾ ਹੈ'])

  function optionsLine() {
    const perishable = !!CROPS.find((c) => c.id === S.crop)?.perishable
    qs = quotes({ kg: S.kg!, from: S.from!, to: S.to!, perishable }, waitingLoads())
    const alone = qs[0]
    const shared = qs.filter((q) => q.share)
    if (!shared.length) {
      pick = alone
      stage = 'confirm'
      return R(L(lang, `अभी आपके रास्ते पर कोई पड़ोसी नहीं जा रहा। अकेले गाड़ी का भाड़ा ${inr(alone.price)} है। `, `No neighbours are going your way right now. A vehicle alone costs ${inr(alone.price)}. `, `ਹਾਲੇ ਤੁਹਾਡੇ ਰਸਤੇ ਤੇ ਕੋਈ ਗੁਆਂਢੀ ਨਹੀਂ ਜਾ ਰਿਹਾ। ਇਕੱਲੇ ਗੱਡੀ ਦਾ ਭਾੜਾ ${inr(alone.price)} ਹੈ। `) + confirmLine(), yesNo())
    }
    const best = shared.find((q) => q.day === 1) ?? shared[0]
    const parts = shared.map((q) => L(lang, `${dayW(q.day, lang)} शेयर करके ${inr(q.price)}`, `shared ${dayW(q.day, lang)} ${inr(q.price)}`, `${dayW(q.day, lang)} ਸਾਂਝੀ ਕਰਕੇ ${inr(q.price)}`)).join(', ')
    stage = 'option'
    pick = undefined
    return R(L(lang,
      `अकेले गाड़ी ${inr(alone.price)} की है। पड़ोसियों के साथ शेयर करें तो: ${parts}। जितना इंतज़ार कर सकें, उतना सस्ता। ${dayW(best.day, lang)} शेयर करना सबसे अच्छा रहेगा। कौन सा चुनें?`,
      `A vehicle alone is ${inr(alone.price)}. Sharing with neighbours: ${parts}. The longer you can wait, the cheaper it gets. Sharing ${dayW(best.day, lang)} is the best deal. Which one?`,
      `ਇਕੱਲੇ ਗੱਡੀ ${inr(alone.price)} ਦੀ ਹੈ। ਗੁਆਂਢੀਆਂ ਨਾਲ ਸਾਂਝੀ ਕਰੋ ਤਾਂ: ${parts}। ਜਿੰਨਾ ਉਡੀਕ ਸਕੋ, ਓਨਾ ਸਸਤਾ। ${dayW(best.day, lang)} ਸਾਂਝੀ ਕਰਨਾ ਸਭ ਤੋਂ ਵਧੀਆ ਰਹੇਗਾ। ਕਿਹੜਾ ਚੁਣੀਏ?`),
      [...shared.map((q) => L(lang, `${dayW(q.day, lang)} शेयर · ${inr(q.price)}`, `Shared ${dayW(q.day, lang)} · ${inr(q.price)}`, `${dayW(q.day, lang)} ਸਾਂਝੀ · ${inr(q.price)}`)),
        L(lang, `अकेले · ${inr(alone.price)}`, `Alone · ${inr(alone.price)}`, `ਇਕੱਲੇ · ${inr(alone.price)}`)])
  }
  function confirmLine() {
    const p = pick!
    return L(lang,
      `तो: ${S.kg} किलो ${cr(S.crop!, lang)}, ${pl(S.from!, lang)} से ${pl(S.to!, lang)}, ${p.share ? `${dayW(p.day, lang)}, शेयर करके` : 'अकेले'}। भाड़ा ${inr(p.price)}, जो पक्का रहेगा, बढ़ेगा नहीं। पैसा सांझा के पास सुरक्षित रहेगा और डिलीवरी के बाद ही ड्राइवर को मिलेगा। बुक कर दूँ?`,
      `So: ${S.kg} kg of ${cr(S.crop!, lang)}, ${S.from} to ${S.to}, ${p.share ? `shared, ${dayW(p.day, lang)}` : 'alone'}. Fare ${inr(p.price)}, locked, it will not go up. The money is held safely and paid to the driver only after delivery. Shall I book it?`,
      `ਤਾਂ: ${S.kg} ਕਿੱਲੋ ${cr(S.crop!, lang)}, ${pl(S.from!, lang)} ਤੋਂ ${pl(S.to!, lang)}, ${p.share ? `${dayW(p.day, lang)}, ਸਾਂਝੀ ਕਰਕੇ` : 'ਇਕੱਲੇ'}। ਭਾੜਾ ${inr(p.price)}, ਜੋ ਪੱਕਾ ਰਹੇਗਾ, ਵਧੇਗਾ ਨਹੀਂ। ਪੈਸਾ ਸਾਂਝਾ ਕੋਲ ਸੁਰੱਖਿਅਤ ਰਹੇਗਾ ਅਤੇ ਡਿਲੀਵਰੀ ਤੋਂ ਬਾਅਦ ਹੀ ਡਰਾਈਵਰ ਨੂੰ ਮਿਲੇਗਾ। ਬੁੱਕ ਕਰ ਦਿਆਂ?`)
  }
  function next(prefix = ''): Reply {
    const k = (['crop', 'kg', 'from', 'to'] as const).find((x) => !S[x])
    if (k) { asking = k; return R(prefix + Q[k], CH[k]) }
    const r = optionsLine()
    return { ...r, say: prefix + r.say }
  }
  function ack(keys: string[]) {
    const bits: string[] = []
    if (keys.includes('crop')) bits.push(cr(S.crop!, lang))
    if (keys.includes('kg')) bits.push(S.kg + ' kg')
    if (keys.includes('from')) bits.push(L(lang, pl(S.from!, lang) + ' से', 'from ' + S.from, pl(S.from!, lang) + ' ਤੋਂ'))
    if (keys.includes('to')) bits.push(L(lang, pl(S.to!, lang) + ' तक', 'to ' + S.to, pl(S.to!, lang) + ' ਤੱਕ'))
    return bits.length ? L(lang, 'ठीक है, ', 'Got it, ', 'ਠੀਕ ਹੈ, ') + bits.join(', ') + dan(lang) : ''
  }
  function book(): Reply {
    const p = pick!
    const w = wallet(u.id)
    if (w.balance < p.price) {
      return R(L(lang,
        `आपके वॉलेट में ${inr(w.balance)} हैं, और ${inr(p.price - w.balance)} चाहिए। वॉलेट खोल रहा हूँ, पैसे जोड़कर फिर से बोलिए।`,
        `Your wallet has ${inr(w.balance)}; you need ${inr(p.price - w.balance)} more. Opening your wallet: add money and ask me again.`,
        `ਤੁਹਾਡੇ ਵਾਲਿਟ ਵਿੱਚ ${inr(w.balance)} ਹਨ, ਹੋਰ ${inr(p.price - w.balance)} ਚਾਹੀਦੇ ਹਨ। ਵਾਲਿਟ ਖੋਲ੍ਹ ਰਿਹਾ ਹਾਂ, ਪੈਸੇ ਜੋੜ ਕੇ ਮੁੜ ਬੋਲੋ।`), [], { nav: '/wallet' })
    }
    const l = postLoad({ crop: S.crop!, kg: S.kg!, from: S.from!, to: S.to!, day: p.day, share: p.share, price: p.price })
    stage = 'done'
    const t = tripById(l.tripId)!
    const n = tripLoads(t).length - 1
    const code = l.deliveryCode.split('').join(' ')
    return R(L(lang,
      `बुक हो गया! ${n ? `आपके ${n} पड़ोसियों के साथ एक ही टेम्पो में जाएगा। ` : ''}भाड़ा ${inr(l.quoted)} पक्का। अब ड्राइवर ढूँढ रहे हैं, मिलते ही बताऊँगा। आपका डिलीवरी कोड ${code} है, सामान पहुँचने पर ही ड्राइवर को बताइए।`,
      `Booked! ${n ? `It goes in one tempo with ${n} neighbour${n > 1 ? 's' : ''}. ` : ''}Fare ${inr(l.quoted)}, locked. Now finding a driver; I'll tell you as soon as one accepts. Your delivery code is ${code}. Tell it to the driver only when your goods arrive.`,
      `ਬੁੱਕ ਹੋ ਗਿਆ! ${n ? `ਤੁਹਾਡੇ ${n} ਗੁਆਂਢੀਆਂ ਨਾਲ ਇੱਕੋ ਟੈਂਪੂ ਵਿੱਚ ਜਾਵੇਗਾ। ` : ''}ਭਾੜਾ ${inr(l.quoted)} ਪੱਕਾ। ਹੁਣ ਡਰਾਈਵਰ ਲੱਭ ਰਹੇ ਹਾਂ, ਮਿਲਦੇ ਹੀ ਦੱਸਾਂਗਾ। ਤੁਹਾਡਾ ਡਿਲੀਵਰੀ ਕੋਡ ${code} ਹੈ, ਮਾਲ ਪਹੁੰਚਣ ਤੇ ਹੀ ਡਰਾਈਵਰ ਨੂੰ ਦੱਸਣਾ।`),
      CH.after, { nav: `/farmer/load/${l.id}` })
  }
  function latest() {
    return getState().loads.filter((l) => l.farmerId === u.id && l.status !== 'cancelled').sort((a, b) => b.createdAt - a.createdAt)[0]
  }
  function globals(t: string): Reply | null {
    if (has(t, W.human)) return R(L(lang, 'सांझा हेल्पलाइन से जोड़ रहा हूँ।', 'Connecting you to the Saanjha helpline.', 'ਸਾਂਝਾ ਹੈਲਪਲਾਈਨ ਨਾਲ ਜੋੜ ਰਿਹਾ ਹਾਂ।'), CH.after, { call: 'helpline' })
    if (has(t, W.wallet)) {
      const w = wallet(u.id)
      return R(L(lang, `आपके वॉलेट में ${inr(w.balance)} हैं, और ${inr(w.held)} आपके लोड के लिए सुरक्षित रखे हैं।`, `Your wallet has ${inr(w.balance)}, and ${inr(w.held)} is held safely for your loads.`, `ਤੁਹਾਡੇ ਵਾਲਿਟ ਵਿੱਚ ${inr(w.balance)} ਹਨ, ਅਤੇ ${inr(w.held)} ਤੁਹਾਡੇ ਲੋਡ ਲਈ ਸੁਰੱਖਿਅਤ ਰੱਖੇ ਹਨ।`), CH.after)
    }
    if (has(t, W.where)) {
      const l = latest()
      if (!l) return R(L(lang, 'अभी आपका कोई लोड नहीं है। नया लोड भेजना है?', "You don't have any loads yet. Want to send one?", 'ਹਾਲੇ ਤੁਹਾਡਾ ਕੋਈ ਲੋਡ ਨਹੀਂ ਹੈ। ਨਵਾਂ ਲੋਡ ਭੇਜਣਾ ਹੈ?'), CH.crop)
      const t2 = tripById(l.tripId)
      const st: Record<string, [string, string, string]> = {
        searching: ['अभी ड्राइवर ढूँढ रहे हैं। मिलते ही बताऊँगा।', "Still finding a driver. I'll tell you as soon as one accepts.", 'ਹਾਲੇ ਡਰਾਈਵਰ ਲੱਭ ਰਹੇ ਹਾਂ। ਮਿਲਦੇ ਹੀ ਦੱਸਾਂਗਾ।'],
        matched: [`${t2?.driverName} जी का टेम्पो ${t2?.vehicleNo} आपका माल उठाने आएगा।`, `${t2?.driverName}'s tempo ${t2?.vehicleNo} is coming to pick up your load.`, `${t2?.driverName} ਜੀ ਦਾ ਟੈਂਪੂ ${t2?.vehicleNo} ਤੁਹਾਡਾ ਮਾਲ ਚੁੱਕਣ ਆਵੇਗਾ।`],
        picked: ['आपका माल टेम्पो में चढ़ गया है।', 'Your goods are on board the tempo.', 'ਤੁਹਾਡਾ ਮਾਲ ਟੈਂਪੂ ਵਿੱਚ ਲੱਦ ਦਿੱਤਾ ਗਿਆ ਹੈ।'],
        in_transit: [`टेम्पो ${pl(l.to, lang)} के रास्ते में है।`, `The tempo is on the way to ${l.to}.`, `ਟੈਂਪੂ ${pl(l.to, lang)} ਦੇ ਰਸਤੇ ਵਿੱਚ ਹੈ।`],
        delivered: [`आपका माल ${pl(l.to, lang)} पहुँच गया है और ड्राइवर को पैसा दे दिया गया है।`, `Your goods reached ${l.to} and the driver has been paid.`, `ਤੁਹਾਡਾ ਮਾਲ ${pl(l.to, lang)} ਪਹੁੰਚ ਗਿਆ ਹੈ ਅਤੇ ਡਰਾਈਵਰ ਨੂੰ ਪੈਸੇ ਦੇ ਦਿੱਤੇ ਗਏ ਹਨ।`],
      }
      const m = st[l.status] ?? ['', '', '']
      return R(L(lang, m[0], m[1], m[2]), CH.after, { nav: `/farmer/load/${l.id}` })
    }
    if (has(t, W.price)) {
      const l = latest()
      const t2 = l && tripById(l.tripId)
      if (!l || !t2) return R(L(lang, 'भाड़ा वज़न और दूरी के हिसाब से सब में बँटता है। जितना ज़्यादा माल और दूरी, उतना हिस्सा।', 'The fare is split by weight and distance: more goods and more distance means a bigger share.', 'ਭਾੜਾ ਵਜ਼ਨ ਅਤੇ ਦੂਰੀ ਦੇ ਹਿਸਾਬ ਨਾਲ ਸਭ ਵਿੱਚ ਵੰਡਿਆ ਜਾਂਦਾ ਹੈ। ਜਿੰਨਾ ਵੱਧ ਮਾਲ ਅਤੇ ਦੂਰੀ, ਓਨਾ ਹਿੱਸਾ।'), CH.after)
      const n = tripLoads(t2).length
      return R(L(lang,
        `पूरी गाड़ी का भाड़ा ${inr(t2.fare)} है। ये ${n} किसानों में वज़न और दूरी के हिसाब से बँटता है। आपका हिस्सा ${inr(l.quoted)} है। हर किसान का हिसाब इसी तरीके से होता है, और किसी की निजी जानकारी दूसरों को नहीं दिखती।`,
        `The full trip costs ${inr(t2.fare)}. It's split among ${n} shippers by weight and distance. Your share is ${inr(l.quoted)}. Everyone's share is worked out the same way, and nobody sees anyone else's details.`,
        `ਪੂਰੀ ਗੱਡੀ ਦਾ ਭਾੜਾ ${inr(t2.fare)} ਹੈ। ਇਹ ${n} ਕਿਸਾਨਾਂ ਵਿੱਚ ਵਜ਼ਨ ਅਤੇ ਦੂਰੀ ਦੇ ਹਿਸਾਬ ਨਾਲ ਵੰਡਿਆ ਜਾਂਦਾ ਹੈ। ਤੁਹਾਡਾ ਹਿੱਸਾ ${inr(l.quoted)} ਹੈ। ਹਰ ਕਿਸਾਨ ਦਾ ਹਿਸਾਬ ਇਸੇ ਤਰੀਕੇ ਨਾਲ ਹੁੰਦਾ ਹੈ, ਅਤੇ ਕਿਸੇ ਦੀ ਨਿੱਜੀ ਜਾਣਕਾਰੀ ਦੂਜਿਆਂ ਨੂੰ ਨਹੀਂ ਦਿਸਦੀ।`),
        CH.after, { nav: `/farmer/load/${l.id}` })
    }
    if (has(t, W.newl)) {
      S = { from: home() }; pick = undefined; stage = 'collect'
      return next(L(lang, 'ठीक है, नया लोड। ', 'Sure, a new load. ', 'ਠੀਕ ਹੈ, ਨਵਾਂ ਲੋਡ। '))
    }
    if (has(t, W.cancel)) {
      const l = latest()
      return R(L(lang, 'लोड रद्द करने के लिए उसका पेज खोल रहा हूँ। पिकअप से पहले रद्द करने पर पूरा पैसा वापस मिलेगा।', 'Opening your load so you can cancel it. Cancelling before pickup gives you a full refund.', 'ਲੋਡ ਰੱਦ ਕਰਨ ਲਈ ਉਸਦਾ ਪੰਨਾ ਖੋਲ੍ਹ ਰਿਹਾ ਹਾਂ। ਪਿਕਅੱਪ ਤੋਂ ਪਹਿਲਾਂ ਰੱਦ ਕਰਨ ਤੇ ਪੂਰੇ ਪੈਸੇ ਵਾਪਸ ਮਿਲਣਗੇ।'), CH.after, { nav: l ? `/farmer/load/${l.id}` : '/farmer/loads' })
    }
    return null
  }
  const sorry = () => L(lang, 'माफ़ कीजिए, समझ नहीं आया। ', "Sorry, I didn't catch that. ", 'ਮਾਫ਼ ਕਰਨਾ, ਸਮਝ ਨਹੀਂ ਆਇਆ। ')

  /* ---- AI (Lyzr) path ---- */
  type K = 'crop' | 'kg' | 'from' | 'to'
  function fieldsFrom(d: AIResult) {
    const f: { crop?: string; kg?: number; from?: string; to?: string } = {}
    if (d.crop && VALID.crop.has(d.crop)) f.crop = d.crop
    if (typeof d.kg === 'number' && d.kg >= 20 && d.kg <= 3500) f.kg = Math.round(d.kg)
    if (d.from && VALID.from.has(d.from)) f.from = d.from
    if (d.to && VALID.to.has(d.to)) f.to = d.to
    return f
  }
  function choose(d: AIResult): Quote | undefined {
    const share = qs.filter((q) => q.share)
    if (d.share === false) return qs[0]
    if (d.day != null) return share.find((q) => q.day === d.day) ?? (d.share !== true && d.day === 0 ? qs[0] : undefined)
    if (d.share === true) return share.find((q) => q.day === 1) ?? share[0]
    return undefined
  }
  const GLOBAL_WORD: Partial<Record<Intent, string>> = { where: 'where', price: 'hisab', wallet: 'wallet', human: 'helpline', new_load: 'new load', cancel: 'cancel' }
  function handleAI(d: AIResult): Reply | null {
    if (d.intent === 'question' && d.answer) return R(d.answer, lastChips)
    const g = GLOBAL_WORD[d.intent]
    if (g) return globals(g)
    // new or changed load details (ignore values the AI merely echoed back)
    const f = fieldsFrom(d)
    const keys = (Object.keys(f) as K[]).filter((k) => f[k] !== S[k])
    const tooBig = typeof d.kg === 'number' && d.kg > 3500
    if (keys.length || (tooBig && stage !== 'done')) {
      if (stage === 'done') { if (d.intent !== 'load') return null; S = { from: home() } }
      Object.assign(S, Object.fromEntries(keys.map((k) => [k, f[k]])))
      if (tooBig) S.kg = undefined
      stage = 'collect'; pick = undefined
      const pre = (tooBig ? L(lang, 'एक लोड में ज़्यादा से ज़्यादा 35 क्विंटल जा सकता है, ज़्यादा हो तो दो लोड बनाइए। ', 'One load can be at most 35 quintals; for more, book two loads. ', 'ਇੱਕ ਲੋਡ ਵਿੱਚ ਵੱਧ ਤੋਂ ਵੱਧ 35 ਕੁਇੰਟਲ ਜਾ ਸਕਦਾ ਹੈ, ਵੱਧ ਹੋਵੇ ਤਾਂ ਦੋ ਲੋਡ ਬਣਾਓ। ') : '') + ack(keys)
      const r = next(pre)
      if ((stage as string) === 'option' && (d.day != null || d.share != null)) {
        const p = choose(d)
        if (p) { pick = p; stage = 'confirm'; return R(pre + confirmLine(), yesNo()) }
      }
      return r
    }
    if (stage === 'option' && (d.intent === 'choose' || d.intent === 'yes' || d.day != null || d.share != null)) {
      const share = qs.filter((q) => q.share)
      const p = choose(d) ?? (d.intent === 'yes' ? share.find((q) => q.day === 1) ?? share[0] ?? qs[0] : undefined)
      if (p) { pick = p; stage = 'confirm'; return R(confirmLine(), yesNo()) }
    }
    if (stage === 'confirm') {
      if (d.intent === 'choose' && (d.day != null || d.share != null)) { const p = choose(d); if (p) { pick = p; return R(confirmLine(), yesNo()) } }
      if (d.intent === 'yes') return book()
      if (d.intent === 'no' && qs.some((q) => q.share)) return optionsLine()
    }
    return null
  }
  const brief = (q: Quote) => ({ day: q.day, shared: q.share, price: q.price })
  return {
    handleAI,
    state: () => ({ stage, asking, known: S, options: stage === 'option' || stage === 'confirm' ? qs.map(brief) : undefined, picked: pick ? brief(pick) : undefined }),
    demo: {
      hi: ['मुझे 4 क्विंटल गेहूं भेजना है', 'खेड़ी से खन्ना मंडी', 'कल शेयर', 'हाँ बुक करो', 'मेरा भाड़ा कैसे बना?'],
      en: ['I want to send 4 quintals of wheat', 'From Kheri to Khanna mandi', 'Shared tomorrow', 'Yes, book it', 'How was my price set?'],
      pa: ['ਮੈਂ 4 ਕੁਇੰਟਲ ਕਣਕ ਭੇਜਣੀ ਹੈ', 'ਖੇੜੀ ਤੋਂ ਖੰਨਾ ਮੰਡੀ', 'ਕੱਲ੍ਹ ਸਾਂਝੀ', 'ਹਾਂ ਬੁੱਕ ਕਰੋ', 'ਮੇਰਾ ਭਾੜਾ ਕਿਵੇਂ ਬਣਿਆ?'],
    },
    start: () => R(L(lang,
      `सत श्री अकाल ${u.name.split(' ')[0]} जी! मैं सांझा साथी हूँ। बताइए क्या भेजना है? एक साथ भी बोल सकते हैं, जैसे: चार क्विंटल गेहूं, खेड़ी से खन्ना।`,
      `Sat Sri Akal ${u.name.split(' ')[0]} ji! I'm Saanjha Saathi. Tell me what you want to send. You can say it all at once, like: 4 quintals of wheat, Kheri to Khanna.`,
      `ਸਤ ਸ੍ਰੀ ਅਕਾਲ ${u.name.split(' ')[0]} ਜੀ! ਮੈਂ ਸਾਂਝਾ ਸਾਥੀ ਹਾਂ। ਦੱਸੋ ਕੀ ਭੇਜਣਾ ਹੈ? ਇੱਕੋ ਵਾਰ ਵੀ ਬੋਲ ਸਕਦੇ ਹੋ, ਜਿਵੇਂ: ਚਾਰ ਕੁਇੰਟਲ ਕਣਕ, ਖੇੜੀ ਤੋਂ ਖੰਨਾ।`), CH.crop),
    handle(raw) {
      const t = norm(raw)
      if (stage === 'done') return globals(t) ?? R(L(lang, 'मैं गाड़ी की जगह, भाड़े का हिसाब, वॉलेट, या नया लोड भेजने में मदद कर सकता हूँ।', 'I can tell you where your tempo is, explain your fare, check your wallet, or book a new load.', 'ਮੈਂ ਗੱਡੀ ਦੀ ਥਾਂ, ਭਾੜੇ ਦਾ ਹਿਸਾਬ, ਵਾਲਿਟ, ਜਾਂ ਨਵਾਂ ਲੋਡ ਭੇਜਣ ਵਿੱਚ ਮਦਦ ਕਰ ਸਕਦਾ ਹਾਂ।'), CH.after)
      if (stage === 'confirm') {
        if (has(t, NO)) { stage = 'collect'; pick = undefined; S = { ...S, to: undefined }; asking = 'to'; return R(L(lang, 'ठीक है, फिर से बताइए कहाँ भेजना है?', 'Okay, tell me again where it should go.', 'ਠੀਕ ਹੈ, ਫਿਰ ਦੱਸੋ ਕਿੱਥੇ ਭੇਜਣਾ ਹੈ?'), CH.to) }
        if (has(t, YES)) return book()
      }
      if (stage === 'option') {
        const share = qs.filter((q) => q.share)
        const g = parseLoad(t)
        if (has(t, W.alone)) pick = qs[0]
        else if (g.day !== undefined) pick = share.find((q) => q.day === g.day) ?? (g.day === 0 && !share.some((q) => q.day === 0) ? qs[0] : undefined)
        else if (has(t, YES) || has(t, W.share)) pick = share.find((q) => q.day === 1) ?? share[0]
        if (pick) { stage = 'confirm'; return R(confirmLine(), yesNo()) }
        const gl = globals(t); if (gl) return gl
        return R(L(lang, 'आज, कल, परसों शेयर करना है, या अकेले?', 'Shared today, tomorrow, day after, or alone?', 'ਅੱਜ, ਕੱਲ੍ਹ, ਪਰਸੋਂ ਸਾਂਝੀ ਕਰਨੀ ਹੈ, ਜਾਂ ਇਕੱਲੇ?'),
          C(lang, ['कल शेयर', 'आज शेयर', 'अकेले'], ['Shared tomorrow', 'Shared today', 'Alone'], ['ਕੱਲ੍ਹ ਸਾਂਝੀ', 'ਅੱਜ ਸਾਂਝੀ', 'ਇਕੱਲੇ']))
      }
      const g = parseLoad(t, asking === 'kg')
      if (asking === 'from' && !g.from && g.to === 'Samrala Mandi') { g.from = 'Samrala'; delete g.to }
      const keys = (Object.keys(g) as (keyof typeof g)[]).filter((k) => k !== 'day')
      if (keys.length) {
        Object.assign(S, Object.fromEntries(keys.map((k) => [k, g[k]])))
        return next(ack(keys))
      }
      const gl = globals(t); if (gl) return gl
      return R(sorry() + Q[asking], CH[asking])
    },
  }
}

/* ---------------- Driver ---------------- */
export function driverAgent(lang: Lang): Agent {
  const u0 = me()!
  const CH = {
    offer: C(lang, ['हाँ, ले लो', 'नहीं, छोड़ो', 'फिर से बोलो'], ['Yes, take it', 'No, skip', 'Say again'], ['ਹਾਂ, ਲੈ ਲਓ', 'ਨਹੀਂ, ਛੱਡੋ', 'ਮੁੜ ਦੱਸੋ']),
    done: C(lang, ['इस हफ़्ते कितना कमाया?', 'मेरा रूट बताओ', 'ऑफ़लाइन कर दो', 'इंसान से बात कराओ'],
      ['How much did I earn this week?', 'My route', 'Go offline', 'Talk to a person'],
      ['ਇਸ ਹਫ਼ਤੇ ਕਿੰਨੀ ਕਮਾਈ ਹੋਈ?', 'ਮੇਰਾ ਰੂਟ ਦੱਸੋ', 'ਆਫ਼ਲਾਈਨ ਕਰ ਦਿਓ', 'ਕਿਸੇ ਬੰਦੇ ਨਾਲ ਗੱਲ ਕਰਾਓ']),
    goOnline: C(lang, ['ऑनलाइन कर दो'], ['Go online'], ['ਔਨਲਾਈਨ ਕਰ ਦਿਓ']),
  }
  const online = () => me()?.online !== false
  const current = () => (online() ? offersFor(u0.id)[0] : undefined)
  function describe(): string {
    const t = current()
    if (!t) return ''
    const ls = tripLoads(t)
    const stops = [...new Set(ls.map((l) => l.from))]
    const crop = ls[0]?.crop ?? 'Other'
    return L(lang,
      `${ls.length > 1 ? `शेयर्ड ट्रिप, ${ls.length} किसान` : 'एक किसान'}: ${tripKg(t)} किलो ${cr(crop, lang)}, ${stops.map((s) => pl(s, lang)).join(', ')} से ${pl(t.to, lang)}, ${dayW(t.day, lang)}। ${t.km} किलोमीटर, कमाई ${inr(t.fare)}। लेना है?`,
      `${ls.length > 1 ? `Shared trip, ${ls.length} farmers` : 'Single load'}: ${tripKg(t)} kg of ${cr(crop, lang)}, ${stops.join(', ')} to ${t.to}, ${dayW(t.day, lang)}. ${t.km} km, you earn ${inr(t.fare)}. Want it?`,
      `${ls.length > 1 ? `ਸਾਂਝੀ ਟ੍ਰਿਪ, ${ls.length} ਕਿਸਾਨ` : 'ਇੱਕ ਕਿਸਾਨ'}: ${tripKg(t)} ਕਿੱਲੋ ${cr(crop, lang)}, ${stops.map((s) => pl(s, lang)).join(', ')} ਤੋਂ ${pl(t.to, lang)}, ${dayW(t.day, lang)}। ${t.km} ਕਿਲੋਮੀਟਰ, ਕਮਾਈ ${inr(t.fare)}। ਲੈਣੀ ਹੈ?`)
  }
  function summary() {
    const active = getState().trips.find((t) => t.driverId === u0.id && ['accepted', 'picking', 'in_transit'].includes(t.status))
    if (!active) return L(lang, 'अभी कोई नया काम नहीं है। नया काम आते ही बताऊँगा।', "No new trips right now. I'll tell you as soon as one comes in.", 'ਹਾਲੇ ਕੋਈ ਨਵਾਂ ਕੰਮ ਨਹੀਂ ਹੈ। ਨਵਾਂ ਕੰਮ ਆਉਂਦੇ ਹੀ ਦੱਸਾਂਗਾ।')
    return L(lang, `आपकी अगली ट्रिप: ${tripRoute(active)}। कमाई ${inr(active.fare)}। कुछ और पूछना है?`, `Your next trip: ${tripRoute(active)}. Earnings ${inr(active.fare)}. Anything else?`, `ਤੁਹਾਡੀ ਅਗਲੀ ਟ੍ਰਿਪ: ${tripRoute(active)}। ਕਮਾਈ ${inr(active.fare)}। ਹੋਰ ਕੁਝ ਪੁੱਛਣਾ ਹੈ?`)
  }
  function nextOffer(prefix = ''): Reply {
    if (current()) return { say: prefix + describe(), chips: CH.offer, nav: '/driver' }
    return { say: prefix + summary(), chips: CH.done }
  }
  const offlineMsg = () => ({ say: L(lang, 'आप अभी ऑफ़लाइन हैं। काम लेने के लिए बोलिए, ऑनलाइन कर दो।', 'You are offline. Say "go online" to get trips.', 'ਤੁਸੀਂ ਹਾਲੇ ਆਫ਼ਲਾਈਨ ਹੋ। ਕੰਮ ਲੈਣ ਲਈ ਬੋਲੋ, ਔਨਲਾਈਨ ਕਰ ਦਿਓ।'), chips: CH.goOnline })
  function globals(t: string): Reply | null {
    if (has(t, W.earn)) {
      const week = (getState().pastTrips[u0.id] ?? []).filter((p) => Date.now() - p.at < 7 * 864e5)
      const sum = week.reduce((a, p) => a + p.pay, 0)
      const bal = inr(wallet(u0.id).balance)
      return { say: L(lang, `इस हफ़्ते आपने ${week.length} ट्रिप में ${inr(sum)} कमाए। वॉलेट में ${bal} हैं, कभी भी UPI में निकाल सकते हैं।`, `This week you did ${week.length} trips and earned ${inr(sum)}. Your wallet has ${bal}; withdraw to UPI any time.`, `ਇਸ ਹਫ਼ਤੇ ਤੁਸੀਂ ${week.length} ਟ੍ਰਿਪਾਂ ਵਿੱਚ ${inr(sum)} ਕਮਾਏ। ਵਾਲਿਟ ਵਿੱਚ ${bal} ਹਨ, ਕਦੇ ਵੀ UPI ਵਿੱਚ ਕਢਵਾ ਸਕਦੇ ਹੋ।`), chips: CH.done, nav: '/driver/earnings' }
    }
    if (has(t, W.offline)) { updateMe({ online: false }); return { say: L(lang, 'आपको ऑफ़लाइन कर दिया। अब नया काम नहीं आएगा। जब चाहें बोलिए, ऑनलाइन कर दो।', 'You are offline now. No new trips will come. Say "go online" whenever you want.', 'ਤੁਹਾਨੂੰ ਆਫ਼ਲਾਈਨ ਕਰ ਦਿੱਤਾ। ਹੁਣ ਨਵਾਂ ਕੰਮ ਨਹੀਂ ਆਵੇਗਾ। ਜਦੋਂ ਚਾਹੋ ਬੋਲੋ, ਔਨਲਾਈਨ ਕਰ ਦਿਓ।'), chips: CH.goOnline } }
    if (has(t, W.online)) { updateMe({ online: true }); return nextOffer(L(lang, 'आप फिर से ऑनलाइन हैं। ', "You're back online. ", 'ਤੁਸੀਂ ਮੁੜ ਔਨਲਾਈਨ ਹੋ। ')) }
    if (has(t, W.route)) return { say: summary(), chips: CH.done, nav: '/driver/active' }
    if (has(t, W.human)) return { say: L(lang, 'सांझा हेल्पलाइन से जोड़ रहा हूँ।', 'Connecting you to the Saanjha helpline.', 'ਸਾਂਝਾ ਹੈਲਪਲਾਈਨ ਨਾਲ ਜੋੜ ਰਿਹਾ ਹਾਂ।'), chips: CH.done, call: 'helpline' }
    if (has(t, W.offer)) return online() ? nextOffer() : offlineMsg()
    return null
  }
  const DRIVER_WORD: Partial<Record<Intent, string>> = { yes: 'yes', no: 'no', repeat: 'again', earnings: 'kamai', route: 'route', offline: 'offline', online: 'online', offers: 'kaam', human: 'helpline' }
  const api: Agent = {
    handleAI(d) {
      if (d.intent === 'question' && d.answer) return { say: d.answer, chips: current() ? CH.offer : online() ? CH.done : CH.goOnline }
      const w = DRIVER_WORD[d.intent]
      return w ? api.handle(w) : null
    },
    state: () => {
      const o = current()
      return { online: online(), offer: o ? { to: o.to, kg: tripKg(o), fare: o.fare, day: o.day, farmers: tripLoads(o).length } : null }
    },
    demo: {
      hi: ['हाँ ले लो', 'नहीं, छोड़ो', 'इस हफ़्ते कितना कमाया?'],
      en: ['Yes, take it', 'No, skip', 'How much did I earn this week?'],
      pa: ['ਹਾਂ ਲੈ ਲਓ', 'ਨਹੀਂ, ਛੱਡੋ', 'ਇਸ ਹਫ਼ਤੇ ਕਿੰਨੀ ਕਮਾਈ ਹੋਈ?'],
    },
    start() {
      if (!online()) return offlineMsg()
      const n = offersFor(u0.id).length
      const name = u0.name.split(' ')[0]
      return nextOffer(L(lang, `सत श्री अकाल ${name} जी! आपके लिए ${n} काम हैं। `, `Sat Sri Akal ${name} ji! You have ${n} trip${n === 1 ? '' : 's'} available. `, `ਸਤ ਸ੍ਰੀ ਅਕਾਲ ${name} ਜੀ! ਤੁਹਾਡੇ ਲਈ ${n} ਕੰਮ ਹਨ। `))
    },
    handle(raw) {
      const t = norm(raw)
      const o = current()
      if (o) {
        if (has(t, W.again)) return { say: describe(), chips: CH.offer }
        if (has(t, NO)) { skipTrip(o.id); return nextOffer(L(lang, 'ठीक है, छोड़ दिया। किसी और ड्राइवर को भेज देंगे। ', "Okay, skipped. We'll offer it to another driver. ", 'ਠੀਕ ਹੈ, ਛੱਡ ਦਿੱਤਾ। ਕਿਸੇ ਹੋਰ ਡਰਾਈਵਰ ਨੂੰ ਭੇਜ ਦਿਆਂਗੇ। ')) }
        if (has(t, YES)) {
          try { acceptTrip(o.id) } catch (e: any) { return { say: e.message, chips: CH.done } }
          return { say: L(lang, 'बढ़िया, ले लिया! किसानों को बता दिया। ', 'Great, accepted! The farmers have been told. ', 'ਵਧੀਆ, ਲੈ ਲਈ! ਕਿਸਾਨਾਂ ਨੂੰ ਦੱਸ ਦਿੱਤਾ। ') + summary(), chips: CH.done, nav: `/driver/trip/${o.id}` }
        }
      }
      return globals(t) ?? {
        say: L(lang, 'माफ़ कीजिए, समझ नहीं आया। ', "Sorry, I didn't catch that. ", 'ਮਾਫ਼ ਕਰਨਾ, ਸਮਝ ਨਹੀਂ ਆਇਆ। ') + (o
          ? L(lang, 'ये काम लेना है? हाँ या नहीं बोलिए।', 'Do you want this trip? Say yes or no.', 'ਇਹ ਕੰਮ ਲੈਣਾ ਹੈ? ਹਾਂ ਜਾਂ ਨਹੀਂ ਬੋਲੋ।')
          : L(lang, 'आप कमाई, रूट या ऑफ़लाइन होने के बारे में पूछ सकते हैं।', 'You can ask about earnings, your route, or going offline.', 'ਤੁਸੀਂ ਕਮਾਈ, ਰੂਟ ਜਾਂ ਆਫ਼ਲਾਈਨ ਹੋਣ ਬਾਰੇ ਪੁੱਛ ਸਕਦੇ ਹੋ।')),
        chips: o ? CH.offer : online() ? CH.done : CH.goOnline,
      }
    },
  }
  return api
}
