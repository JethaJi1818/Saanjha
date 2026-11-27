import { CROPS, HINDI, cropHi } from '../data/geo'
import { quotes, type Quote } from '../data/pricing'
import { acceptTrip, getState, me, offersFor, postLoad, skipTrip, tripById, tripKg, tripLoads, updateMe, wallet, waitingLoads, tripRoute } from '../data/store'
import { inr } from '../lib'
import { has, NO, norm, parseLoad, YES } from './parse'

export type Lang = 'hi' | 'en'
export interface Reply { say: string; chips?: string[]; nav?: string; call?: 'helpline'; slots?: { label: string; value?: string }[] }
export interface Agent { start(): Reply; handle(raw: string): Reply; demo: Record<Lang, string[]> }

const L = (lang: Lang, hi: string, en: string) => (lang === 'hi' ? hi : en)
const pl = (p: string, lang: Lang) => (lang === 'hi' ? HINDI[p] ?? p : p)
const dayW = (d: number, lang: Lang) => (lang === 'hi' ? ['आज', 'कल', 'परसों'][d] : ['today', 'tomorrow', 'day after tomorrow'][d])

/* ---------------- Farmer ---------------- */
export function farmerAgent(lang: Lang): Agent {
  const u = me()!
  let S: { crop?: string; kg?: number; from?: string; to?: string } = { from: u.village && u.village !== 'Samrala' ? u.village : undefined }
  let stage: 'collect' | 'option' | 'confirm' | 'done' = 'collect'
  let asking: 'crop' | 'kg' | 'from' | 'to' = 'crop'
  let qs: Quote[] = []
  let pick: Quote | undefined
  let lastLoadId: string | undefined

  const Q = {
    crop: L(lang, 'आप क्या भेजना चाहते हैं? गेहूं, धान, आलू या सब्ज़ी?', 'What do you want to send? Wheat, paddy, potato or vegetables?'),
    kg: L(lang, 'कितना वज़न है? किलो या क्विंटल में बताइए।', 'How much does it weigh? Kilos or quintals is fine.'),
    from: L(lang, 'माल किस गाँव से उठाना है?', 'Which village should we pick it up from?'),
    to: L(lang, 'कहाँ पहुँचाना है? खन्ना, समराला, लुधियाना या जगराओं मंडी?', 'Where should it go? Khanna, Samrala, Ludhiana or Jagraon mandi?'),
  }
  const CH = {
    crop: lang === 'hi' ? ['गेहूं', 'धान', 'आलू', 'सब्ज़ी'] : ['Wheat', 'Paddy', 'Potato', 'Vegetables'],
    kg: lang === 'hi' ? ['4 क्विंटल', '600 किलो', '10 क्विंटल'] : ['4 quintals', '600 kg', '10 quintals'],
    from: lang === 'hi' ? ['खेड़ी', 'भगवानपुरा', 'रामपुर', 'माछीवाड़ा'] : ['Kheri', 'Bhagwanpura', 'Rampur', 'Machhiwara'],
    to: lang === 'hi' ? ['खन्ना मंडी', 'समराला मंडी', 'लुधियाना मंडी', 'जगराओं मंडी'] : ['Khanna mandi', 'Samrala mandi', 'Ludhiana mandi', 'Jagraon mandi'],
    after: lang === 'hi' ? ['गाड़ी कहाँ है?', 'भाड़ा कैसे बना?', 'वॉलेट में कितने पैसे?', 'इंसान से बात कराओ', 'नया लोड'] : ['Where is my tempo?', 'How was my price set?', 'Wallet balance?', 'Talk to a person', 'New load'],
  }
  const slots = () => [
    { label: L(lang, 'फसल', 'Crop'), value: S.crop && (lang === 'hi' ? cropHi(S.crop) : S.crop) },
    { label: L(lang, 'वज़न', 'Weight'), value: S.kg ? S.kg + ' kg' : undefined },
    { label: L(lang, 'कहाँ से', 'From'), value: S.from && pl(S.from, lang) },
    { label: L(lang, 'कहाँ तक', 'To'), value: S.to && pl(S.to, lang) },
    { label: L(lang, 'कब / भाड़ा', 'When / fare'), value: pick ? `${pick.share ? dayW(pick.day, lang) : L(lang, 'अकेले', 'alone')} · ${inr(pick.price)}` : undefined },
    { label: L(lang, 'भुगतान', 'Payment'), value: stage === 'done' ? L(lang, 'सुरक्षित', 'Held safely') : undefined },
  ]
  const R = (say: string, chips?: string[], extra: Partial<Reply> = {}): Reply => ({ say, chips, slots: slots(), ...extra })

  function optionsLine() {
    const perishable = !!CROPS.find((c) => c.id === S.crop)?.perishable
    qs = quotes({ kg: S.kg!, from: S.from!, to: S.to!, perishable }, waitingLoads())
    const alone = qs[0]
    const shared = qs.filter((q) => q.share)
    if (!shared.length) {
      pick = alone
      stage = 'confirm'
      return R(L(lang, `अभी आपके रास्ते पर कोई पड़ोसी नहीं है। अकेले गाड़ी का भाड़ा ${inr(alone.price)} है। `, `No neighbours are going your way right now. A vehicle alone costs ${inr(alone.price)}. `) + confirmLine(), yesNo())
    }
    const best = shared.find((q) => q.day === 1) ?? shared[0]
    const parts = shared.map((q) => L(lang, `${dayW(q.day, 'hi')} शेयर करके ${inr(q.price)}`, `shared ${dayW(q.day, 'en')} ${inr(q.price)}`)).join(', ')
    stage = 'option'
    pick = undefined
    return R(L(lang, `अकेले गाड़ी ${inr(alone.price)} की है। पड़ोसियों के साथ शेयर करें तो: ${parts}। जितना इंतज़ार कर सकें, उतना सस्ता। ${dayW(best.day, 'hi')} शेयर करना सबसे अच्छा रहेगा। कौन सा चुनें?`,
      `A vehicle alone is ${inr(alone.price)}. Sharing with neighbours: ${parts}. The longer you can wait, the cheaper it gets. Sharing ${dayW(best.day, 'en')} is the best deal. Which one?`),
      [...shared.map((q) => L(lang, `${dayW(q.day, 'hi')} शेयर · ${inr(q.price)}`, `Shared ${dayW(q.day, 'en')} · ${inr(q.price)}`)), L(lang, `अकेले · ${inr(alone.price)}`, `Alone · ${inr(alone.price)}`)])
  }
  const yesNo = () => (lang === 'hi' ? ['हाँ, बुक करो', 'नहीं, बदलना है'] : ['Yes, book it', 'No, change something'])
  function confirmLine() {
    const p = pick!
    return L(lang,
      `तो: ${S.kg} किलो ${cropHi(S.crop!)}, ${pl(S.from!, 'hi')} से ${pl(S.to!, 'hi')}, ${p.share ? `${dayW(p.day, 'hi')}, शेयर करके` : 'अकेले'}। भाड़ा ${inr(p.price)}, जो पक्का रहेगा, बढ़ेगा नहीं। पैसा सांझा के पास सुरक्षित रहेगा और डिलीवरी के बाद ही ड्राइवर को मिलेगा। बुक कर दूँ?`,
      `So: ${S.kg} kg of ${S.crop!.toLowerCase()}, ${S.from} to ${S.to}, ${p.share ? `shared, ${dayW(p.day, 'en')}` : 'alone'}. Fare ${inr(p.price)}, locked, it will not go up. The money is held safely and paid to the driver only after delivery. Shall I book it?`)
  }
  function next(prefix = ''): Reply {
    const k = (['crop', 'kg', 'from', 'to'] as const).find((x) => !S[x])
    if (k) { asking = k; return R(prefix + Q[k], CH[k]) }
    const r = optionsLine()
    return { ...r, say: prefix + r.say }
  }
  function ack(keys: string[]) {
    const bits: string[] = []
    if (keys.includes('crop')) bits.push(lang === 'hi' ? cropHi(S.crop!) : S.crop!.toLowerCase())
    if (keys.includes('kg')) bits.push(S.kg + ' kg')
    if (keys.includes('from')) bits.push(L(lang, pl(S.from!, 'hi') + ' से', 'from ' + S.from))
    if (keys.includes('to')) bits.push(L(lang, pl(S.to!, 'hi') + ' तक', 'to ' + S.to))
    return bits.length ? L(lang, 'ठीक है, ', 'Got it, ') + bits.join(', ') + (lang === 'hi' ? '। ' : '. ') : ''
  }
  function book(): Reply {
    const p = pick!
    const w = wallet(u.id)
    if (w.balance < p.price) {
      return R(L(lang, `आपके वॉलेट में ${inr(w.balance)} हैं, और ${inr(p.price - w.balance)} चाहिए। वॉलेट खोल रहा हूँ, पैसे जोड़कर फिर से बोलिए।`, `Your wallet has ${inr(w.balance)}; you need ${inr(p.price - w.balance)} more. Opening your wallet: add money and ask me again.`), [], { nav: '/wallet' })
    }
    const l = postLoad({ crop: S.crop!, kg: S.kg!, from: S.from!, to: S.to!, day: p.day, share: p.share, price: p.price })
    lastLoadId = l.id
    stage = 'done'
    const t = tripById(l.tripId)!
    const n = tripLoads(t).length - 1
    return R(L(lang,
      `बुक हो गया! ${n ? `आपके ${n} पड़ोसियों के साथ एक ही टेम्पो में जाएगा। ` : ''}भाड़ा ${inr(l.quoted)} पक्का। अब ड्राइवर ढूँढ रहे हैं, मिलते ही बताऊँगा। आपका डिलीवरी कोड ${l.deliveryCode.split('').join(' ')} है, सामान पहुँचने पर ही ड्राइवर को बताइए।`,
      `Booked! ${n ? `It goes in one tempo with ${n} neighbour${n > 1 ? 's' : ''}. ` : ''}Fare ${inr(l.quoted)}, locked. Now finding a driver; I'll tell you as soon as one accepts. Your delivery code is ${l.deliveryCode.split('').join(' ')}. Tell it to the driver only when your goods arrive.`),
      CH.after, { nav: `/farmer/load/${l.id}` })
  }
  function latest() {
    const s = getState()
    return s.loads.filter((l) => l.farmerId === u.id && l.status !== 'cancelled').sort((a, b) => b.createdAt - a.createdAt)[0]
  }
  function globals(t: string): Reply | null {
    if (has(t, ['insaan', 'human', 'helpline', 'person', 'इंसान', 'हेल्पलाइन', 'बात करा', 'call'])) return R(L(lang, 'सांझा हेल्पलाइन से जोड़ रहा हूँ।', 'Connecting you to the Saanjha helpline.'), CH.after, { call: 'helpline' })
    if (has(t, ['wallet', 'balance', 'paise', 'paisa', 'वॉलेट', 'पैसे', 'बैलेंस'])) {
      const w = wallet(u.id)
      return R(L(lang, `आपके वॉलेट में ${inr(w.balance)} हैं, और ${inr(w.held)} आपके लोड के लिए सुरक्षित रखे हैं।`, `Your wallet has ${inr(w.balance)}, and ${inr(w.held)} is held safely for your loads.`), CH.after)
    }
    if (has(t, ['kahan', 'kidhar', 'where', 'status', 'track', 'कहाँ', 'कहां', 'किधर', 'पहुंच', 'पहुँच'])) {
      const l = latest()
      if (!l) return R(L(lang, 'अभी आपका कोई लोड नहीं है। नया लोड भेजना है?', "You don't have any loads yet. Want to send one?"), CH.crop)
      const t = tripById(l.tripId)
      const st: Record<string, [string, string]> = {
        searching: ['अभी ड्राइवर ढूँढ रहे हैं। मिलते ही बताऊँगा।', "Still finding a driver. I'll tell you as soon as one accepts."],
        matched: [`${t?.driverName} जी का टेम्पो ${t?.vehicleNo} आपका माल उठाने आएगा।`, `${t?.driverName}'s tempo ${t?.vehicleNo} is coming to pick up your load.`],
        picked: ['आपका माल टेम्पो में चढ़ गया है, बाकी पड़ोसियों का माल उठा रहे हैं।', 'Your goods are on board; the tempo is collecting the neighbours’ loads.'],
        in_transit: [`टेम्पो ${pl(l.to, 'hi')} के रास्ते में है।`, `The tempo is on the way to ${l.to}.`],
        delivered: [`आपका माल ${pl(l.to, 'hi')} पहुँच गया है और ड्राइवर को पैसा दे दिया गया है।`, `Your goods reached ${l.to} and the driver has been paid.`],
      }
      return R(L(lang, st[l.status]?.[0] ?? '', st[l.status]?.[1] ?? ''), CH.after, { nav: `/farmer/load/${l.id}` })
    }
    if (has(t, ['kaise', 'why', 'kyun', 'kyon', 'hisab', 'hisaab', 'split', 'कैसे', 'क्यों', 'हिसाब', 'price'])) {
      const l = latest()
      const t2 = l && tripById(l.tripId)
      if (!l || !t2) return R(L(lang, 'भाड़ा वज़न और दूरी के हिसाब से सब में बँटता है। जितना ज़्यादा माल और दूरी, उतना हिस्सा।', 'The fare is split by weight and distance: more goods and more distance means a bigger share.'), CH.after)
      return R(L(lang, `पूरी गाड़ी का भाड़ा ${inr(t2.fare)} है। ये ${tripLoads(t2).length} किसानों में वज़न और दूरी के हिसाब से बँटता है। आपका हिस्सा ${inr(l.quoted)} है। यही हिसाब सबको दिखता है, कोई छुपा चार्ज नहीं।`,
        `The full trip costs ${inr(t2.fare)}. It's split among ${tripLoads(t2).length} shippers by weight and distance. Your share is ${inr(l.quoted)}. Everyone sees the same breakdown, no hidden charges.`), CH.after, { nav: `/farmer/load/${l.id}` })
    }
    if (has(t, ['new load', 'naya', 'another', 'नया', 'दूसरा लोड'])) {
      S = { from: u.village && u.village !== 'Samrala' ? u.village : undefined }; pick = undefined; stage = 'collect'
      return next(L(lang, 'ठीक है, नया लोड। ', 'Sure, a new load. '))
    }
    if (has(t, ['cancel', 'रद्द', 'कैंसल'])) {
      const l = latest()
      return R(L(lang, 'लोड रद्द करने के लिए उसका पेज खोल रहा हूँ। पिकअप से पहले रद्द करने पर पूरा पैसा वापस मिलेगा।', "Opening your load so you can cancel it. Cancelling before pickup gives you a full refund."), CH.after, { nav: l ? `/farmer/load/${l.id}` : '/farmer/loads' })
    }
    return null
  }
  return {
    demo: {
      hi: ['मुझे 4 क्विंटल गेहूं भेजना है', 'खेड़ी से खन्ना मंडी', 'कल शेयर', 'हाँ बुक करो', 'मेरा भाड़ा कैसे बना?'],
      en: ['I want to send 4 quintals of wheat', 'From Kheri to Khanna mandi', 'Shared tomorrow', 'Yes, book it', 'How was my price set?'],
    },
    start: () => R(L(lang, `सत श्री अकाल ${u.name.split(' ')[0]} जी! मैं सांझा साथी हूँ। बताइए क्या भेजना है? एक साथ भी बोल सकते हैं, जैसे: चार क्विंटल गेहूं, खेड़ी से खन्ना।`,
      `Sat Sri Akal ${u.name.split(' ')[0]} ji! I'm Saanjha Saathi. Tell me what you want to send. You can say it all at once, like: 4 quintals of wheat, Kheri to Khanna.`), CH.crop),
    handle(raw) {
      const t = norm(raw)
      if (stage === 'done') return globals(t) ?? R(L(lang, 'मैं गाड़ी की जगह, भाड़े का हिसाब, वॉलेट, या नया लोड भेजने में मदद कर सकता हूँ।', 'I can tell you where your tempo is, explain your fare, check your wallet, or book a new load.'), CH.after)
      if (stage === 'confirm') {
        if (has(t, NO)) { stage = 'collect'; pick = undefined; S = { ...S, to: undefined }; asking = 'to'; return R(L(lang, 'ठीक है, फिर से बताइए कहाँ भेजना है?', 'Okay, tell me again where it should go.'), CH.to) }
        if (has(t, YES)) return book()
      }
      if (stage === 'option') {
        const share = qs.filter((q) => q.share)
        const g = parseLoad(t)
        if (has(t, ['akele', 'alone', 'अकेले', 'akela'])) pick = qs[0]
        else if (g.day !== undefined) pick = share.find((q) => q.day === g.day) ?? (g.day === 0 && !share.some((q) => q.day === 0) ? qs[0] : undefined)
        else if (has(t, YES) || has(t, ['share', 'शेयर'])) pick = share.find((q) => q.day === 1) ?? share[0]
        if (pick) { stage = 'confirm'; return R(confirmLine(), yesNo()) }
        const gl = globals(t); if (gl) return gl
        return R(L(lang, 'आज, कल, परसों शेयर करना है, या अकेले?', 'Shared today, tomorrow, day after, or alone?'), lang === 'hi' ? ['कल शेयर', 'आज शेयर', 'अकेले'] : ['Shared tomorrow', 'Shared today', 'Alone'])
      }
      const g = parseLoad(t, asking === 'kg')
      if (asking === 'from' && !g.from && g.to) { /* user named a mandi as pickup town, e.g. Samrala */ if (g.to === 'Samrala Mandi') { g.from = 'Samrala'; delete g.to } }
      const keys = (Object.keys(g) as (keyof typeof g)[]).filter((k) => k !== 'day')
      if (keys.length) {
        Object.assign(S, Object.fromEntries(keys.map((k) => [k, g[k]])))
        return next(ack(keys))
      }
      const gl = globals(t); if (gl) return gl
      return R(L(lang, 'माफ़ कीजिए, समझ नहीं आया। ', "Sorry, I didn't catch that. ") + Q[asking], CH[asking])
    },
  }
}

