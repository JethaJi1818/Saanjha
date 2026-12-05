// The Saathi call engine. The Lyzr agent leads the conversation; this file gives it a picture of the app,
// runs the one action it asks for (after checking it), and supplies safe fallback lines.
import { CROPS, MANDIS, VILLAGES, HINDI, PUNJABI, VEHICLES, km, cropOf } from '../data/geo'
import { quotes, type Quote } from '../data/pricing'
import {
  acceptTrip, cancelByDriver, cancelLoad, deliver, getState, loadById, me, offersFor, pickUp, postLoad, sendMessage,
  setOnline, setSetting, skipTrip, topUp, tripById, tripKg, tripLoads, waitingLoads, wallet, withdraw,
} from '../data/store'
import type { Lang, Load, Trip } from '../data/types'
import { setTheme } from '../theme'
import { inr } from '../lib'
import { clearDraft, draftComplete, getDraft, pickedQuote, setDraft, type VoiceDraft } from './draft'
import { line } from './lines'

export interface Action {
  do: string
  crop?: string | null; kg?: number | null; from?: string | null; to?: string | null; day?: number | null; share?: boolean | null
  id?: string | null; code?: string | null; amount?: number | null; screen?: string | null; text?: string | null; value?: string | null
}
export interface Turn { say: string; action: Action }
export interface Outcome {
  result?: Record<string, unknown> // something the agent should tell the user (second pass)
  go?: string
  goState?: unknown
  end?: boolean
  human?: { name: string; sub: string; line: string }
  blocked?: boolean // a money action without a clear "yes"
}

/* ---------------- talking to /api/talk ---------------- */
let off = false
export const talkAvailable = () => !off
export async function talk(sessionId: string, payload: unknown): Promise<Turn | null | 'off'> {
  if (off) return 'off'
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 12000)
  try {
    const r = await fetch('/api/talk', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId, payload }), signal: ctrl.signal })
    if (r.status === 501 || r.status === 404 || r.status === 405) { off = true; return 'off' }
    if (!r.ok) return null
    const j = await r.json()
    return j?.ok && j.data ? (j.data as Turn) : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/* ---------------- the app, as the agent sees it ---------------- */
const WHEN = (d: number) => (['today', 'tomorrow', 'day after tomorrow'][d] ?? `in ${d} days`)
const STATUS: Record<string, string> = {
  searching: 'booked, finding a driver', matched: 'driver assigned', picked: 'picked up', in_transit: 'on the way to the mandi',
  delivered: 'delivered', cancelled: 'cancelled',
}
const brief = (q: Quote) => ({ day: q.day, when: WHEN(q.day), share: q.share, price: q.price, ...(q.share ? { neighbours: q.neighbours } : {}) })

export function loadBrief(l: Load) {
  const t = tripById(l.tripId)
  return {
    id: l.id, crop: l.crop, kg: l.kg, from: l.from, to: l.to, when: WHEN(l.day), status: STATUS[l.status] ?? l.status, price: l.quoted,
    ...(l.status !== 'delivered' && l.status !== 'cancelled' ? { delivery_code: l.deliveryCode } : {}),
    ...(t?.driverId ? { driver: t.driverName, vehicle: `${t.vehicleType} ${t.vehicleNo ?? ''}`.trim(), ...(l.status === 'matched' ? { pickup_time: '7:30 AM' } : {}) } : {}),
    sharing_with_others: t ? tripLoads(t).filter((x) => x.id !== l.id && x.status !== 'cancelled').length : 0,
  }
}
const activeTripOf = (uid: string) => getState().trips.find((t) => t.driverId === uid && ['accepted', 'picking', 'in_transit'].includes(t.status))
const liveStops = (t: Trip) => tripLoads(t).filter((l) => l.status !== 'cancelled')
const needsCode = (l: Load) => !l.seed && !l.byCall
const codeBox: Record<string, Record<string, string>> = {}

function tripBrief(t: Trip) {
  return {
    id: t.id, status: t.status, to: t.to, fare: t.fare, km: t.km, when: WHEN(t.day),
    stops: liveStops(t).map((l) => ({ load_id: l.id, farmer: l.farmerName, village: l.from, crop: l.crop, kg: l.kg, picked: t.pickedLoadIds.includes(l.id), code_needed: needsCode(l), code_given: !!codeBox[t.id]?.[l.id] })),
  }
}
function offerBrief(t: Trip, cap: number) {
  const kg = tripKg(t)
  return { id: t.id, kg, pickups: [...new Set(tripLoads(t).map((l) => l.from))], farmers: tripLoads(t).length, to: t.to, fare: t.fare, km: t.km, when: WHEN(t.day), fits_your_vehicle: kg <= cap }
}

