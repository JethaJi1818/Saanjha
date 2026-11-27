import { useSyncExternalStore } from 'react'
import { VEHICLES, vehicleFor, km, HINDI } from './geo'
import { fareFor, poolFor, split, soloFare, tripKm } from './pricing'
import type { Load, Message, Notice, PastTrip, ReturnLoad, State, Trip, TripStatus, User, Wallet } from './types'
import { code4, inr, uid } from '../lib'

const KEY = 'saanjha:v1'
const H = 3600_000, D = 24 * H

export const SIM_DRIVERS = [
  { id: 'sim-satnam', name: 'Satnam Singh', vehicle: 'Tata Ace' as const, number: 'PB-10-M-1177', phone: '9815011177' },
  { id: 'sim-gurdev', name: 'Gurdev Singh', vehicle: 'Mahindra Pickup' as const, number: 'PB-11-C-3390', phone: '9815033390' },
  { id: 'sim-jagtar', name: 'Jagtar Singh', vehicle: 'Tractor trolley' as const, number: 'PB-10-R-6603', phone: '9815066603' },
]

const RETURNS: Omit<ReturnLoad, 'id' | 'status'>[] = [
  { from: 'Khanna Mandi', to: 'Samrala', kg: 600, what: 'Urea', dealer: 'Gill Fertilisers', pay: 900 },
  { from: 'Ludhiana Mandi', to: 'Machhiwara', kg: 300, what: 'PVC pipes', dealer: 'Sharma Pipes', pay: 800 },
  { from: 'Ludhiana Mandi', to: 'Doraha', kg: 400, what: 'Seed', dealer: 'Kisan Seed Store', pay: 700 },
  { from: 'Samrala Mandi', to: 'Kheri', kg: 500, what: 'DAP fertiliser', dealer: 'Punjab Agro Inputs', pay: 600 },
  { from: 'Jagraon Mandi', to: 'Mullanpur', kg: 500, what: 'Cattle feed', dealer: 'Mehta Feeds', pay: 650 },
]
const returnFor = (mandi: string): ReturnLoad | undefined => {
  const r = RETURNS.find((x) => x.from === mandi)
  return r ? { ...r, id: uid('r-'), status: 'offered' } : undefined
}

function seedLoad(name: string, from: string, to: string, kg: number, crop: string, day: number, windowEnd: number): Load {
  return { id: uid('l-'), farmerId: 'seed', farmerName: name, crop, kg, from, to, day, windowEnd, share: true, quoted: 0, soloFare: soloFare(kg, from, to), status: 'searching', createdAt: Date.now() - 3 * H, deliveryCode: code4(), payment: 'held', seed: true }
}

function makeTrip(loads: Load[], to: string, day: number, opts: Partial<Trip> = {}): Trip {
  const total = loads.reduce((a, l) => a + l.kg, 0)
  const vehicleType = vehicleFor(total)
  const distance = tripKm(loads.map((l) => l.from), to)
  const fare = fareFor(vehicleType, distance)
  const shares = split(loads.map((l) => ({ from: l.from, kg: l.kg })), to, fare)
  loads.forEach((l, i) => { if (l.seed) l.quoted = shares[i] })
  return { id: uid('t-'), loadIds: loads.map((l) => l.id), to, day, vehicleType, fare, km: distance, status: 'open', pickedLoadIds: [], skippedBy: [], history: [{ status: 'open', at: Date.now() }], createdAt: Date.now(), returnLoad: returnFor(to), ...opts }
}