/* ---------------- Driver ---------------- */
export function driverAgent(lang: Lang): Agent {
  const u = me()!
  let accepted = 0
  const CH = {
    offer: lang === 'hi' ? ['हाँ, ले लो', 'नहीं, छोड़ो', 'फिर से बोलो'] : ['Yes, take it', 'No, skip', 'Say again'],
    done: lang === 'hi' ? ['इस हफ़्ते कितना कमाया?', 'मेरा रूट बताओ', 'ऑफ़लाइन कर दो', 'इंसान से बात कराओ'] : ['How much did I earn this week?', 'My route', 'Go offline', 'Talk to a person'],
  }
  let withReturn = true
  const current = () => offersFor(u.id)[0]
  function describe(): string {
    const t = current()
    if (!t) return ''
    const ls = tripLoads(t)
    const stops = [...new Set(ls.map((l) => l.from))]
    const crop = ls[0]?.crop ?? ''
    const r = t.returnLoad
    withReturn = !!r
    return L(lang,
      `${ls.length > 1 ? `शेयर्ड ट्रिप, ${ls.length} किसान` : 'एक किसान'}: ${tripKg(t)} किलो ${cropHi(crop)}, ${stops.map((s) => pl(s, 'hi')).join(', ')} से ${pl(t.to, 'hi')}, ${dayW(t.day, 'hi')}। ${t.km} किलोमीटर, कमाई ${inr(t.fare)}।${r ? ` वापसी में ${r.kg} किलो ${r.what} ${pl(r.to, 'hi')} तक, ${inr(r.pay)} और।` : ''} लेना है?`,
      `${ls.length > 1 ? `Shared trip, ${ls.length} farmers` : 'Single load'}: ${tripKg(t)} kg of ${crop.toLowerCase()}, ${stops.join(', ')} to ${t.to}, ${dayW(t.day, 'en')}. ${t.km} km, you earn ${inr(t.fare)}.${r ? ` Plus a return load: ${r.kg} kg ${r.what.toLowerCase()} to ${r.to}, ${inr(r.pay)} more.` : ''} Want it?`)
  }
  function nextOffer(prefix = ''): Reply {
    const t = current()
    if (t) return { say: prefix + describe(), chips: CH.offer, nav: '/driver' }
    return { say: prefix + summary(), chips: CH.done }
  }
  function summary() {
    const active = getState().trips.find((t) => t.driverId === u.id && ['accepted', 'picking', 'in_transit'].includes(t.status))
    if (!active) return L(lang, 'अभी कोई नया काम नहीं है। नया काम आते ही बताऊँगा।', "No new trips right now. I'll tell you as soon as one comes in.")
    return L(lang, `आपकी अगली ट्रिप: ${tripRoute(active)}। कमाई ${inr(active.fare)}${active.returnLoad ? `, वापसी लोड ${inr(active.returnLoad.pay)}` : ''}। कुछ और पूछना है?`,
      `Your next trip: ${tripRoute(active)}. Earnings ${inr(active.fare)}${active.returnLoad ? `, plus the return load ${inr(active.returnLoad.pay)}` : ''}. Anything else?`)
  }
  function globals(t: string): Reply | null {
    if (has(t, ['कमा', 'kamai', 'kamaya', 'earn', 'kitna', 'कितना', 'payment'])) {
      const week = (getState().pastTrips[u.id] ?? []).filter((p) => Date.now() - p.at < 7 * 864e5)
      const sum = week.reduce((a, p) => a + p.pay, 0)
      return { say: L(lang, `इस हफ़्ते आपने ${week.length} ट्रिप में ${inr(sum)} कमाए। वॉलेट में ${inr(wallet(u.id).balance)} हैं, कभी भी UPI में निकाल सकते हैं।`, `This week you did ${week.length} trips and earned ${inr(sum)}. Your wallet has ${inr(wallet(u.id).balance)}; withdraw to UPI any time.`), chips: CH.done, nav: '/driver/earnings' }
    }
    if (has(t, ['offline', 'band', 'बंद', 'chutti', 'छुट्टी'])) { updateMe({ online: false }); return { say: L(lang, 'आपको ऑफ़लाइन कर दिया। अब नया काम नहीं आएगा। जब चाहें बोलिए, ऑनलाइन कर दो।', 'You are offline now. No new trips will come. Say "go online" whenever you want.'), chips: lang === 'hi' ? ['ऑनलाइन कर दो'] : ['Go online'] } }
    if (has(t, ['online', 'chalu', 'चालू', 'ऑनलाइन'])) { updateMe({ online: true }); return nextOffer(L(lang, 'आप फिर से ऑनलाइन हैं। ', "You're back online. ")) }
    if (has(t, ['route', 'rasta', 'रास्ता', 'रूट', 'kahan', 'कहाँ', 'where'])) return { say: summary(), chips: CH.done, nav: '/driver/active' }
    if (has(t, ['insaan', 'human', 'helpline', 'इंसान', 'हेल्पलाइन', 'बात करा', 'call'])) return { say: L(lang, 'सांझा हेल्पलाइन से जोड़ रहा हूँ।', 'Connecting you to the Saanjha helpline.'), chips: CH.done, call: 'helpline' }
    if (has(t, ['kaam', 'काम', 'offer', 'trip', 'load', 'लोड'])) return nextOffer()
    return null
  }
  return {
    demo: { hi: ['हाँ ले लो', 'नहीं, छोड़ो', 'इस हफ़्ते कितना कमाया?'], en: ['Yes, take it', 'No, skip', 'How much did I earn this week?'] },
    start() {
      const n = offersFor(u.id).length
      if (!u.online) return { say: L(lang, 'आप अभी ऑफ़लाइन हैं। काम लेने के लिए बोलिए, ऑनलाइन कर दो।', 'You are offline. Say "go online" to get trips.'), chips: lang === 'hi' ? ['ऑनलाइन कर दो'] : ['Go online'] }
      return nextOffer(L(lang, `सत श्री अकाल ${u.name.split(' ')[0]} जी! आपके लिए ${n} काम हैं। `, `Sat Sri Akal ${u.name.split(' ')[0]} ji! You have ${n} trip${n === 1 ? '' : 's'} available. `))
    },
    handle(raw) {
      const t = norm(raw)
      const o = current()
      if (o && u.online !== false) {
        if (has(t, ['dobara', 'phir', 'again', 'repeat', 'दोबारा', 'फिर से'])) return { say: describe(), chips: CH.offer }
        if (has(t, NO)) { skipTrip(o.id); return nextOffer(L(lang, 'ठीक है, छोड़ दिया। किसी और ड्राइवर को भेज देंगे। ', "Okay, skipped. We'll offer it to another driver. ")) }
        if (has(t, YES)) {
          try { acceptTrip(o.id, withReturn) } catch (e: any) { return { say: e.message, chips: CH.done } }
          accepted++
          return { say: L(lang, 'बढ़िया, ले लिया! किसानों को बता दिया। ', 'Great, accepted! The farmers have been told. ') + summary(), chips: CH.done, nav: `/driver/trip/${o.id}` }
        }
      }
      return globals(t) ?? { say: L(lang, 'माफ़ कीजिए, समझ नहीं आया। ', "Sorry, I didn't catch that. ") + (o ? L(lang, 'ये काम लेना है? हाँ या नहीं बोलिए।', 'Do you want this trip? Say yes or no.') : L(lang, 'आप कमाई, रूट या ऑफ़लाइन होने के बारे में पूछ सकते हैं।', 'You can ask about earnings, your route, or going offline.')), chips: o ? CH.offer : CH.done }
    },
  }
}