export function snapshot() {
  const u = me()!
  const s = getState()
  if (u.role === 'farmer') {
    const w = wallet(u.id)
    const d = getDraft()
    const mine = s.loads.filter((l) => l.farmerId === u.id && !l.seed).sort((a, b) => b.createdAt - a.createdAt)
    const active = mine.filter((l) => !['delivered', 'cancelled'].includes(l.status))
    const last = mine.filter((l) => l.status === 'delivered').slice(0, 1)
    const pq = pickedQuote(d)
    return {
      wallet: { balance: w.balance, held_for_loads: w.held },
      draft: { crop: d.crop ?? null, kg: d.kg ?? null, from: d.from ?? null, to: d.to ?? null },
      ...(d.options ? { options: d.options.map(brief) } : {}),
      ...(pq ? { picked: brief(pq) } : {}),
      loads: [...active, ...last].slice(0, 4).map(loadBrief),
    }
  }
  const cap = VEHICLES[u.vehicle?.type ?? 'Tata Ace'].cap
  const online = u.online !== false
  const t = activeTripOf(u.id)
  const all = online && !t ? offersFor(u.id) : []
  const week = (s.pastTrips[u.id] ?? []).filter((p) => Date.now() - p.at < 7 * 864e5)
  return {
    online,
    vehicle: { type: u.vehicle?.type, number: u.vehicle?.number, capacity_kg: cap },
    wallet: { balance: wallet(u.id).balance },
    week: { trips: week.length, earned: week.reduce((a, p) => a + p.pay, 0) },
    offers: all.slice(0, 3).map((x) => offerBrief(x, cap)),
    offers_total: all.length,
    ...(t ? { trip: tripBrief(t) } : {}),
  }
}

export function payload(event: 'start' | 'user' | 'result', screen: string, extra: { user_said?: string; result?: unknown } = {}) {
  const u = me()!
  return { role: u.role, lang: getState().settings.lang, user: { name: u.name, village: u.village }, screen, app: snapshot(), event, ...extra }
}

/* ---------------- understanding names the agent sends ---------------- */
const low = (s: string) => s.toLowerCase().trim()
export function normCrop(s?: string | null) {
  if (!s) return undefined
  const x = low(s)
  return CROPS.find((c) => low(c.id) === x || c.hi === s || c.pa === s)?.id ?? CROPS.find((c) => x.includes(low(c.id)))?.id
}
export function normVillage(s?: string | null) {
  if (!s) return undefined
  const x = low(s)
  return VILLAGES.find((v) => low(v) === x || HINDI[v] === s || PUNJABI[v] === s) ?? VILLAGES.find((v) => x.includes(low(v)))
}
export function normMandi(s?: string | null) {
  if (!s) return undefined
  const x = low(s).replace(/\s*mandi$/, '')
  return MANDIS.find((m) => low(m).replace(/\s*mandi$/, '') === x || HINDI[m] === s || PUNJABI[m] === s) ?? MANDIS.find((m) => x.includes(low(m).replace(/\s*mandi$/, '')))
}
const missing = (d: VoiceDraft) => (['crop', 'kg', 'from', 'to'] as const).filter((k) => !d[k])

function chooseQuote(opts: Quote[], day?: number | null, share?: boolean | null) {
  const shared = opts.filter((q) => q.share)
  if (share === false) return opts.find((q) => !q.share)
  if (day != null) return shared.find((q) => q.day === day) ?? (share !== true && day === 0 ? opts.find((q) => !q.share) : undefined)
  if (share === true) return shared.find((q) => q.day === 1) ?? shared[0]
  return undefined
}
function computeOptions() {
  const d = getDraft()
  const qs = quotes({ kg: d.kg!, from: d.from!, to: d.to!, perishable: !!cropOf(d.crop!)?.perishable }, waitingLoads())
  setDraft({ options: qs }, 'voice')
  return qs
}
const quoteState = (d: VoiceDraft) => ({ crop: d.crop, kg: d.kg, from: d.from, to: d.to })

/* ---------------- "yes" check before money moves ---------------- */
const YES_WORDS = ['haan', 'han', 'haa', 'ha', 'yes', 'ok', 'okay', 'sure', 'ji', 'theek', 'thik', 'kar do', 'kardo', 'karo', 'book', 'pakka', 'done', 'go ahead', 'chalo', 'bilkul',
  'हाँ', 'हां', 'जी', 'ठीक', 'कर दो', 'कर दीजिए', 'करो', 'बुक', 'पक्का', 'चलो', 'बिल्कुल', 'सही',
  'ਹਾਂ', 'ਜੀ', 'ਠੀਕ', 'ਕਰ ਦਿਓ', 'ਕਰੋ', 'ਬੁੱਕ', 'ਪੱਕਾ', 'ਚੱਲੋ', 'ਬਿਲਕੁਲ', 'ਸਹੀ']