function seed(): State {
  const now = Date.now()
  const users: User[] = [
    { id: 'u-gurpreet', role: 'farmer', name: 'Gurpreet Singh', phone: '9814000001', village: 'Kheri' },
    { id: 'u-balwinder', role: 'driver', name: 'Balwinder Singh', phone: '9815000002', village: 'Samrala', vehicle: { type: 'Tata Ace', number: 'PB-10-AK-2041' }, online: true, upi: 'balwinder@upi' },
  ]
  const waiting: Load[] = [
    seedLoad('Paramjit', 'Rampur', 'Khanna Mandi', 300, 'Wheat', 0, 0),
    seedLoad('Sukhdev', 'Bhagwanpura', 'Khanna Mandi', 250, 'Wheat', 1, 2),
    seedLoad('Ramesh', 'Rampur', 'Khanna Mandi', 200, 'Wheat', 1, 2),
    seedLoad('Jaswant', 'Kheri', 'Khanna Mandi', 150, 'Wheat', 2, 2),
    seedLoad('Harpreet', 'Kheri', 'Samrala Mandi', 300, 'Paddy', 0, 1),
    seedLoad('Gurnam', 'Bhagwanpura', 'Samrala Mandi', 350, 'Paddy', 1, 2),
    seedLoad('Mohinder', 'Rampur', 'Samrala Mandi', 200, 'Paddy', 2, 2),
    seedLoad('Kuldeep', 'Doraha', 'Ludhiana Mandi', 300, 'Vegetables', 0, 1),
    seedLoad('Harjit', 'Sahnewal', 'Ludhiana Mandi', 260, 'Vegetables', 1, 2),
    seedLoad('Bhupinder', 'Payal', 'Ludhiana Mandi', 250, 'Wheat', 2, 2),
    seedLoad('Baljit', 'Mullanpur', 'Jagraon Mandi', 350, 'Wheat', 0, 1),
    seedLoad('Tarsem', 'Raikot', 'Jagraon Mandi', 300, 'Wheat', 1, 2),
    seedLoad('Navdeep', 'Mullanpur', 'Jagraon Mandi', 150, 'Wheat', 2, 2),
  ]
  const potato = [seedLoad('Amandeep', 'Machhiwara', 'Ludhiana Mandi', 450, 'Potato', 1, 1), seedLoad('Kulwant', 'Bhamian', 'Ludhiana Mandi', 380, 'Potato', 1, 1)]
  const paddy = [seedLoad('Satwinder', 'Payal', 'Khanna Mandi', 400, 'Paddy', 0, 0), seedLoad('Lakhwinder', 'Doraha', 'Khanna Mandi', 350, 'Paddy', 0, 0)]
  const t1 = makeTrip(paddy, 'Khanna Mandi', 0)
  const t2 = makeTrip(potato, 'Ludhiana Mandi', 1)
  ;[...paddy].forEach((l) => (l.tripId = t1.id))
  ;[...potato].forEach((l) => (l.tripId = t2.id))
  const past: PastTrip[] = [
    { id: 'p1', at: now - 0.4 * D, route: 'Kheri → Samrala Mandi', km: 18, pay: 1500, kg: 900 },
    { id: 'p2', at: now - 1.3 * D, route: 'Machhiwara → Ludhiana Mandi', km: 38, pay: 2250, kg: 820 },
    { id: 'p3', at: now - 1.4 * D, route: 'Return: Ludhiana Mandi → Doraha', km: 24, pay: 700, kg: 400 },
    { id: 'p4', at: now - 2.5 * D, route: 'Doraha → Ludhiana Mandi', km: 24, pay: 1700, kg: 700 },
    { id: 'p5', at: now - 4.2 * D, route: 'Rampur → Khanna Mandi', km: 39, pay: 2300, kg: 950 },
    { id: 'p6', at: now - 4.4 * D, route: 'Return: Khanna Mandi → Samrala', km: 25, pay: 900, kg: 600 },
  ]
  const wallets: Record<string, Wallet> = {
    'u-gurpreet': { balance: 5000, held: 0, txns: [{ id: uid(), at: now - 2 * D, amount: 5000, kind: 'topup', note: 'Added from UPI (PhonePe)' }] },
    'u-balwinder': { balance: 2350, held: 0, txns: [
      { id: uid(), at: now - 0.4 * D, amount: 1500, kind: 'earning', note: 'Trip: Kheri → Samrala Mandi' },
      { id: uid(), at: now - 1 * D, amount: -6000, kind: 'withdraw', note: 'Withdrawn to UPI balwinder@upi' },
      { id: uid(), at: now - 1.3 * D, amount: 2950, kind: 'earning', note: 'Trip + return load, Ludhiana' },
      { id: uid(), at: now - 4.2 * D, amount: 3900, kind: 'earning', note: 'Trips this week' },
    ] },
  }
  const notices: Notice[] = [
    { id: uid(), userId: 'u-gurpreet', text: 'Welcome to Saanjha! Tap the big mic and just say what you want to send.', at: now - D, read: false, tone: 'info' },
    { id: uid(), userId: 'u-balwinder', text: '2 new trips near you. Accept with one tap, or skip; skipping never counts against you.', at: now - H, read: false, tone: 'info' },
  ]
  return { v: 1, users, loads: [...waiting, ...potato, ...paddy], trips: [t1, t2], wallets, messages: [], notices, pastTrips: { 'u-balwinder': past }, settings: { autoMatch: false, voiceLang: 'hi' } }
}

