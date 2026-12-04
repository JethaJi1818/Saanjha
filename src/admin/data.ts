// Saanjha HQ demo data: a made-up network across Ludhiana district, generated deterministically.
// It is NOT linked to the phone prototype's data; it shows what HQ sees when many farmers and drivers use Saanjha.
import { VEHICLES, vehicleFor } from '../data/geo'
import type { VehicleType } from '../data/types'

/* ---------------- map (viewBox 1000 x 620) ---------------- */
export const MANDI_POS: Record<string, [number, number]> = {
  'Jagraon Mandi': [120, 372], 'Ludhiana Mandi': [430, 300], 'Samrala Mandi': [760, 150], 'Khanna Mandi': [868, 352],
}
export const VILLAGE_POS: Record<string, [number, number]> = {
  Kheri: [690, 232], Bhagwanpura: [735, 290], Rampur: [800, 255], Machhiwara: [700, 70], Bhamian: [625, 285], Doraha: [640, 345],
  Payal: [705, 462], Sahnewal: [545, 330], Mullanpur: [300, 300], Raikot: [300, 520], Samrala: [745, 182],
  Ghulal: [598, 140], Hedon: [655, 186], Bhattian: [828, 205], Ikolaha: [925, 262], Rohno: [935, 440], Lalheri: [812, 470],
  Bija: [880, 540], Dehlon: [520, 440], Gill: [460, 392], 'Sidhwan Bet': [172, 222], Hambran: [262, 182], Ladhowal: [362, 172],
  Kotla: [600, 530], Bholapur: [528, 228],
}
export const VILLAGES = Object.keys(VILLAGE_POS)
export const MANDIS = Object.keys(MANDI_POS)
const POS = { ...VILLAGE_POS, ...MANDI_POS }
export const kmBetween = (a: string, b: string) => Math.max(4, Math.round(Math.hypot(POS[a][0] - POS[b][0], POS[a][1] - POS[b][1]) / 9))
export const fareFor = (v: VehicleType, d: number) => Math.round((VEHICLES[v].base + VEHICLES[v].perKm * d) / 50) * 50

/* ---------------- types ---------------- */
export type Lang = 'pa' | 'hi' | 'en'
export type Channel = 'app' | 'saathi' | 'keypad'
export interface HFarmer { id: string; name: string; village: string; phone: string; lang: Lang; channel: Channel; joined: number }
export interface HDriver { id: string; name: string; village: string; vehicle: VehicleType; plate: string; rating: number; online: boolean; joined: number; phone: string }
export type LoadStatus = 'waiting' | 'matched' | 'picked' | 'in_transit' | 'delivered' | 'cancelled'
export type TripStatus = 'open' | 'accepted' | 'picking' | 'in_transit' | 'delivered' | 'cancelled'
export interface HLoad {
  id: string; farmerId: string; crop: string; kg: number; from: string; to: string; createdAt: number; day: number; dayStart: number
  share: boolean; solo: number; price: number; status: LoadStatus; tripId?: string; channel: Channel; payment: 'held' | 'released' | 'refunded'; code: string
}
export interface HTrip {
  id: string; to: string; day: number; dayStart: number; driverId?: string; vehicle: VehicleType; loadIds: string[]; froms: string[]; km: number; fare: number; kg: number
  status: TripStatus; createdAt: number; acceptedAt?: number; pickedAt?: number; deliveredAt?: number; rematched?: boolean; progress: number
}
export type Outcome = 'booked' | 'tracking' | 'question' | 'trip_taken' | 'handed_to_human' | 'dropped'
export interface HCall { id: string; at: number; role: 'farmer' | 'driver'; personId: string; lang: Lang; outcome: Outcome; secs: number; turns: number; latencyMs: number; credits: number; lines: [string, string][] }
export interface HPayout { id: string; at: number; driverId: string; amount: number; upi: string; pending?: boolean }
export type Severity = 'critical' | 'serious' | 'warning' | 'good'
export interface HAlert { id: string; at: number; severity: Severity; title: string; detail: string; ref?: { kind: 'trip' | 'load' | 'driver' | 'farmer'; id: string }; resolved: boolean }

/* ---------------- deterministic randomness ---------------- */
function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const DAY = 864e5
const HOUR = 36e5
const MIN = 6e4