const NO_WORDS = ['nahi', 'nahin', 'no', 'mat', 'not', 'cancel nahi', 'नहीं', 'नही', 'मत', 'ਨਹੀਂ', 'ਨਹੀ', 'ਨਾ']
function hasWord(text: string, list: string[]) {
  const t = ' ' + text.toLowerCase().replace(/[.,!?।]/g, ' ') + ' '
  return list.some((w) => (/^[a-z ]+$/.test(w) ? t.includes(' ' + w + ' ') : t.includes(w)))
}
export const affirmative = (text: string) => hasWord(text, YES_WORDS) && !hasWord(text, NO_WORDS)
const MONEY = ['book', 'top_up', 'withdraw', 'cancel_load', 'cancel_trip']

/* ---------------- running the agent's action ---------------- */
const ERR = (of: string, error: string, more: Record<string, unknown> = {}): Outcome => ({ result: { of, error, ...more } })

export function execute(a: Action, ctx: { lastUser: string; lang: Lang }): Outcome {
  const u = me()
  if (!u || !a?.do || a.do === 'none') return {}
  if (MONEY.includes(a.do) && !affirmative(ctx.lastUser)) return { blocked: true }
  const farmer = u.role === 'farmer'
  try {
    switch (a.do) {
      /* ----- farmer: building and booking a load ----- */
      case 'fill': {
        if (!farmer) return {}
        if (typeof a.kg === 'number' && a.kg > 3500) return ERR('fill', 'too_heavy', { max_kg: 3500, said_kg: a.kg })
        const patch: Partial<VoiceDraft> = {}
        const c = normCrop(a.crop); if (c) patch.crop = c
        if (typeof a.kg === 'number' && a.kg >= 20) patch.kg = Math.round(a.kg)
        const f = normVillage(a.from); if (f) patch.from = f
        const t = normMandi(a.to); if (t) patch.to = t
        setDraft(patch, 'voice')
        const d = getDraft()
        if (!draftComplete(d)) return { go: '/farmer/post' }
        if (km(d.from!, d.to!) < 1) return { go: '/farmer/post', ...ERR('fill', 'pickup_is_at_the_mandi', { from: d.from, to: d.to }) }
        const qs = d.options ?? computeOptions()
        const perishable = !!cropOf(d.crop!)?.perishable
        return {
          go: '/farmer/quote', goState: quoteState(d),
          result: { of: 'fill', load: { ...quoteState(d), km: km(d.from!, d.to!) }, options: qs.map(brief), ...(perishable ? { note: 'can spoil, so only options up to tomorrow' } : {}), ...(qs.length === 1 ? { note_no_sharing: 'no neighbours going there in the next days' } : {}) },
        }
      }
      case 'pick': {
        if (!farmer) return {}
        let d = getDraft()
        if (!d.options && draftComplete(d)) { computeOptions(); d = getDraft() }
        if (!d.options) return ERR('pick', 'details_missing', { missing: missing(d) })
        const q = chooseQuote(d.options, a.day, a.share)
        if (!q) return { go: '/farmer/quote', goState: quoteState(d), ...ERR('pick', 'no_such_option', { options: d.options.map(brief) }) }
        setDraft({ picked: q.key }, 'voice')
        const w = wallet(u.id).balance
        const short = Math.max(0, q.price - w)
        return { go: '/farmer/quote', goState: quoteState(d), ...(short > 0 ? { result: { of: 'pick', picked: brief(q), wallet: w, short, top_up: Math.ceil(short / 100) * 100 } } : {}) }
      }
      case 'book': {
        if (!farmer) return {}
        const d = getDraft()
        let q = pickedQuote(d)
        if (!q && d.options) q = chooseQuote(d.options, a.day, a.share)
        if (!q || !draftComplete(d)) return ERR('book', 'nothing_picked', { missing: missing(d) })
        const w = wallet(u.id).balance
        if (w < q.price) return ERR('book', 'wallet_short', { price: q.price, wallet: w, short: q.price - w, top_up: Math.ceil((q.price - w) / 100) * 100 })
        const l = postLoad({ crop: d.crop!, kg: d.kg!, from: d.from!, to: d.to!, day: q.day, share: q.share, price: q.price })
        clearDraft()
        return { go: `/farmer/load/${l.id}`, result: { of: 'book', load: loadBrief(l), wallet: wallet(u.id).balance } }
      }
      case 'top_up': {
        const amt = Math.round(Number(a.amount))
        if (!(amt >= 10 && amt <= 50000)) return ERR('top_up', 'bad_amount', { amount: a.amount })
        topUp(amt, 'UPI, by voice')
        const pq = pickedQuote()
        return { result: { of: 'top_up', added: amt, wallet: wallet(u.id).balance, ...(pq ? { picked: brief(pq) } : {}) } }
      }
      case 'cancel_load': {
        const mine = getState().loads.filter((l) => l.farmerId === u.id && ['searching', 'matched'].includes(l.status))
        const l = (a.id && loadById(a.id)) || (mine.length === 1 ? mine[0] : undefined)
        if (!l || l.farmerId !== u.id) return ERR('cancel_load', 'which_load', { cancellable: mine.map(loadBrief) })
        if (!['searching', 'matched'].includes(l.status)) return ERR('cancel_load', 'already_picked_up', { load: loadBrief(l) })
        cancelLoad(l.id)
        return { go: `/farmer/load/${l.id}`, result: { of: 'cancel_load', refunded: l.payment === 'refunded' ? l.quoted : 0, wallet: wallet(u.id).balance } }
      }
      /* ----- talking to the other side ----- */
      case 'message':
      case 'call': {
        const target = counterpart(a.id)
        if (!target) return ERR(a.do, farmer ? 'no_driver_yet' : 'no_active_trip')
        if (a.do === 'call') return { human: { name: target.name, sub: farmer ? `Driver · ${target.vehicle ?? ''}` : 'Farmer', line: line(farmer ? 'driverAnswers' : 'farmerAnswers', ctx.lang) } }
        const text = String(a.text ?? '').trim()
        if (!text) return ERR('message', 'empty_message')
        sendMessage(target.tripId, { kind: 'text', text })
        return { go: `/chat/${target.tripId}` }
      }
      /* ----- driver ----- */
      case 'online': setOnline(true); return { go: '/driver' }
      case 'offline': setOnline(false); return { go: '/driver' }
      case 'accept': {
        if (farmer) return {}
        const offers = offersFor(u.id)
        const t = (a.id && tripById(a.id)) || (offers.length === 1 ? offers[0] : undefined)
        if (!t) return ERR('accept', 'which_trip', { offers: offers.slice(0, 3).map((x) => offerBrief(x, VEHICLES[u.vehicle?.type ?? 'Tata Ace'].cap)) })
        acceptTrip(t.id)
        return { go: `/driver/trip/${t.id}`, result: { of: 'accept', trip: tripBrief(t) } }
      }
      case 'skip': {
        if (farmer || !a.id || !tripById(a.id)) return {}
        skipTrip(a.id)
        const cap = VEHICLES[u.vehicle?.type ?? 'Tata Ace'].cap
        const next = offersFor(u.id)[0]
        return { go: '/driver', result: { of: 'skip', next_offer: next ? offerBrief(next, cap) : null } }
      }
      case 'pickup': {
        const t = activeTripOf(u.id)
        if (!t) return ERR('pickup', 'no_active_trip')
        const left = liveStops(t).filter((l) => !t.pickedLoadIds.includes(l.id))
        if (!left.length) return ERR('pickup', 'all_already_picked')
        // "picked up at Bhagwanpura and Rampur too" names several stops in one breath: take every stop the driver named
        const said = ctx.lastUser ?? ''
        const named = left.filter((x) => said.includes(x.from) || (HINDI[x.from] && said.includes(HINDI[x.from])) || (PUNJABI[x.from] && said.includes(PUNJABI[x.from])) || said.includes(x.farmerName.split(' ')[0]))
        const first = (a.id && left.find((x) => x.id === a.id)) || left[0]
        const take = named.length > 1 ? named : [first]
        take.forEach((x) => pickUp(t.id, x.id))
        const l = take[0]
        const rest = liveStops(t).filter((x) => !t.pickedLoadIds.includes(x.id))
        return { go: `/driver/trip/${t.id}`, result: { of: 'pickup', picked: take.length > 1 ? take.map((x) => ({ farmer: x.farmerName, crop: x.crop, kg: x.kg, village: x.from })) : { farmer: l.farmerName, crop: l.crop, kg: l.kg, village: l.from }, remaining: rest.map((x) => ({ farmer: x.farmerName, village: x.from, kg: x.kg })), all_picked: rest.length === 0, to: t.to, codes_needed_at_mandi: rest.length === 0 ? liveStops(t).filter(needsCode).map((x) => x.farmerName) : undefined } }
      }
      case 'deliver': {
        const t = activeTripOf(u.id)
        if (!t) return ERR('deliver', 'no_active_trip')
        if (t.status !== 'in_transit') return ERR('deliver', 'pick_up_all_loads_first')
        const box = (codeBox[t.id] ??= {})
        const need = liveStops(t).filter(needsCode)
        if (a.id || a.code) {
          const l = need.find((x) => x.id === a.id) ?? need.find((x) => !box[x.id])
          const code = String(a.code ?? '').replace(/\D/g, '')
          if (l) {
            if (code !== l.deliveryCode) return ERR('deliver', 'wrong_code', { farmer: l.farmerName })
            box[l.id] = code
          }
        }
        const still = need.filter((x) => !box[x.id])
        if (still.length) return { go: `/driver/trip/${t.id}`, result: { of: 'deliver', still_need_code_from: still.map((x) => x.farmerName) } }
        deliver(t.id, box)
        return { go: `/driver/trip/${t.id}`, result: { of: 'deliver', delivered: true, earned: t.fare, wallet: wallet(u.id).balance } }
      }
      case 'withdraw': {
        const amt = Math.round(Number(a.amount))
        const bal = wallet(u.id).balance
        if (!(amt > 0)) return ERR('withdraw', 'bad_amount')
        if (amt > bal) return ERR('withdraw', 'more_than_balance', { wallet: bal })
        withdraw(amt, u.upi ?? `${u.phone}@upi`)
        return { go: '/wallet', result: { of: 'withdraw', amount: amt, wallet: wallet(u.id).balance } }
      }
      case 'cancel_trip': {
        const t = (a.id && tripById(a.id)) || activeTripOf(u.id)
        if (!t || t.driverId !== u.id) return ERR('cancel_trip', 'no_active_trip')
        cancelByDriver(t.id, 'Driver cancelled on a Saathi call')
        return { go: '/driver', result: { of: 'cancel_trip', done: true } }
      }
      /* ----- both ----- */
      case 'open': {
        const p = screenPath(String(a.screen ?? ''), a.id ?? undefined, farmer)
        return p ? { go: p } : {}
      }
      case 'set_language': if (['hi', 'pa', 'en'].includes(String(a.value))) setSetting('lang', a.value as Lang); return {}
      case 'set_theme': if (a.value === 'dark' || a.value === 'light') setTheme(a.value); return {}
      case 'helpline': return { human: { name: 'Saanjha Helpline', sub: 'Harpreet · free call', line: line('helpline', ctx.lang) } }
      case 'end_call': return { end: true }
    }
  } catch (e: any) {
    return ERR(a.do, 'failed', { message: String(e?.message ?? e) })
  }
  return {}
}