let state: State = load()
const listeners = new Set<() => void>()
function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) { const s = JSON.parse(raw); if (s.v === 1) return s }
  } catch {}
  return seed()
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch {
    // storage full (voice notes): drop oldest audio and retry
    state.messages = state.messages.map((m, i) => (i < state.messages.length - 4 && m.audio ? { ...m, audio: undefined } : m))
    try { localStorage.setItem(KEY, JSON.stringify(state)) } catch {}
  }
}
function commit() { state = { ...state }; save(); listeners.forEach((l) => l()) }

export function useStore(): State {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, () => state)
}
export const getState = () => state

/* ---------- helpers ---------- */
export const me = () => state.users.find((u) => u.id === state.sessionId)
export const wallet = (id: string): Wallet => (state.wallets[id] ??= { balance: 0, held: 0, txns: [] })
export const loadById = (id: string) => state.loads.find((l) => l.id === id)
export const tripById = (id?: string) => state.trips.find((t) => t.id === id)
export const tripLoads = (t: Trip) => t.loadIds.map((id) => loadById(id)!).filter(Boolean)
export const tripKg = (t: Trip) => tripLoads(t).reduce((a, l) => a + l.kg, 0)
export const place = (p: string, hi = false) => (hi ? HINDI[p] ?? p : p)

function notify(userId: string, text: string, link?: string, tone: Notice['tone'] = 'info') {
  if (!state.users.some((u) => u.id === userId)) return
  state.notices = [{ id: uid(), userId, text, at: Date.now(), read: false, link, tone }, ...state.notices].slice(0, 80)
}
function txn(userId: string, amount: number, kind: Wallet['txns'][number]['kind'], note: string) {
  const w = wallet(userId)
  w.txns = [{ id: uid(), at: Date.now(), amount, kind, note }, ...w.txns]
}
function setTrip(t: Trip, status: TripStatus, note?: string) {
  t.status = status
  t.history = [...t.history, { status, at: Date.now(), note }]
}
const realLoads = (t: Trip) => tripLoads(t).filter((l) => !l.seed)

/* ---------- session ---------- */
export function findUser(phone: string, role: string) {
  const p = phone.replace(/\D/g, '').slice(-10)
  return state.users.find((u) => u.phone === p && u.role === role)
}
export function createUser(u: Omit<User, 'id'>) {
  const user: User = { ...u, phone: u.phone.replace(/\D/g, '').slice(-10), id: uid('u-') }
  state.users = [...state.users, user]
  state.wallets[user.id] = user.role === 'farmer'
    ? { balance: 3000, held: 0, txns: [{ id: uid(), at: Date.now(), amount: 3000, kind: 'topup', note: 'Welcome credit (demo)' }] }
    : { balance: 0, held: 0, txns: [] }
  if (user.role === 'driver') user.online = true
  notify(user.id, user.role === 'farmer' ? 'Welcome to Saanjha! Tap the big mic and just say what you want to send.' : 'Welcome! New trips near you will appear here. You choose every load.')
  commit()
  return user
}
export function login(id: string) { state.sessionId = id; commit() }
export function logout() { state.sessionId = undefined; commit() }
export function updateMe(patch: Partial<User>) {
  state.users = state.users.map((u) => (u.id === state.sessionId ? { ...u, ...patch } : u))
  commit()
}
export function setSetting<K extends keyof State['settings']>(k: K, v: State['settings'][K]) { state.settings = { ...state.settings, [k]: v }; commit() }
export function resetDemo() { const keep = state.sessionId; state = seed(); if (keep && state.users.some((u) => u.id === keep)) state.sessionId = keep; commit() }

/* ---------- farmer ---------- */
export function waitingLoads() { return state.loads.filter((l) => l.seed && l.status === 'searching' && !l.tripId) }