export const CROP_MIX: [string, number][] = [
  ['Potato', 16], ['Cauliflower', 12], ['Peas', 10], ['Wheat', 10], ['Paddy', 7], ['Carrot', 8], ['Mustard greens', 6], ['Cabbage', 5],
  ['Radish', 5], ['Fertiliser', 7], ['Spinach', 4], ['Tomato', 4], ['Other', 6],
]
const GRAIN = new Set(['Wheat', 'Paddy'])
export const PERISHABLE = new Set(['Cauliflower', 'Peas', 'Carrot', 'Mustard greens', 'Cabbage', 'Radish', 'Spinach', 'Tomato'])

const FIRST_M = ['Gurpreet', 'Harjit', 'Kuldeep', 'Sukhdev', 'Balwant', 'Jaswinder', 'Paramjit', 'Harbhajan', 'Manjit', 'Gurdev', 'Amarjit', 'Satnam', 'Jagtar', 'Rajinder', 'Lakhwinder', 'Baldev', 'Surjit', 'Mohinder', 'Darshan', 'Avtar', 'Gurnam', 'Hardeep', 'Navdeep', 'Simranjit', 'Karamjit', 'Ranjit', 'Iqbal', 'Tarsem', 'Joginder', 'Charanjit', 'Bhupinder', 'Nirmal', 'Sarabjit', 'Gurcharan', 'Major', 'Jarnail']
const FIRST_F = ['Manpreet', 'Harpreet', 'Jaspreet', 'Kulwant', 'Gurmeet', 'Rajwinder', 'Paramjeet', 'Sukhwinder']
const SUR = ['Gill', 'Sandhu', 'Grewal', 'Dhillon', 'Sidhu', 'Brar', 'Mann', 'Bains', 'Sekhon', 'Randhawa', 'Cheema', 'Virk', 'Bajwa', 'Toor', 'Hundal']
const OTHER = ['Ramesh Kumar', 'Sunil Kumar', 'Raj Kumar', 'Pawan Kumar', 'Ashok Kumar', 'Vijay Pal']
const DRIVERS_FIRST = ['Balwinder', 'Harpal', 'Jagdish', 'Gurmail', 'Pargat', 'Sukhwinder', 'Kashmir', 'Raju', 'Lovepreet', 'Arshdeep', 'Satpal', 'Jaspal', 'Kulwinder', 'Dalbir', 'Gurjant', 'Sohan', 'Mohan Lal', 'Vicky', 'Happy', 'Bittu', 'Tejinder', 'Jagroop', 'Harvinder']

/* ---------------- the generator ---------------- */
export interface HQData {
  now: number; today: number
  farmers: HFarmer[]; drivers: HDriver[]; loads: HLoad[]; trips: HTrip[]; calls: HCall[]; payouts: HPayout[]; alerts: HAlert[]
  farmer: Record<string, HFarmer>; driver: Record<string, HDriver>; load: Record<string, HLoad>; trip: Record<string, HTrip>
}