function counterpart(id?: string | null) {
  const u = me()!
  if (u.role === 'farmer') {
    const mine = getState().loads.filter((l) => l.farmerId === u.id && ['matched', 'picked', 'in_transit'].includes(l.status))
    const l = (id && loadById(id)) || mine[0]
    const t = l && tripById(l.tripId)
    return t?.driverId ? { tripId: t.id, name: t.driverName ?? 'Driver', vehicle: t.vehicleNo } : undefined
  }
  const t = activeTripOf(u.id)
  if (!t) return undefined
  const l = (id && liveStops(t).find((x) => x.id === id)) || liveStops(t).find((x) => !x.seed) || liveStops(t)[0]
  return l ? { tripId: t.id, name: l.farmerName, vehicle: undefined } : undefined
}
function screenPath(s: string, id: string | undefined, farmer: boolean) {
  const shared: Record<string, string> = { wallet: '/wallet', help: '/help', profile: '/profile', notices: '/notices', notifications: '/notices' }
  if (shared[s]) return shared[s]
  if (farmer) {
    if (s === 'load') return id && loadById(id) ? `/farmer/load/${id}` : '/farmer/loads'
    return ({ home: '/farmer', send: '/farmer/post', loads: '/farmer/loads' } as Record<string, string>)[s]
  }
  if (s === 'trip' || s === 'current') return id && tripById(id) ? `/driver/trip/${id}` : '/driver/active'
  return ({ home: '/driver', trips: '/driver', offers: '/driver', earnings: '/driver/earnings' } as Record<string, string>)[s]
}