export function postLoad(input: { crop: string; kg: number; from: string; to: string; day: number; share: boolean; price: number; byCall?: boolean; farmerId?: string; farmerName?: string }) {
  const u = input.farmerId ? state.users.find((x) => x.id === input.farmerId) : me()
  const farmerId = u?.id ?? input.farmerId ?? 'call'
  const w = wallet(farmerId)
  if (!input.byCall && w.balance < input.price) throw new Error('Not enough balance in wallet')
  const load: Load = {
    id: uid('l-'), farmerId, farmerName: u?.name ?? input.farmerName ?? 'Farmer', crop: input.crop, kg: input.kg, from: input.from, to: input.to,
    day: input.day, windowEnd: input.day, share: input.share, quoted: input.price, soloFare: soloFare(input.kg, input.from, input.to),
    status: 'searching', createdAt: Date.now(), deliveryCode: code4(), payment: input.byCall ? 'none' : 'held', byCall: input.byCall,
  }
  let members: Load[] = [load]
  if (input.share) {
    const p = poolFor(load, input.day, waitingLoads())
    members = [load, ...p.chosen]
  }
  const trip = makeTrip(members, input.to, input.day)
  // the shipper's price is locked: never charge more than quoted
  const myShare = split(members.map((m) => ({ from: m.from, kg: m.kg })), input.to, trip.fare)[0]
  load.quoted = Math.min(input.price, myShare)
  members.forEach((m) => (m.tripId = trip.id))
  state.loads = [...state.loads, load]
  state.trips = [trip, ...state.trips]
  if (!input.byCall) {
    w.balance -= load.quoted
    w.held += load.quoted
    txn(farmerId, -load.quoted, 'held', `Held safely for load #${load.id.slice(2, 6).toUpperCase()} (released to driver on delivery)`)
    notify(farmerId, members.length > 1
      ? `Shared trip ready: you + ${members.length - 1} neighbour${members.length > 2 ? 's' : ''} to ${input.to}. Price locked at ${inr(load.quoted)}. Finding a driver…`
      : `Load posted to ${input.to}. Price locked at ${inr(load.quoted)}. Finding a driver…`, `/farmer/load/${load.id}`, 'good')
  }
  state.users.filter((x) => x.role === 'driver' && x.online).forEach((d) => notify(d.id, `New trip: ${trip.loadIds.length > 1 ? 'shared, ' : ''}${tripKgOf(members)} kg to ${input.to}, ${inr(trip.fare)}`, '/driver'))
  commit()
  return load
}
const tripKgOf = (ls: Load[]) => ls.reduce((a, l) => a + l.kg, 0)

export function cancelLoad(loadId: string) {
  const l = loadById(loadId)
  if (!l || !['searching', 'matched'].includes(l.status)) return
  l.status = 'cancelled'
  if (l.payment === 'held') refund(l, 'Load cancelled, full refund')
  const t = tripById(l.tripId)
  if (t) {
    t.loadIds = t.loadIds.filter((id) => id !== l.id)
    if (!t.driverId && realLoads(t).length === 0) {
      // nobody real left: give the neighbours back to the waiting pool
      tripLoads(t).forEach((x) => { x.tripId = undefined; x.status = 'searching' })
      setTrip(t, 'cancelled', 'Shipper cancelled')
    } else if (t.driverId && !t.simulated) {
      notify(t.driverId, `${l.farmerName} cancelled their ${l.kg} kg. Skip that stop.`, `/driver/trip/${t.id}`, 'warn')
    }
  }
  commit()
}
function refund(l: Load, note: string, amount = l.quoted) {
  const w = wallet(l.farmerId)
  w.held -= amount
  w.balance += amount
  txn(l.farmerId, amount, 'refund', note)
  if (amount === l.quoted) l.payment = 'refunded'
}

export function topUp(amount: number, via: string) {
  const id = state.sessionId!
  wallet(id).balance += amount
  txn(id, amount, 'topup', `Added from UPI (${via})`)
  commit()
}
export function withdraw(amount: number, upi: string) {
  const id = state.sessionId!
  const w = wallet(id)
  if (amount > w.balance) throw new Error('Amount is more than your balance')
  w.balance -= amount
  txn(id, -amount, 'withdraw', `Withdrawn to UPI ${upi}`)
  notify(id, `${inr(amount)} sent to ${upi}. It reaches your bank in a few seconds.`, '/wallet', 'good')
  commit()
}

