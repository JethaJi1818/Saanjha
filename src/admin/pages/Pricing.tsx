import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { VEHICLES } from '../../data/geo'
import type { VehicleType } from '../../data/types'
import { inr, num, kmBetween, VILLAGES, MANDIS } from '../data'
import { PageHead, toast } from '../ui'
import { HBars, SERIES, MUTED, Legend } from '../charts'

type Rates = Record<VehicleType, { cap: number; base: number; perKm: number }>
const pickVehicle = (kg: number, r: Rates) => (Object.keys(r) as VehicleType[]).sort((a, b) => r[a].cap - r[b].cap).find((v) => r[v].cap >= kg) ?? 'Tractor trolley'
const fare = (v: VehicleType, km: number, r: Rates) => Math.round((r[v].base + r[v].perKm * km) / 50) * 50

export default function Pricing() {
  const [rates, setRates] = useState<Rates>(() => JSON.parse(JSON.stringify(VEHICLES)))
  const [mandi, setMandi] = useState('Khanna Mandi')
  const [rows, setRows] = useState([{ v: 'Kheri', kg: 300 }, { v: 'Bhagwanpura', kg: 250 }, { v: 'Rampur', kg: 200 }])
  const kg = rows.reduce((a, r) => a + r.kg, 0)
  const froms = [...new Set(rows.map((r) => r.v))]
  const km = Math.max(...froms.map((f) => kmBetween(f, mandi))) + 2 * (froms.length - 1)
  const veh = pickVehicle(kg, rates)
  const total = fare(veh, km, rates)
  const w = rows.map((r) => r.kg * kmBetween(r.v, mandi))
  const tw = w.reduce((a, b) => a + b, 0) || 1
  const split = rows.map((r, i) => {
    const alone = fare(pickVehicle(r.kg, rates), kmBetween(r.v, mandi), rates)
    return { ...r, alone, pays: Math.min(alone, Math.round((total * w[i]) / tw)) }
  })
  const set = (v: VehicleType, k: 'base' | 'perKm', val: number) => setRates({ ...rates, [v]: { ...rates[v], [k]: val } })
  const changed = (Object.keys(VEHICLES) as VehicleType[]).some((v) => VEHICLES[v].base !== rates[v].base || VEHICLES[v].perKm !== rates[v].perKm)
  return (
    <>
      <PageHead title="Pricing" sub="How a tempo's fare is set and split. Try changes here before they go to the apps." />
      <div className="hq-row" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.3fr)' }}>
        <section className="hq-panel">
          <div className="hq-ph"><div><h2>Vehicle rates</h2><div className="sub">Fare = base + per km, rounded to ₹50</div></div>
            <div className="act">{changed && <button className="hq-btn ghost" onClick={() => setRates(JSON.parse(JSON.stringify(VEHICLES)))}>Reset</button>}</div></div>
          <table className="hq-table">
            <thead><tr><th>Vehicle</th><th className="num">Carries</th><th className="num">Base</th><th className="num">Per km</th><th className="num">20 km trip</th></tr></thead>
            <tbody>{(Object.keys(rates) as VehicleType[]).map((v) => (
              <tr key={v}>
                <td className="strong">{v}</td>
                <td className="num">{num(rates[v].cap)} kg</td>
                <td className="num" style={{ width: 96 }}><input className="hq-input" type="number" min={0} step={50} value={rates[v].base} onChange={(e) => set(v, 'base', Number(e.target.value) || 0)} aria-label={`${v} base fare`} /></td>
                <td className="num" style={{ width: 84 }}><input className="hq-input" type="number" min={0} step={1} value={rates[v].perKm} onChange={(e) => set(v, 'perKm', Number(e.target.value) || 0)} aria-label={`${v} per km`} /></td>
                <td className="num">{inr(fare(v, 20, rates))}</td>
              </tr>))}
            </tbody>
          </table>
          {changed && <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 }}>
            <span className="hq-note">Changed rates only affect this page for now.</span>
            <button className="hq-btn" style={{ marginLeft: 'auto' }} onClick={() => toast('Demo: new rates would go to the apps at midnight')}>Schedule for tomorrow</button>
          </div>}
          <h2 style={{ marginTop: 26 }}>How the split works</h2>
          <ul style={{ margin: '10px 0 0', paddingLeft: 18, color: 'var(--ink-2)', lineHeight: 1.6 }}>
            <li>Saanjha picks the smallest vehicle that fits everyone's load together.</li>
            <li>Each farmer pays for their share of kg carried times km travelled.</li>
            <li>Nobody pays more than sending their load alone. If they would, they pay the alone price.</li>
            <li>The price is locked when the farmer books.</li>
          </ul>
        </section>
        <section className="hq-panel">
          <div className="hq-ph"><div><h2>Try a shared trip</h2><div className="sub">Add farmers going to the same mandi</div></div>
            <div className="act"><select className="hq-select" value={mandi} onChange={(e) => setMandi(e.target.value)} aria-label="Mandi">{MANDIS.map((m) => <option key={m}>{m}</option>)}</select></div></div>
          <table className="hq-table" style={{ marginBottom: 10 }}>
            <thead><tr><th>Village</th><th className="num">Kg</th><th className="num">Km</th><th className="num">Alone</th><th className="num">Shared</th><th className="num">Saves</th><th /></tr></thead>
            <tbody>{split.map((r, i) => (
              <tr key={i}>
                <td><select className="hq-select" style={{ height: 30 }} value={r.v} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, v: e.target.value } : x)))} aria-label="Village">{[...VILLAGES].sort().map((v) => <option key={v}>{v}</option>)}</select></td>
                <td className="num" style={{ width: 90 }}><input className="hq-input" type="number" min={50} step={50} value={r.kg} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, kg: Math.max(0, Number(e.target.value) || 0) } : x)))} aria-label="Kilograms" /></td>
                <td className="num">{kmBetween(r.v, mandi)}</td>
                <td className="num muted">{inr(r.alone)}</td>
                <td className="num strong">{inr(r.pays)}</td>
                <td className="num" style={{ color: 'var(--good-text)', fontWeight: 600 }}>{inr(r.alone - r.pays)}</td>
                <td style={{ width: 40 }}>{rows.length > 1 && <button aria-label="Remove farmer" onClick={() => setRows(rows.filter((_, j) => j !== i))}><Trash2 size={15} color="#8a90a4" /></button>}</td>
              </tr>))}
            </tbody>
          </table>
          {rows.length < 4 && <button className="hq-btn ghost" onClick={() => setRows([...rows, { v: VILLAGES[(rows.length * 5) % VILLAGES.length], kg: 200 }])}><Plus size={15} />Add farmer</button>}
          <div style={{ display: 'flex', gap: 28, margin: '18px 0 14px', flexWrap: 'wrap' }}>
            <div><div className="hq-note">Vehicle</div><div style={{ fontWeight: 650, fontSize: 17 }}>{veh}{kg > rates[veh].cap ? ' (too heavy, split it)' : ''}</div></div>
            <div><div className="hq-note">Load</div><div style={{ fontWeight: 650, fontSize: 17 }}>{num(kg)} kg, {Math.round((100 * kg) / rates[veh].cap)}% full</div></div>
            <div><div className="hq-note">Route</div><div style={{ fontWeight: 650, fontSize: 17 }}>{km} km</div></div>
            <div><div className="hq-note">Driver gets</div><div style={{ fontWeight: 650, fontSize: 17 }}>{inr(total)}</div></div>
          </div>
          <Legend items={[{ label: 'Pays on the shared tempo', color: SERIES[0] }, { label: 'Would pay alone', color: MUTED }]} />
          <div style={{ marginTop: 10 }}>
            <HBars rowH={30} labelW={110} fmt={inr} max={Math.max(...split.map((r) => r.alone))}
              bars={split.flatMap((r, i) => [{ label: `${r.v}${rows.filter((x) => x.v === r.v).length > 1 ? ` ${i + 1}` : ''}`, value: r.pays, color: SERIES[0], note: 'Shared' }, { label: ' '.repeat(i + 1), value: r.alone, color: MUTED, note: 'Alone' }])} />
          </div>
        </section>
      </div>
    </>
  )
}