/* ---------------- safety: the agent may only speak numbers it was given ---------------- */
const DIGITS: Record<string, string> = {}
for (let i = 0; i < 10; i++) { DIGITS[String.fromCharCode(0x966 + i)] = String(i); DIGITS[String.fromCharCode(0xa66 + i)] = String(i) }
const ascii = (s: string) => s.replace(/[०-९੦-੯]/g, (c) => DIGITS[c])
// "4 7 1 9" or "4-7-1-9" (a delivery code read digit by digit) counts as one number, 4719
const joinSpelled = (s: string) => s.replace(/(?<!\d)\d(?:[ \-.,]{1,2}\d){3,}(?!\d)/g, (m) => m.replace(/\D/g, ''))
const numbers = (s: string) => (joinSpelled(ascii(s).replace(/(\d),(?=\d{2})/g, '$1')).match(/\d+(?:\.\d+)?/g) ?? []).map(Number)
/** every amount of 100 or more in `say` must appear in the data the agent was given */
export function numbersOk(say: string, ...data: unknown[]) {
  const allowed = new Set(numbers(JSON.stringify(data)))
  return numbers(say).filter((n) => n >= 100).every((n) => allowed.has(n))
}

/* ---------------- the app's own words, used when the agent can't be reached or slips ---------------- */
const L = (lang: Lang, hi: string, en: string, pa: string) => (lang === 'pa' ? pa : lang === 'en' ? en : hi)
const DAYS = { hi: ['आज', 'कल', 'परसों'], pa: ['ਅੱਜ', 'ਕੱਲ੍ਹ', 'ਪਰਸੋਂ'], en: ['today', 'tomorrow', 'day after tomorrow'] }
const dayW = (d: number, lang: Lang) => DAYS[lang][d] ?? DAYS[lang][2]