/* ---------- driver ---------- */
export function offersFor(driverId: string) {
  return state.trips.filter((t) => t.status === 'open' && !t.skippedBy.includes(driverId))
}
export function acceptTrip(tripId: string, withReturn: boolean) {
  const d = me()!
  const t = tripById(tripId)!
  const cap = VEHICLES[d.vehicle?.type ?? 'Tata Ace'].cap
  if (tripKg(t) > cap) throw new Error(`This trip needs a ${t.vehicleType}. Your vehicle carries ${cap} kg.`)
  if (state.trips.some((x) => x.driverId === d.id && ['accepted', 'picking', 'in_transit'].includes(x.status))) throw new Error('Finish your current trip first.')
  Object.assign(t, { driverId: d.id, driverName: d.name, vehicleNo: d.vehicle?.number, simulated: false, acceptedAt: Date.now() })
  if (t.returnLoad) t.returnLoad.status = withReturn ? 'accepted' : 'offered'
  if (!withReturn) t.returnLoad = undefined
  setTrip(t, 'accepted', `Accepted by ${d.name}`)
  tripLoads(t).forEach((l) => { l.status = 'matched'; notify(l.farmerId, `${d.name}'s ${d.vehicle?.type} (${d.vehicle?.number}) will pick up your ${l.crop.toLowerCase()} ${dayWord(t.day)} at 7:30 AM.`, `/farmer/load/${l.id}`, 'good') })
  notify(d.id, `Trip accepted. ${tripLoads(t).length} pickup${tripLoads(t).length > 1 ? 's' : ''}, then ${t.to}.`, `/driver/trip/${t.id}`, 'good')
  commit()
}
const dayWord = (d: number) => (d === 0 ? 'today' : d === 1 ? 'tomorrow' : 'day after tomorrow')

export function skipTrip(tripId: string) {
  const t = tripById(tripId)!
  t.skippedBy = [...t.skippedBy, state.sessionId!]
  commit()
}
export function pickUp(tripId: string, loadId: string) {
  const t = tripById(tripId)!
  const l = loadById(loadId)!
  if (t.pickedLoadIds.includes(loadId)) return
  t.pickedLoadIds = [...t.pickedLoadIds, loadId]
  l.status = 'picked'
  notify(l.farmerId, `Your ${l.kg} kg ${l.crop.toLowerCase()} has been picked up from ${l.from}.`, `/farmer/load/${l.id}`, 'good')
  const live = tripLoads(t).filter((x) => x.status !== 'cancelled')
  if (live.every((x) => t.pickedLoadIds.includes(x.id))) {
    setTrip(t, 'in_transit', `On the way to ${t.to}`)
    live.forEach((x) => { x.status = 'in_transit'; notify(x.farmerId, `On the way to ${x.to}. Share your delivery code ${x.deliveryCode} only when it arrives.`, `/farmer/load/${x.id}`) })
  } else if (t.status === 'accepted') setTrip(t, 'picking', 'Collecting loads')
  commit()
}
export function deliver(tripId: string, codes: Record<string, string>) {
  const t = tripById(tripId)!
  for (const l of realLoads(t).filter((x) => x.status !== 'cancelled' && !x.byCall)) {
    if ((codes[l.id] ?? '').trim() !== l.deliveryCode) throw new Error(`Wrong delivery code for ${l.farmerName}. Ask them for the 4-digit code in their app.`)
  }
  completeTrip(t)
  commit()
}
function completeTrip(t: Trip) {
  setTrip(t, 'delivered', `Delivered at ${t.to}`)
  const live = tripLoads(t).filter((l) => l.status !== 'cancelled')
  live.forEach((l) => {
    l.status = 'delivered'
    if (l.payment === 'held') {
      l.payment = 'released'
      if (!l.seed) {
        wallet(l.farmerId).held -= l.quoted
        txn(l.farmerId, 0, 'released', `${inr(l.quoted)} released to driver ${t.driverName} after delivery`)
        notify(l.farmerId, `Delivered at ${l.to}! ${inr(l.quoted)} paid to ${t.driverName}. You saved ${inr(Math.max(0, l.soloFare - l.quoted))} by sharing.`, `/farmer/load/${l.id}`, 'good')
      }
    }
  })
  if (t.driverId && !t.simulated) {
    const pay = t.fare
    wallet(t.driverId).balance += pay
    txn(t.driverId, pay, 'earning', `Trip: ${tripRoute(t)}`)
    ;(state.pastTrips[t.driverId] ??= []).unshift({ id: t.id, at: Date.now(), route: tripRoute(t), km: t.km, pay, kg: live.reduce((a, l) => a + l.kg, 0) })
    notify(t.driverId, `${inr(pay)} added to your wallet for ${tripRoute(t)}.${t.returnLoad?.status === 'accepted' ? ` Next: pick up ${t.returnLoad.what.toLowerCase()} for the ride home.` : ''}`, `/driver/trip/${t.id}`, 'good')
  }
}
export const tripRoute = (t: Trip) => [...new Set(tripLoads(t).map((l) => l.from))].join(' → ') + ' → ' + t.to