/** HQ runs on a demo clock: always inside working hours, so the board is alive whenever it is opened */
export function demoNow(real = Date.now()) {
  const d0 = new Date(real).setHours(0, 0, 0, 0)
  return Math.min(Math.max(real, d0 + 10.5 * 36e5), d0 + 18.5 * 36e5)
}
export function generate(now = demoNow()): HQData {
  const r = mulberry32(20261205)
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]
  const weighted = <T,>(items: [T, number][]) => { const tot = items.reduce((a, [, w]) => a + w, 0); let x = r() * tot; for (const [v, w] of items) { if ((x -= w) <= 0) return v } return items[items.length - 1][0] }
  const today = new Date(now).setHours(0, 0, 0, 0)
  const phone = () => '9' + String(Math.floor(r() * 9) + 1) + String(Math.floor(r() * 1e8)).padStart(8, '0')

  // farmers
  const farmers: HFarmer[] = []
  for (let i = 0; i < 950; i++) {
    const f = r() < 0.1
    const name = r() < 0.06 ? pick(OTHER) : `${f ? pick(FIRST_F) : pick(FIRST_M)} ${f ? 'Kaur' : 'Singh'}${r() < 0.55 ? ' ' + pick(SUR) : ''}`
    const lang = weighted<Lang>([['pa', 60], ['hi', 34], ['en', 6]])
    farmers.push({ id: 'F' + (1001 + i), name, village: pick(VILLAGES), phone: phone(), lang, channel: weighted<Channel>([['app', 52], ['saathi', 32], ['keypad', 16]]), joined: today - Math.floor(r() * 66 + 1) * DAY })
  }
  // a few heavy users so the "top farmers" look real
  const farmerWeight = farmers.map(() => (r() < 0.1 ? 6 : r() < 0.35 ? 2 : 1))
  const cum: number[] = []
  farmerWeight.reduce((a, w, i) => (cum[i] = a + w), 0)
  const pickFarmer = (at: number) => {
    for (let k = 0; ; k++) {
      const x = r() * cum[cum.length - 1]
      let lo = 0, hi = cum.length - 1
      while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < x) lo = mid + 1; else hi = mid }
      if (farmers[lo].joined <= at || k > 8) return lo
    }
  }

  // drivers
  const drivers: HDriver[] = []
  for (let i = 0; i < 46; i++) {
    const vehicle = weighted<VehicleType>([['Tata Ace', 24], ['Mahindra Pickup', 14], ['Tractor trolley', 8]])
    drivers.push({
      id: 'D' + (201 + i), name: `${DRIVERS_FIRST[i % DRIVERS_FIRST.length]}${DRIVERS_FIRST[i % DRIVERS_FIRST.length].includes(' ') ? '' : ' Singh'}${i >= DRIVERS_FIRST.length ? ' ' + pick(SUR) : ''}`,
      village: pick(VILLAGES), vehicle, plate: `PB-${pick(['10', '26', '43', '91'])}-${String.fromCharCode(65 + Math.floor(r() * 26))}${String.fromCharCode(65 + Math.floor(r() * 26))}-${1000 + Math.floor(r() * 9000)}`,
      rating: Math.round((4.1 + r() * 0.85) * 10) / 10, online: r() < 0.62, joined: today - Math.floor(r() * 58 + 4) * DAY, phone: phone(),
    })
  }

  const loads: HLoad[] = []
  const trips: HTrip[] = []
  let ln = 1, tn = 1
  const WEEK = [0.7, 1.15, 1.0, 1.05, 1.15, 1.0, 0.85] // Sun..Sat
  const mandiFor = (v: string) => {
    const ranked = [...MANDIS].sort((a, b) => kmBetween(v, a) - kmBetween(v, b))
    return weighted<string>([[ranked[0], 78], [ranked[1], 22]])
  }

  for (let d = -60; d <= 2; d++) {
    const dayStart = today + d * DAY
    const dow = new Date(dayStart).getDay()
    const n = Math.round((22 + (d + 60) * 0.8) * WEEK[dow] * (0.88 + r() * 0.24))
    const dayLoads: HLoad[] = []
    for (let k = 0; k < n; k++) {
      const f = farmers[pickFarmer(dayStart - DAY)]
      const crop = weighted(CROP_MIX)
      const kg = GRAIN.has(crop) ? Math.round((300 + r() * 1500) / 100) * 100 : crop === 'Fertiliser' ? Math.round((200 + r() * 800) / 50) * 50 : Math.round((100 + r() * 600) / 50) * 50
      const to = mandiFor(f.village)
      let createdAt = dayStart - Math.floor((3 + r() * 34) * HOUR)
      if (createdAt > now) createdAt = now - Math.floor(r() * 20 * HOUR)
      const solo = fareFor(vehicleFor(kg), kmBetween(f.village, to))
      dayLoads.push({
        id: 'L' + String(ln++).padStart(5, '0'), farmerId: f.id, crop, kg, from: f.village, to, createdAt, day: d, dayStart,
        share: r() < 0.8 && kg < 1700, solo, price: solo, status: 'waiting', channel: r() < 0.85 ? f.channel : weighted<Channel>([['app', 50], ['saathi', 35], ['keypad', 15]]),
        payment: 'held', code: String(1000 + Math.floor(r() * 9000)),
      })
    }
    // pool shared loads by mandi, nearest villages together
    for (const m of MANDIS) {
      const left = dayLoads.filter((l) => l.to === m && l.share).sort((a, b) => kmBetween(b.from, m) - kmBetween(a.from, m))
      const groups: HLoad[][] = []
      while (left.length) {
        const seed = left.shift()!
        const g = [seed]
        let kg = seed.kg
        const near = left.filter((l) => l.from === seed.from || kmBetween(l.from, seed.from) <= 12).sort((a, b) => kmBetween(a.from, seed.from) - kmBetween(b.from, seed.from))
        for (const l of near) {
          if (g.length >= 4 || kg + l.kg > 1700) continue
          g.push(l); kg += l.kg; left.splice(left.indexOf(l), 1)
        }
        groups.push(g)
      }
      for (const l of dayLoads.filter((x) => x.to === m && !x.share)) groups.push([l])
      for (const g of groups) {
        const kg = g.reduce((a, x) => a + x.kg, 0)
        const froms = [...new Set(g.map((x) => x.from))]
        const km = Math.max(...froms.map((f) => kmBetween(f, m))) + 2 * (froms.length - 1)
        const vehicle = vehicleFor(kg)
        const fare = fareFor(vehicle, km)
        const w = g.map((x) => x.kg * kmBetween(x.from, m))
        const tw = w.reduce((a, b) => a + b, 0)
        g.forEach((x, i) => { x.price = Math.min(x.solo, Math.round((fare * w[i]) / tw)) })
        const t: HTrip = { id: 'T' + String(tn++).padStart(4, '0'), to: m, day: d, dayStart, vehicle, loadIds: g.map((x) => x.id), froms, km, fare, kg, status: 'open', createdAt: Math.max(...g.map((x) => x.createdAt)), progress: 0 }
        g.forEach((x) => (x.tripId = t.id))
        trips.push(t)
      }
    }
    loads.push(...dayLoads)
  }

  // statuses, drivers, timings
  const capOk = (dr: HDriver, kg: number) => VEHICLES[dr.vehicle].cap >= kg
  // today's board gets a fixed mix so the demo always looks like a working morning
  const todays = trips.filter((t) => t.day === 0).map((t) => ({ t, k: r() })).sort((a, b) => a.k - b.k).map((x) => x.t)
  const MIX: [TripStatus, number][] = [['in_transit', 0.32], ['picking', 0.14], ['accepted', 0.16], ['delivered', 0.2], ['open', 0.18]]
  const todayStatus = new Map<string, TripStatus>()
  todays.forEach((t, i) => { let f = (i + 0.5) / todays.length; for (const [st, w] of MIX) { if ((f -= w) <= 0) { todayStatus.set(t.id, st); break } } })
  for (const t of trips) {
    const ls = t.loadIds.map((id) => loads.find((l) => l.id === id)!)
    const x = r()
    if (t.day < 0) t.status = x < 0.012 ? 'cancelled' : 'delivered'
    else if (t.day === 0) t.status = todayStatus.get(t.id) ?? 'open'
    else t.status = x < 0.5 ? 'open' : 'accepted'
    if (t.status !== 'open' && t.status !== 'cancelled') {
      const exact = drivers.filter((dr) => dr.vehicle === t.vehicle)
      const pool = exact.length ? exact : drivers.filter((dr) => capOk(dr, t.kg))
      const dr = pool[Math.floor(r() * pool.length)]
      t.driverId = dr.id
      const z = Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()) // normal, for a lognormal wait
      const lag = Math.exp(Math.log(35) + 0.8 * z) * MIN // median ~35 min, a long tail past 3 hours
      if (t.day < 0 && r() < 0.025) t.rematched = true
      t.acceptedAt = t.createdAt + lag
    }
    const travel = (1.2 + t.km / 20) * HOUR
    let pickAt = t.dayStart + (6.5 + r() * 3) * HOUR
    if (t.day === 0 && ['picking', 'in_transit', 'delivered'].includes(t.status)) {
      // keep today's board alive whatever the clock says: started trips began in the last few hours
      pickAt = now - (t.status === 'delivered' ? travel + (0.2 + r() * 4) * HOUR : t.status === 'in_transit' ? travel * (0.3 + r() * 0.65) : travel * r() * 0.28)
    }
    if (t.acceptedAt) t.acceptedAt = Math.min(t.acceptedAt, now - 5 * MIN, ['picking', 'in_transit', 'delivered'].includes(t.status) ? pickAt - 15 * MIN : Infinity)
    if (['picking', 'in_transit', 'delivered'].includes(t.status)) t.pickedAt = pickAt
    if (t.status === 'delivered') t.deliveredAt = pickAt + travel
    t.progress = t.status === 'delivered' ? 1 : t.day === 0 && t.pickedAt ? Math.min(0.97, (now - pickAt) / travel) : 0
    ls.forEach((l, i) => {
      l.status = t.status === 'delivered' ? 'delivered' : t.status === 'cancelled' ? 'cancelled' : t.status === 'in_transit' ? 'in_transit' : t.status === 'picking' ? (i === 0 || r() < 0.5 ? 'picked' : 'matched') : t.status === 'accepted' ? 'matched' : 'waiting'
      l.payment = l.status === 'delivered' ? 'released' : l.status === 'cancelled' ? 'refunded' : 'held'
    })
  }
  // nobody books before they joined
  const fById = new Map(farmers.map((f) => [f.id, f]))
  const dById = new Map(drivers.map((d) => [d.id, d]))
  for (const l of loads) { const f = fById.get(l.farmerId)!; if (l.createdAt < f.joined) f.joined = l.createdAt - Math.floor(r() * 3 * DAY) }
  for (const t of trips) if (t.driverId) { const d = dById.get(t.driverId)!; if (t.dayStart < d.joined) d.joined = t.dayStart - Math.floor(r() * 5 * DAY) }
  // a few farmer-side cancellations on otherwise delivered trips
  loads.filter((l) => l.day < 0 && l.status === 'delivered' && r() < 0.015).forEach((l) => { l.status = 'cancelled'; l.payment = 'refunded' })

  // Saathi calls
  const calls: HCall[] = []
  let cn = 1
  const farmerById = Object.fromEntries(farmers.map((f) => [f.id, f]))
  for (let d = -29; d <= 0; d++) {
    const dayStart = today + d * DAY
    const dl = loads.filter((l) => l.dayStart === dayStart || (l.createdAt >= dayStart && l.createdAt < dayStart + DAY))
    const nF = Math.round(dl.length * 0.48), nD = Math.round(trips.filter((t) => t.dayStart === dayStart).length * 0.4)
    for (let k = 0; k < nF + nD; k++) {
      const role = k < nF ? 'farmer' : 'driver'
      const at = dayStart + (6 + r() * 15) * HOUR
      if (at > now) continue
      const person = role === 'farmer' ? farmers[Math.floor(r() * farmers.length)] : drivers[Math.floor(r() * drivers.length)]
      const lang: Lang = role === 'farmer' ? (person as HFarmer).lang : weighted<Lang>([['pa', 64], ['hi', 30], ['en', 6]])
      const outcome: Outcome = role === 'farmer'
        ? weighted<Outcome>([['booked', 47], ['tracking', 21], ['question', 19], ['handed_to_human', 6], ['dropped', 7]])
        : weighted<Outcome>([['trip_taken', 52], ['tracking', 22], ['question', 14], ['handed_to_human', 5], ['dropped', 7]])
      const turns = outcome === 'dropped' ? 1 + Math.floor(r() * 2) : outcome === 'booked' || outcome === 'trip_taken' ? 5 + Math.floor(r() * 6) : 2 + Math.floor(r() * 5)
      calls.push({
        id: 'C' + String(cn++).padStart(5, '0'), at, role, personId: person.id, lang, outcome, turns,
        secs: Math.round(turns * (11 + r() * 9)), latencyMs: Math.round(1300 + r() * 1500 + (r() < 0.05 ? 2500 : 0)),
        credits: Math.round((0.018 + turns * 0.0045) * turns * 1000) / 1000, lines: snippet(role, outcome, lang, r, (person as any).name.split(' ')[0]),
      })
    }
  }
  calls.sort((a, b) => b.at - a.at)

  // payouts: drivers withdraw what they earned every few days
  const payouts: HPayout[] = []
  let pn = 1
  for (const dr of drivers) {
    const earned = trips.filter((t) => t.driverId === dr.id && t.status === 'delivered').sort((a, b) => a.deliveredAt! - b.deliveredAt!)
    let bal = 0, last = today - 61 * DAY
    for (const t of earned) {
      bal += t.fare
      if (t.deliveredAt! - last > (2 + r() * 3) * DAY && bal > 1500) {
        const amt = Math.round((bal * (0.6 + r() * 0.4)) / 100) * 100
        payouts.push({ id: 'P' + String(pn++).padStart(4, '0'), at: t.deliveredAt! + Math.floor(r() * 5 * HOUR), driverId: dr.id, amount: amt, upi: `${dr.phone.slice(-4)}@${pick(['okaxis', 'ybl', 'oksbi', 'paytm'])}` })
        bal -= amt; last = t.deliveredAt!
      }
    }
  }
  payouts.splice(0, payouts.length, ...payouts.filter((p) => p.at < now - 5 * MIN).sort((a, b) => b.at - a.at))
  const stuck = payouts.find((p) => p.at < now - 2 * HOUR)
  if (stuck) { stuck.at = now - 2.2 * HOUR; stuck.pending = true; payouts.sort((a, b) => b.at - a.at) }

  const H: HQData = {
    now, today, farmers, drivers, loads, trips, calls, payouts, alerts: [],
    farmer: farmerById, driver: Object.fromEntries(drivers.map((d) => [d.id, d])),
    load: Object.fromEntries(loads.map((l) => [l.id, l])), trip: Object.fromEntries(trips.map((t) => [t.id, t])),
  }
  H.alerts = makeAlerts(H, r)
  return H
}