export function confirmAsk(lang: Lang) {
  const q = pickedQuote()
  if (q) return L(lang, `${dayW(q.day, lang)} ${q.share ? 'शेयर करके' : 'अकेले'}, भाड़ा ${inr(q.price)}। बुक कर दूँ? "हाँ" बोलिए।`, `${q.share ? 'Shared' : 'Alone'}, ${dayW(q.day, 'en')}, fare ${inr(q.price)}. Shall I book it? Please say yes.`, `${dayW(q.day, lang)} ${q.share ? 'ਸਾਂਝੀ ਕਰਕੇ' : 'ਇਕੱਲੇ'}, ਭਾੜਾ ${inr(q.price)}। ਬੁੱਕ ਕਰ ਦਿਆਂ? "ਹਾਂ" ਬੋਲੋ।`)
  return L(lang, 'पक्का कर दूँ? "हाँ" बोलिए।', 'Shall I go ahead? Please say yes.', 'ਪੱਕਾ ਕਰ ਦਿਆਂ? "ਹਾਂ" ਬੋਲੋ।')
}
export const okLine = (lang: Lang) => L(lang, 'ठीक है जी।', 'Okay ji.', 'ਠੀਕ ਹੈ ਜੀ।')
export const sorryLine = (lang: Lang) => L(lang, 'माफ़ कीजिए, आवाज़ साफ़ नहीं आई। एक बार फिर बोलिए?', "Sorry, I didn't catch that. Could you say it again?", 'ਮਾਫ਼ ਕਰਨਾ, ਆਵਾਜ਼ ਸਾਫ਼ ਨਹੀਂ ਆਈ। ਇੱਕ ਵਾਰ ਫਿਰ ਬੋਲੋ?')
export const netLine = (lang: Lang) => L(lang, 'नेटवर्क थोड़ा धीमा है। एक बार फिर बोलिए?', 'The network is slow. Could you say that once more?', 'ਨੈੱਟਵਰਕ ਥੋੜ੍ਹਾ ਹੌਲੀ ਹੈ। ਇੱਕ ਵਾਰ ਫਿਰ ਬੋਲੋ?')
export function greetLine(lang: Lang) {
  const u = me()!
  const n = u.name.split(' ')[0]
  return u.role === 'farmer'
    ? L(lang, `सत श्री अकाल ${n} जी, मैं साथी। बताइए, क्या भेजना है?`, `Sat Sri Akal ${n} ji, this is Saathi. What would you like to send?`, `ਸਤ ਸ੍ਰੀ ਅਕਾਲ ${n} ਜੀ, ਮੈਂ ਸਾਥੀ। ਦੱਸੋ, ਕੀ ਭੇਜਣਾ ਹੈ?`)
    : L(lang, `सत श्री अकाल ${n} जी, मैं साथी। काम सुनाऊँ?`, `Sat Sri Akal ${n} ji, this is Saathi. Shall I read you the trips?`, `ਸਤ ਸ੍ਰੀ ਅਕਾਲ ${n} ਜੀ, ਮੈਂ ਸਾਥੀ। ਕੰਮ ਸੁਣਾਵਾਂ?`)
}