export function returnStep(tripId: string) {
  const t = tripById(tripId)!
  const r = t.returnLoad
  if (!r || !t.driverId) return
  if (r.status === 'accepted') r.status = 'picked'
  else if (r.status === 'picked') {
    r.status = 'delivered'
    wallet(t.driverId).balance += r.pay
    txn(t.driverId, r.pay, 'earning', `Return load: ${r.what} to ${r.to}`)
    ;(state.pastTrips[t.driverId] ??= []).unshift({ id: r.id, at: Date.now(), route: `Return: ${r.from} → ${r.to}`, km: km(r.to, r.from), pay: r.pay, kg: r.kg })
    notify(t.driverId, `${inr(r.pay)} added for the return load. No empty ride home today!`, '/driver/trips', 'good')
  }
  commit()
}

export function cancelByDriver(tripId: string, reason: string) {
  const t = tripById(tripId)!
  const old = t.driverName
  const oldId = t.driverId!
  const kg = tripKg(t)
  const sim = SIM_DRIVERS.find((s) => VEHICLES[s.vehicle].cap >= kg)!
  // re-match at the same price or less
  const newFare = Math.min(t.fare, fareFor(sim.vehicle === 'Tata Ace' ? t.vehicleType : sim.vehicle, t.km))
  const saving = t.fare - newFare
  Object.assign(t, { driverId: sim.id, driverName: sim.name, vehicleNo: sim.number, simulated: true, acceptedAt: Date.now(), rematchedFrom: old, fare: newFare })
  if (t.returnLoad) t.returnLoad = undefined
  t.pickedLoadIds = []
  setTrip(t, 'accepted', `${old} cancelled (${reason}). Re-matched to ${sim.name}`)
  tripLoads(t).forEach((l) => {
    l.status = 'matched'
    const cut = saving > 0 ? Math.round((saving * l.quoted) / (t.fare + saving)) : 0
    if (cut > 0 && !l.seed && l.payment === 'held') { refund(l, `Re-match was cheaper: ${inr(cut)} back`, cut); l.quoted -= cut }
    notify(l.farmerId, `${old} cancelled. Re-matched in seconds to ${sim.name} (${sim.number}). ${cut > 0 ? `Your price dropped to ${inr(l.quoted)}.` : `Same price, ${inr(l.quoted)}.`} No action needed.`, `/farmer/load/${l.id}`, 'warn')
  })
  notify(oldId, `Trip handed to ${sim.name}. The farmers were re-matched at no extra cost.`, '/driver', 'info')
  commit()
}

/* ---------- chat & calls ---------- */
const REPLIES = ['Haan ji, main time par pahunch jaunga.', 'Ji, bori tayaar rakhna.', 'Theek hai ji, 10 minute mein pahunch raha hoon.', 'Ji, samajh gaya.']
export function sendMessage(tripId: string, m: { kind: 'text' | 'voice'; text?: string; audio?: string; seconds?: number }) {
  const u = me()!
  state.messages = [...state.messages, { id: uid('m-'), tripId, fromId: u.id, fromName: u.name, at: Date.now(), ...m }]
  const t = tripById(tripId)
  commit()
  if (t?.simulated && u.role === 'farmer') {
    setTimeout(() => {
      state.messages = [...state.messages, { id: uid('m-'), tripId, fromId: t.driverId!, fromName: t.driverName!, kind: 'text', text: REPLIES[Math.floor(Math.random() * REPLIES.length)], at: Date.now() }]
      commit()
    }, 2500)
  }
}
export const messagesFor = (tripId: string): Message[] => state.messages.filter((m) => m.tripId === tripId)
export function markRead() {
  state.notices = state.notices.map((n) => (n.userId === state.sessionId ? { ...n, read: true } : n))
  commit()
}