function makeAlerts(H: HQData, r: () => number): HAlert[] {
  const out: HAlert[] = []
  let n = 1
  const add = (a: Omit<HAlert, 'id'>) => out.push({ id: 'A' + n++, ...a })
  const waiting = H.loads.filter((l) => l.status === 'waiting' && l.day === 0 && H.now - l.createdAt > 5 * HOUR).sort((a, b) => a.createdAt - b.createdAt)
  waiting.slice(0, 4).forEach((l, i) => add({
    at: Math.min(H.now - (20 + i * 25) * MIN, H.today + 8 * HOUR + i * 20 * MIN), severity: PERISHABLE.has(l.crop) ? 'critical' : 'serious',
    title: `${l.crop} in ${l.from} has no driver on pickup day`, detail: `${l.kg} kg for ${l.to}, booked ${stamp(l.createdAt, H.today)}.${PERISHABLE.has(l.crop) ? ' It can spoil, so find a driver this morning.' : ' Offer it to nearby drivers.'}`,
    ref: { kind: 'load', id: l.id }, resolved: false,
  }))
  H.trips.filter((t) => t.rematched && t.day >= -3).slice(0, 2).forEach((t, i) => add({
    at: (t.acceptedAt ?? t.createdAt) + 2 * HOUR, severity: 'good', title: `Driver dropped trip ${t.id}, re-matched in ${4 + i * 7} minutes`, detail: `${t.loadIds.length} farmers kept their price. No action needed.`, ref: { kind: 'trip', id: t.id }, resolved: true,
  }))
  const busy = H.trips.filter((t) => t.status === 'in_transit').slice(0, 2)
  busy.forEach((t, i) => add({
    at: H.now - (40 + i * 70) * MIN, severity: 'warning', title: `Wrong delivery code tried twice on ${t.id}`, detail: `Driver ${H.driver[t.driverId!]?.name} at ${t.to}. The farmer's code is safe; call both if it happens again.`, ref: { kind: 'trip', id: t.id }, resolved: false,
  }))
  H.calls.filter((c) => c.outcome === 'handed_to_human' && H.now - c.at < DAY).slice(0, 2).forEach((c) => add({
    at: c.at, severity: 'warning', title: `Saathi passed a ${c.role} to the helpline`, detail: `${c.role === 'farmer' ? H.farmer[c.personId]?.name : H.driver[c.personId]?.name} asked for a person. Call back if the helpline missed it.`, ref: { kind: c.role, id: c.personId }, resolved: r() < 0.5,
  }))
  const tomorrow = H.loads.filter((l) => l.day === 1)
  const khanna = tomorrow.filter((l) => l.to === 'Khanna Mandi').length
  add({ at: H.now - 25 * MIN, severity: 'serious', title: `${khanna} loads booked for Khanna Mandi tomorrow`, detail: 'More than drivers online near Khanna can carry. Ask nearby drivers to stay online tomorrow morning.', resolved: false })
  const stuck = H.payouts.find((p) => p.pending)
  if (stuck) add({ at: H.now - 12 * MIN, severity: 'warning', title: `${H.driver[stuck.driverId].name}'s withdrawal is waiting on the bank`, detail: `${inr(stuck.amount)} sent by UPI 2 hours ago. It usually clears on its own; call him if it fails.`, ref: { kind: 'driver', id: stuck.driverId }, resolved: false })
  return out.sort((a, b) => b.at - a.at)
}

