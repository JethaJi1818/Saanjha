import { km, VEHICLES, vehicleFor } from './geo'
import type { Load, VehicleType } from './types'

export const round = (n: number, to: number) => Math.round(n / to) * to

export function fareFor(vehicle: VehicleType, distance: number) {
  const v = VEHICLES[vehicle]
  return round(v.base + v.perKm * distance, 50)
}

export function soloFare(kg: number, from: string, to: string) {
  return fareFor(vehicleFor(kg), km(from, to))
}

export type Part = { from: string; kg: number }

// Fare split: each shipper pays in proportion to weight × distance
export function split(parts: Part[], to: string, fare: number) {
  const w = parts.map((p) => p.kg * km(p.from, to))
  const total = w.reduce((a, b) => a + b, 0) || 1
  return w.map((x) => Math.round((fare * x) / total))
}

export function tripKm(froms: string[], to: string) {
  return Math.max(...froms.map((f) => km(f, to)))
}

// Pick the set of neighbours (same mandi, ready by `day`) that fits the vehicle and gives the shipper the lowest share
export function poolFor(load: { kg: number; from: string; to: string }, day: number, waiting: Load[]) {
  const vehicle = vehicleFor(load.kg)
  const cap = VEHICLES[vehicle].cap
  const cands = waiting
    .filter((l) => l.to === load.to && l.status === 'searching' && !l.tripId && l.day <= day && l.windowEnd >= day)
    .sort((a, b) => Math.abs(km(a.from, load.to) - km(load.from, load.to)) - Math.abs(km(b.from, load.to) - km(load.from, load.to)))
    .slice(0, 10)
  const me = { from: load.from, kg: load.kg }
  let best = { chosen: [] as Load[], total: load.kg, fare: fareFor(vehicle, km(load.from, load.to)), distance: km(load.from, load.to), shares: [fareFor(vehicle, km(load.from, load.to))] }
  for (let mask = 1; mask < 1 << cands.length; mask++) {
    const chosen = cands.filter((_, i) => mask & (1 << i))
    const total = load.kg + chosen.reduce((a, c) => a + c.kg, 0)
    if (total > cap) continue
    const distance = tripKm([load.from, ...chosen.map((c) => c.from)], load.to)
    const fare = fareFor(vehicle, distance)
    const shares = split([me, ...chosen.map((c) => ({ from: c.from, kg: c.kg }))], load.to, fare)
    if (shares[0] < best.shares[0] || (shares[0] === best.shares[0] && total > best.total)) best = { chosen, total, fare, distance, shares }
  }
  return { vehicle, cap, ...best, myShare: best.shares[0] }
}

export interface Quote { key: string; day: number; share: boolean; price: number; neighbours: number; fill: number; label: string; hi: string; pa: string }

export function quotes(input: { kg: number; from: string; to: string; perishable: boolean }, waiting: Load[]): Quote[] {
  const solo = soloFare(input.kg, input.from, input.to)
  const out: Quote[] = [{ key: 'alone', day: 0, share: false, price: solo, neighbours: 0, fill: input.kg / VEHICLES[vehicleFor(input.kg)].cap, label: 'Alone, today', hi: 'अकेले, आज', pa: 'ਇਕੱਲੇ, ਅੱਜ' }]
  const days = input.perishable ? [0, 1] : [0, 1, 2]
  const names = ['Shared, today', 'Shared, tomorrow', 'Shared, day after']
  const his = ['शेयर, आज', 'शेयर, कल', 'शेयर, परसों']
  const pas = ['ਸਾਂਝੀ, ਅੱਜ', 'ਸਾਂਝੀ, ਕੱਲ੍ਹ', 'ਸਾਂਝੀ, ਪਰਸੋਂ']
  for (const d of days) {
    const p = poolFor(input, d, waiting)
    if (p.chosen.length === 0) continue
    // waiting longer must always be cheaper; skip options that aren't
    const prev = out.filter((q) => q.share).map((q) => q.price)
    if (prev.length && p.myShare >= Math.min(...prev)) continue
    out.push({ key: 'share' + d, day: d, share: true, price: p.myShare, neighbours: p.chosen.length, fill: p.total / p.cap, label: names[d], hi: his[d], pa: pas[d] })
  }
  return out
}