/* ---------- phone-call add-on ---------- */
export function registerByCall(name: string, village: string, vehicle: User['vehicle'], phone: string) {
  const u = createUser({ role: 'driver', name, phone, village, vehicle, joinedByCall: true })
  return u
}

/* ---------- simulation ---------- */
export function tick() {
  let changed = false
  const now = Date.now()
  for (const t of state.trips) {
    if (t.status === 'open' && state.settings.autoMatch && realLoads(t).length && now - t.createdAt > 12_000) {
      const kg = tripKg(t)
      const sim = SIM_DRIVERS.find((s) => VEHICLES[s.vehicle].cap >= kg)!
      Object.assign(t, { driverId: sim.id, driverName: sim.name, vehicleNo: sim.number, simulated: true, acceptedAt: now })
      t.returnLoad = undefined
      setTrip(t, 'accepted', `Auto-matched to ${sim.name}`)
      tripLoads(t).forEach((l) => { l.status = 'matched'; notify(l.farmerId, `${sim.name}'s ${sim.vehicle} (${sim.number}) will pick up your ${l.crop.toLowerCase()}.`, `/farmer/load/${l.id}`, 'good') })
      changed = true
    }
    if (!t.simulated || !t.acceptedAt) continue
    const el = (now - t.acceptedAt) / 1000
    const live = tripLoads(t).filter((l) => l.status !== 'cancelled')
    if (t.status === 'accepted' && el > 20) { setTrip(t, 'picking', 'Collecting loads'); changed = true }
    if (t.status === 'picking') {
      const n = Math.min(live.length, Math.floor((el - 20) / 8) + 1)
      live.slice(0, n).forEach((l) => {
        if (!t.pickedLoadIds.includes(l.id)) { t.pickedLoadIds.push(l.id); l.status = 'picked'; notify(l.farmerId, `Your ${l.kg} kg ${l.crop.toLowerCase()} has been picked up from ${l.from}.`, `/farmer/load/${l.id}`, 'good'); changed = true }
      })
      if (n >= live.length && el > 20 + live.length * 8) { setTrip(t, 'in_transit', `On the way to ${t.to}`); live.forEach((l) => (l.status = 'in_transit')); changed = true }
    }
    if (t.status === 'in_transit' && el > 20 + live.length * 8 + 45) { completeTrip(t); changed = true }
  }
  if (changed) commit()
}

export function tripProgress(t: Trip): number {
  // 0 = at first pickup, 1 = at mandi
  const live = tripLoads(t).filter((l) => l.status !== 'cancelled')
  if (t.status === 'delivered') return 1
  if (t.status === 'in_transit') {
    if (t.simulated && t.acceptedAt) {
      const start = 20 + live.length * 8
      const el = (Date.now() - t.acceptedAt) / 1000 - start
      return Math.min(0.97, 0.5 + (el / 45) * 0.5)
    }
    const since = Date.now() - ([...t.history].reverse().find((h) => h.status === 'in_transit')?.at ?? Date.now())
    return Math.min(0.95, 0.5 + since / 180_000)
  }
  if (t.status === 'picking') return Math.min(0.45, (t.pickedLoadIds.length / Math.max(1, live.length)) * 0.45)
  return 0
}

export function acceptByCall(tripId: string, userId: string) {
  const d = state.users.find((u) => u.id === userId)!
  const t = tripById(tripId)!
  Object.assign(t, { driverId: d.id, driverName: d.name, vehicleNo: d.vehicle?.number, simulated: true, acceptedAt: Date.now() })
  t.returnLoad = undefined
  setTrip(t, 'accepted', `Accepted by phone call (${d.name})`)
  tripLoads(t).forEach((l) => { l.status = 'matched'; notify(l.farmerId, `${d.name} (${d.vehicle?.number}) accepted your trip by phone call.`, `/farmer/load/${l.id}`, 'good') })
  commit()
}