/* short call excerpts, so the Saathi page reads like real calls */
function snippet(role: 'farmer' | 'driver', o: Outcome, lang: Lang, r: () => number, name: string): [string, string][] {
  const T: Record<string, Record<Lang, [string, string][]>> = {
    booked: {
      pa: [['user', 'ਮੈਂ 4 ਕੁਇੰਟਲ ਆਲੂ ਖੰਨਾ ਭੇਜਣੇ ਨੇ'], ['ai', `ਠੀਕ ਹੈ ${name} ਜੀ, ਭਾੜਾ ਵੇਖਦਾ ਹਾਂ।`], ['user', 'ਕੱਲ੍ਹ ਵਾਲਾ ਸਸਤਾ ਹੈ ਤਾਂ ਉਹੀ'], ['ai', 'ਬੁੱਕ ਹੋ ਗਿਆ, ਡਿਲੀਵਰੀ ਕੋਡ ਭੇਜ ਦਿੱਤਾ ਹੈ।']],
      hi: [['user', 'दो क्विंटल गोभी लुधियाना मंडी भेजनी है'], ['ai', `जी ${name} जी, कहाँ से उठाना है?`], ['user', 'अपने गाँव से, कल वाला'], ['ai', 'बुक हो गया, भाड़ा पक्का है।']],
      en: [['user', 'I need to send 6 bags of peas to Samrala'], ['ai', 'Sure. Shared tomorrow is the cheapest. Book it?'], ['user', 'Yes please'], ['ai', 'Booked. Your price is locked.']],
    },
    trip_taken: {
      pa: [['user', 'ਕੋਈ ਕੰਮ ਹੈ?'], ['ai', 'ਖੰਨਾ ਮੰਡੀ, 850 ਕਿੱਲੋ, ਤਿੰਨ ਕਿਸਾਨ। ਲਓਗੇ?'], ['user', 'ਹਾਂ ਲੈ ਲੈਂਦਾ ਹਾਂ'], ['ai', 'ਪਹਿਲਾ ਮਾਲ ਖੇੜੀ ਤੋਂ ਹੈ।']],
      hi: [['user', 'आज का काम बताओ'], ['ai', 'लुधियाना मंडी, 1,200 किलो, कमाई अच्छी है। लेंगे?'], ['user', 'हाँ ले लो'], ['ai', 'ट्रिप पक्की, पहला स्टॉप दोराहा।']],
      en: [['user', 'Any trips near Payal?'], ['ai', 'One to Ludhiana Mandi, two farmers. Take it?'], ['user', 'Yes'], ['ai', 'Done. First pickup is Payal.']],
    },
    tracking: {
      pa: [['user', 'ਮੇਰੀ ਗੱਡੀ ਕਿੱਥੇ ਹੈ?'], ['ai', 'ਮਾਲ ਚੁੱਕਿਆ ਗਿਆ ਹੈ, ਮੰਡੀ ਵੱਲ ਜਾ ਰਹੀ ਹੈ।']],
      hi: [['user', 'मेरा माल कहाँ पहुँचा?'], ['ai', 'टेम्पो रास्ते में है, एक घंटे में मंडी पहुँचेगा।']],
      en: [['user', "Where's my load?"], ['ai', "It's on the way to the mandi."]],
    },
    question: {
      pa: [['user', 'ਜੇ ਡਰਾਈਵਰ ਮਨ੍ਹਾ ਕਰ ਦੇਵੇ?'], ['ai', 'ਪੈਸੇ ਸੁਰੱਖਿਅਤ ਰਹਿਣਗੇ, ਉਸੇ ਭਾੜੇ ਤੇ ਹੋਰ ਡਰਾਈਵਰ ਮਿਲੇਗਾ।']],
      hi: [['user', 'पैसा कब कटेगा?'], ['ai', 'बुकिंग पर सांझा के पास रहता है, डिलीवरी कोड के बाद ड्राइवर को जाता है।']],
      en: [['user', 'Can other farmers see my price?'], ['ai', 'No, only how many others share the tempo.']],
    },
    handed_to_human: {
      pa: [['user', 'ਕਿਸੇ ਬੰਦੇ ਨਾਲ ਗੱਲ ਕਰਾਓ'], ['ai', 'ਹੈਲਪਲਾਈਨ ਨਾਲ ਜੋੜ ਰਿਹਾ ਹਾਂ।']],
      hi: [['user', 'किसी इंसान से बात करवाओ'], ['ai', 'हेल्पलाइन से जोड़ रहा हूँ।']],
      en: [['user', 'Can I talk to a person?'], ['ai', 'Connecting you to the helpline.']],
    },
    dropped: { pa: [['ai', `ਸਤ ਸ੍ਰੀ ਅਕਾਲ ${name} ਜੀ, ਦੱਸੋ?`]], hi: [['ai', `नमस्ते ${name} जी, बताइए?`]], en: [['ai', `Hello ${name} ji, how can I help?`]] },
  }
  void r
  return (T[o] ?? T.question)[lang] ?? T.question.en
}