export function resultLine(r: Record<string, any>, lang: Lang): string {
  const e = r.error as string | undefined
  if (e) {
    const M: Record<string, string> = {
      too_heavy: L(lang, 'एक लोड में ज़्यादा से ज़्यादा 35 क्विंटल जाता है। कितना भेजना है?', 'One load can be at most 35 quintals. How much should this one be?', 'ਇੱਕ ਲੋਡ ਵਿੱਚ ਵੱਧ ਤੋਂ ਵੱਧ 35 ਕੁਇੰਟਲ ਜਾਂਦਾ ਹੈ। ਕਿੰਨਾ ਭੇਜਣਾ ਹੈ?'),
      wallet_short: L(lang, `वॉलेट में ${inr(r.short)} कम हैं। ${inr(r.top_up)} UPI से जोड़ दूँ?`, `Your wallet is ${inr(r.short)} short. Shall I add ${inr(r.top_up)} by UPI?`, `ਵਾਲਿਟ ਵਿੱਚ ${inr(r.short)} ਘੱਟ ਹਨ। ${inr(r.top_up)} UPI ਨਾਲ ਜੋੜ ਦਿਆਂ?`),
      wrong_code: L(lang, `यह कोड ${r.farmer} जी का नहीं है। एक बार फिर पूछ लीजिए।`, `That code doesn't match ${r.farmer}'s. Please check with them again.`, `ਇਹ ਕੋਡ ${r.farmer} ਜੀ ਦਾ ਨਹੀਂ ਹੈ। ਇੱਕ ਵਾਰ ਫਿਰ ਪੁੱਛ ਲਓ।`),
      pick_up_all_loads_first: L(lang, 'पहले सब किसानों का माल उठा लीजिए, फिर डिलीवरी कोड।', 'First pick up every load, then the delivery codes.', 'ਪਹਿਲਾਂ ਸਾਰੇ ਕਿਸਾਨਾਂ ਦਾ ਮਾਲ ਚੁੱਕ ਲਓ, ਫਿਰ ਡਿਲੀਵਰੀ ਕੋਡ।'),
      more_than_balance: L(lang, `वॉलेट में ${inr(r.wallet)} हैं। इससे कम रकम बोलिए।`, `You have ${inr(r.wallet)} in the wallet. Please say a smaller amount.`, `ਵਾਲਿਟ ਵਿੱਚ ${inr(r.wallet)} ਹਨ। ਇਸ ਤੋਂ ਘੱਟ ਰਕਮ ਬੋਲੋ।`),
    }
    return M[e] ?? L(lang, 'यह अभी नहीं हो पाया। मैं आपको हेल्पलाइन से जोड़ सकता हूँ।', "That didn't work just now. I can connect you to the helpline.", 'ਇਹ ਹਾਲੇ ਨਹੀਂ ਹੋ ਸਕਿਆ। ਮੈਂ ਤੁਹਾਨੂੰ ਹੈਲਪਲਾਈਨ ਨਾਲ ਜੋੜ ਸਕਦਾ ਹਾਂ।')
  }
  switch (r.of) {
    case 'fill': {
      const o = r.options as ReturnType<typeof brief>[]
      const alone = o.find((x) => !x.share)
      const best = o.filter((x) => x.share).sort((a, b) => a.price - b.price)[0]
      return best
        ? L(lang, `अकेले गाड़ी ${inr(alone!.price)} की है। ${dayW(best.day, lang)} शेयर करें तो सिर्फ़ ${inr(best.price)}। कौन सा लें?`, `A vehicle alone is ${inr(alone!.price)}. Shared ${dayW(best.day, 'en')}, only ${inr(best.price)}. Which one?`, `ਇਕੱਲੇ ਗੱਡੀ ${inr(alone!.price)} ਦੀ ਹੈ। ${dayW(best.day, lang)} ਸਾਂਝੀ ਕਰੋ ਤਾਂ ਸਿਰਫ਼ ${inr(best.price)}। ਕਿਹੜਾ ਲਈਏ?`)
        : L(lang, `अकेले गाड़ी ${inr(alone!.price)} की है। बुक कर दूँ?`, `A vehicle alone is ${inr(alone!.price)}. Shall I book it?`, `ਇਕੱਲੇ ਗੱਡੀ ${inr(alone!.price)} ਦੀ ਹੈ। ਬੁੱਕ ਕਰ ਦਿਆਂ?`)
    }
    case 'pick': return L(lang, `वॉलेट में ${inr(r.short)} कम हैं। ${inr(r.top_up)} UPI से जोड़ दूँ?`, `Your wallet is ${inr(r.short)} short. Shall I add ${inr(r.top_up)} by UPI?`, `ਵਾਲਿਟ ਵਿੱਚ ${inr(r.short)} ਘੱਟ ਹਨ। ${inr(r.top_up)} UPI ਨਾਲ ਜੋੜ ਦਿਆਂ?`)
    case 'book': {
      const code = String(r.load?.delivery_code ?? '').split('').join(' ')
      return L(lang, `बुक हो गया! भाड़ा ${inr(r.load.price)} पक्का है, पैसा सांझा के पास सुरक्षित है। डिलीवरी कोड ${code} है।`, `Booked! Your fare ${inr(r.load.price)} is locked and held safely. Your delivery code is ${code}.`, `ਬੁੱਕ ਹੋ ਗਿਆ! ਭਾੜਾ ${inr(r.load.price)} ਪੱਕਾ ਹੈ, ਪੈਸਾ ਸਾਂਝਾ ਕੋਲ ਸੁਰੱਖਿਅਤ ਹੈ। ਡਿਲੀਵਰੀ ਕੋਡ ${code} ਹੈ।`)
    }
    case 'top_up': return L(lang, `${inr(r.added)} जुड़ गए, अब वॉलेट में ${inr(r.wallet)} हैं।${r.picked ? ' अब बुक कर दूँ?' : ''}`, `${inr(r.added)} added; the wallet now has ${inr(r.wallet)}.${r.picked ? ' Shall I book it now?' : ''}`, `${inr(r.added)} ਜੁੜ ਗਏ, ਹੁਣ ਵਾਲਿਟ ਵਿੱਚ ${inr(r.wallet)} ਹਨ।${r.picked ? ' ਹੁਣ ਬੁੱਕ ਕਰ ਦਿਆਂ?' : ''}`)
    case 'cancel_load': return L(lang, `लोड रद्द हो गया।${r.refunded ? ` ${inr(r.refunded)} वापस वॉलेट में आ गए।` : ''}`, `The load is cancelled.${r.refunded ? ` ${inr(r.refunded)} is back in your wallet.` : ''}`, `ਲੋਡ ਰੱਦ ਹੋ ਗਿਆ।${r.refunded ? ` ${inr(r.refunded)} ਵਾਪਸ ਵਾਲਿਟ ਵਿੱਚ ਆ ਗਏ।` : ''}`)
    case 'accept': {
      const s = (r.trip?.stops ?? [])[0]
      return L(lang, `ट्रिप पक्की! पहला माल ${s?.village ?? ''} से, ${s?.farmer ?? ''} जी का।`, `Trip confirmed! First pickup at ${s?.village ?? ''}, from ${s?.farmer ?? ''}.`, `ਟ੍ਰਿਪ ਪੱਕੀ! ਪਹਿਲਾ ਮਾਲ ${s?.village ?? ''} ਤੋਂ, ${s?.farmer ?? ''} ਜੀ ਦਾ।`)
    }
    case 'skip': return r.next_offer
      ? L(lang, `ठीक है। अगला काम: ${r.next_offer.kg} किलो, ${r.next_offer.to}, कमाई ${inr(r.next_offer.fare)}। लेंगे?`, `Okay. Next: ${r.next_offer.kg} kg to ${r.next_offer.to}, you earn ${inr(r.next_offer.fare)}. Take it?`, `ਠੀਕ ਹੈ। ਅਗਲਾ ਕੰਮ: ${r.next_offer.kg} ਕਿੱਲੋ, ${r.next_offer.to}, ਕਮਾਈ ${inr(r.next_offer.fare)}। ਲਓਗੇ?`)
      : L(lang, 'ठीक है। अभी और काम नहीं है, नया आते ही बताऊँगा।', "Okay. No more trips right now; I'll tell you when one comes.", 'ਠੀਕ ਹੈ। ਹਾਲੇ ਹੋਰ ਕੰਮ ਨਹੀਂ, ਨਵਾਂ ਆਉਂਦੇ ਹੀ ਦੱਸਾਂਗਾ।')
    case 'pickup': return r.all_picked
      ? L(lang, `सब माल उठ गया। अब ${r.to} चलिए।`, `All loads picked up. Head to ${r.to} now.`, `ਸਾਰਾ ਮਾਲ ਚੁੱਕਿਆ ਗਿਆ। ਹੁਣ ${r.to} ਚੱਲੋ।`)
      : L(lang, `ठीक है। अगला माल ${r.remaining[0].village} से, ${r.remaining[0].farmer} जी का।`, `Done. Next pickup at ${r.remaining[0].village}, from ${r.remaining[0].farmer}.`, `ਠੀਕ ਹੈ। ਅਗਲਾ ਮਾਲ ${r.remaining[0].village} ਤੋਂ, ${r.remaining[0].farmer} ਜੀ ਦਾ।`)
    case 'deliver': return r.delivered
      ? L(lang, `डिलीवरी पूरी! ${inr(r.earned)} आपके वॉलेट में आ गए।`, `Delivered! ${inr(r.earned)} is in your wallet.`, `ਡਿਲੀਵਰੀ ਪੂਰੀ! ${inr(r.earned)} ਤੁਹਾਡੇ ਵਾਲਿਟ ਵਿੱਚ ਆ ਗਏ।`)
      : L(lang, `ठीक है। अब ${r.still_need_code_from[0]} जी का कोड बताइए।`, `Got it. Now ${r.still_need_code_from[0]}'s code, please.`, `ਠੀਕ ਹੈ। ਹੁਣ ${r.still_need_code_from[0]} ਜੀ ਦਾ ਕੋਡ ਦੱਸੋ।`)
    case 'withdraw': return L(lang, `${inr(r.amount)} आपके UPI में भेज दिए।`, `${inr(r.amount)} sent to your UPI.`, `${inr(r.amount)} ਤੁਹਾਡੇ UPI ਵਿੱਚ ਭੇਜ ਦਿੱਤੇ।`)
    case 'cancel_trip': return L(lang, 'ट्रिप दूसरे ड्राइवर को दे दी है, किसानों को कोई नुकसान नहीं।', 'The trip is handed to another driver; the farmers lose nothing.', 'ਟ੍ਰਿਪ ਦੂਜੇ ਡਰਾਈਵਰ ਨੂੰ ਦੇ ਦਿੱਤੀ ਹੈ, ਕਿਸਾਨਾਂ ਦਾ ਕੋਈ ਨੁਕਸਾਨ ਨਹੀਂ।')
  }
  return okLine(lang)
}