/* ---------------- one shared instance ---------------- */
let cache: HQData | undefined
export const hq = () => (cache ??= generate())

/* ---------------- small helpers for pages ---------------- */
export const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN')
export const compactInr = (n: number) => (n >= 1e7 ? `₹${(n / 1e7).toFixed(2)} Cr` : n >= 1e5 ? `₹${(n / 1e5).toFixed(1)} L` : inr(n))
export const num = (n: number) => Math.round(n).toLocaleString('en-IN')
export const tonnes = (kg: number) => (kg >= 1000 ? `${(kg / 1000).toLocaleString('en-IN', { maximumFractionDigits: 1 })} t` : `${kg} kg`)
export const dateShort = (t: number) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
export const timeShort = (t: number) => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
export function ago(t: number, now = Date.now()) {
  const m = Math.round((now - t) / MIN)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h ago`
  return `${Math.round(h / 24)} d ago`
}
/** a time, with the day spelled out when it is not today */
export function stamp(at: number, today: number) {
  const t = timeShort(at)
  if (at >= today && at < today + DAY) return t
  if (at >= today - DAY && at < today) return `yesterday ${t}`
  if (at >= today + DAY && at < today + 2 * DAY) return `tomorrow ${t}`
  return `${dateShort(at)}, ${t}`
}
export const dayName = (d: number) => (d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : d === -1 ? 'Yesterday' : d === 2 ? 'Day after' : '')
export const TRIP_STATUS: Record<TripStatus, string> = { open: 'Looking for driver', accepted: 'Driver assigned', picking: 'Collecting', in_transit: 'On the way', delivered: 'Delivered', cancelled: 'Cancelled' }
export const LOAD_STATUS: Record<LoadStatus, string> = { waiting: 'Waiting', matched: 'Driver assigned', picked: 'Picked up', in_transit: 'On the way', delivered: 'Delivered', cancelled: 'Cancelled' }
export const CHANNEL: Record<Channel, string> = { app: 'App', saathi: 'Saathi call', keypad: 'Keypad call' }
export const LANG: Record<Lang, string> = { pa: 'Punjabi', hi: 'Hindi', en: 'English' }
export const OUTCOME: Record<Outcome, string> = { booked: 'Booked a load', trip_taken: 'Took a trip', tracking: 'Tracked a load', question: 'Asked a question', handed_to_human: 'Passed to helpline', dropped: 'Hung up early' }
export { DAY, HOUR, MIN }

/** loads whose trip day falls in [from, to] day offsets */
export const loadsInRange = (H: HQData, from: number, to: number) => H.loads.filter((l) => l.day >= from && l.day <= to)
export const tripsInRange = (H: HQData, from: number, to: number) => H.trips.filter((t) => t.day >= from && t.day <= to)
