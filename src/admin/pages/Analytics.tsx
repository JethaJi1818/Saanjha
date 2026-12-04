import { useMemo, useState } from 'react'
import { VEHICLES } from '../../data/geo'
import { hq, inr, num, dateShort, MANDIS, DAY, MIN, CHANNEL, Channel } from '../data'
import { PageHead, Seg } from '../ui'
import { ChartPanel, LineChart, Columns, Heatmap, HBars, SERIES, MUTED } from '../charts'

type R = '14' | '30' | '60'
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export default function Analytics() {
  const H = hq()
  const [range, setRange] = useState<R>('30')
  const n = Number(range)
  const days = Array.from({ length: n }, (_, i) => i - n + 1)
  const label = (d: number) => (d === 0 ? 'Today' : dateShort(H.today + d * DAY))
  const a = useMemo(() => {
    const done = H.loads.filter((l) => l.status === 'delivered' && l.day > -n && l.day <= 0)
    const shared = done.filter((l) => l.share && H.trip[l.tripId!].loadIds.length > 1)
    const perQ = (ls: typeof done, f: (l: (typeof done)[number]) => number) => (ls.length ? (100 * ls.reduce((x, l) => x + f(l), 0)) / ls.reduce((x, l) => x + l.kg, 0) : NaN)
    const paid = days.map((d) => perQ(shared.filter((l) => l.day === d), (l) => l.price))
    const alone = days.map((d) => perQ(shared.filter((l) => l.day === d), (l) => l.solo))
    const pct = 1 - shared.reduce((x, l) => x + l.price, 0) / (shared.reduce((x, l) => x + l.solo, 0) || 1)
    const trips = H.trips.filter((t) => t.day > -n && t.day <= 0 && t.status !== 'cancelled')
    const fill = days.map((d) => { const ts = trips.filter((t) => t.day === d); return ts.length ? (100 * ts.reduce((x, t) => x + t.kg / VEHICLES[t.vehicle].cap, 0)) / ts.length : NaN })
    const per = days.map((d) => { const ts = trips.filter((t) => t.day === d); return ts.length ? ts.reduce((x, t) => x + t.loadIds.length, 0) / ts.length : NaN })
    const buckets: [string, number, number][] = [['Under 15 min', 0, 15], ['15–30 min', 15, 30], ['30–60 min', 30, 60], ['1–2 hours', 60, 120], ['2–3 hours', 120, 180], ['Over 3 hours', 180, 1e9]]
    const waits = trips.filter((t) => t.acceptedAt).map((t) => (t.acceptedAt! - t.createdAt) / MIN)
    const hist = buckets.map(([, lo, hi]) => waits.filter((w) => w >= lo && w < hi).length)
    // mandi x weekday: average loads per day
    const heat = MANDIS.map((m) => WEEKDAYS.map((_, wd) => {
      const ds = days.filter((d) => (new Date(H.today + d * DAY).getDay() + 6) % 7 === wd)
      return ds.length ? H.loads.filter((l) => l.to === m && ds.includes(l.day)).length / ds.length : 0
    }))
    const cropKg = new Map<string, number>()
    H.loads.filter((l) => l.day > -n && l.day <= 0).forEach((l) => cropKg.set(l.crop, (cropKg.get(l.crop) ?? 0) + l.kg))
    const crops = [...cropKg].filter(([c]) => c !== 'Other').sort((x, y) => y[1] - x[1])
    const top = crops.slice(0, 8)
    const rest = crops.slice(8).reduce((x, [, v]) => x + v, 0) + (cropKg.get('Other') ?? 0)
    // channel by week
    const weeks = Array.from({ length: Math.ceil(n / 7) }, (_, i) => Math.ceil(n / 7) - 1 - i)
    const chans: Channel[] = ['app', 'saathi', 'keypad']
    const byWeek = chans.map((c) => weeks.map((w) => { const ls = H.loads.filter((l) => l.day <= -7 * w && l.day > -7 * (w + 1)); return ls.length ? (100 * ls.filter((l) => l.channel === c).length) / ls.length : 0 }))
    // forecast: trend of last 28 days, shaped by weekday
    const hist28 = Array.from({ length: 28 }, (_, i) => i - 27)
    const ys = hist28.map((d) => H.loads.filter((l) => l.day === d).length)
    const mx = hist28.reduce((x, v) => x + v, 0) / 28, my = ys.reduce((x, v) => x + v, 0) / 28
    const slope = hist28.reduce((x, d, i) => x + (d - mx) * (ys[i] - my), 0) / hist28.reduce((x, d) => x + (d - mx) ** 2, 0)
    const trend = (d: number) => my + slope * (d - mx)
    const wf = WEEKDAYS.map((_, wd) => { const idx = hist28.filter((d) => (new Date(H.today + d * DAY).getDay() + 6) % 7 === wd); return idx.reduce((x, d) => x + ys[hist28.indexOf(d)] / trend(d), 0) / (idx.length || 1) })
    const fdays = Array.from({ length: 21 }, (_, i) => i - 20).concat([1, 2, 3, 4, 5, 6, 7])
    const actual = fdays.map((d) => (d <= 0 ? H.loads.filter((l) => l.day === d).length : NaN))
    const fc = fdays.map((d) => (d >= 0 ? Math.round(trend(d) * wf[(new Date(H.today + d * DAY).getDay() + 6) % 7]) : NaN))
    fc[fdays.indexOf(0)] = actual[fdays.indexOf(0)]
    return { paid, alone, pct, fill, per, buckets, hist, heat, top, rest, weeks, chans, byWeek, fdays, actual, fc, savedTotal: shared.reduce((x, l) => x + l.solo - l.price, 0), sharedN: shared.length, slope }
  }, [n])
  const avg = (v: number[]) => { const f = v.filter(Number.isFinite); return f.reduce((x, y) => x + y, 0) / (f.length || 1) }
  const next7 = a.fc.slice(-7).reduce((x, y) => x + y, 0)
  return (
    <>
      <PageHead title="Analytics" sub="Is sharing working, and where should we grow next?" />
      <div className="hq-filters"><Seg value={range} onChange={setRange} options={[['14', 'Last 14 days'], ['30', 'Last 30 days'], ['60', 'Last 60 days']]} /></div>

      <ChartPanel title="What farmers pay per quintal" sub={`Loads that shared a tempo, compared with sending the same load alone`} className="hq-hero"
        legend={[{ label: 'Paid on a shared tempo', color: SERIES[0], line: true }, { label: 'Would have paid alone', color: MUTED, line: true }]}
        table={{ head: ['Day', 'Paid, ₹ per qtl', 'Alone, ₹ per qtl'], rows: days.map((d, i) => [label(d), Number.isFinite(a.paid[i]) ? Math.round(a.paid[i]) : '–', Number.isFinite(a.alone[i]) ? Math.round(a.alone[i]) : '–']) }}
        style={{ marginBottom: 18 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '220px minmax(0,1fr)', gap: 24, alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 56, fontWeight: 700, letterSpacing: '-.03em', lineHeight: 1, fontVariationSettings: "'wdth' 80" }}>{Math.round(a.pct * 100)}%</div>
            <div style={{ fontWeight: 600, marginTop: 6 }}>cheaper by sharing</div>
            <p className="hq-note" style={{ marginTop: 10, fontSize: 13, color: 'var(--ink-2)' }}>{num(a.sharedN)} shared loads saved farmers {inr(a.savedTotal)} in {n} days. That is {inr(avg(a.alone) - avg(a.paid))} back on every quintal.</p>
          </div>
          <LineChart labels={days.map(label)} height={230} fmt={(v) => `₹${Math.round(v)}`}
            series={[{ name: 'Would have paid alone', color: MUTED, values: a.alone }, { name: 'Paid on a shared tempo', color: SERIES[0], values: a.paid, area: true }]} />
        </div>
      </ChartPanel>

      <div className="hq-row" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <ChartPanel title="How full each tempo runs" sub="Average share of vehicle capacity used per trip"
          table={{ head: ['Day', 'Fill %', 'Farmers per tempo'], rows: days.map((d, i) => [label(d), Number.isFinite(a.fill[i]) ? Math.round(a.fill[i]) : '–', Number.isFinite(a.per[i]) ? a.per[i].toFixed(1) : '–']) }}>
          <LineChart labels={days.map(label)} height={220} yMax={100} fmt={(v) => `${Math.round(v)}%`} series={[{ name: 'Tempo fill', color: SERIES[6], values: a.fill }]} />
        </ChartPanel>
        <ChartPanel title="How long farmers wait for a driver" sub="From the last booking in a pool to a driver accepting"
          table={{ head: ['Wait', 'Trips'], rows: a.buckets.map((b, i) => [b[0], a.hist[i]]) }}>
          <Columns labels={a.buckets.map((b) => b[0])} height={220} series={[{ name: 'Trips', color: SERIES[1], values: a.hist }]} tipFmt={(v) => `${num(v)} trips`} />
        </ChartPanel>
      </div>

      <div className="hq-row" style={{ gridTemplateColumns: 'minmax(0,1.25fr) minmax(0,1fr)' }}>
        <ChartPanel title="Busiest mandis by weekday" sub="Average loads per day. Plan driver supply around the dark cells."
          table={{ head: ['Mandi', ...WEEKDAYS], rows: MANDIS.map((m, i) => [m, ...a.heat[i].map((v) => v.toFixed(1))]) }}>
          <Heatmap rows={MANDIS.map((m) => m.replace(' Mandi', ''))} cols={WEEKDAYS} values={a.heat} fmt={(v) => v.toFixed(1)} unit="loads a day" />
        </ChartPanel>
        <ChartPanel title="What is moving" sub="Weight by crop, top 8"
          table={{ head: ['Crop', 'Kg'], rows: [...a.top.map(([c, v]) => [c, num(v)]), ['Other', num(a.rest)]] }}>
          <HBars bars={[...a.top.map(([c, v]) => ({ label: c, value: v / 1000, color: SERIES[0], note: 'Tonnes' })), { label: 'Everything else', value: a.rest / 1000, color: MUTED, note: 'Tonnes' }]} rowH={27} fmt={(v) => `${v.toFixed(1)} t`} />
        </ChartPanel>
      </div>

      <div className="hq-row" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <ChartPanel title="Loads in the coming week" sub="Estimate from the last 4 weeks' trend and weekday pattern, not bookings"
          legend={[{ label: 'Booked', color: SERIES[0], line: true }, { label: 'Estimate', color: SERIES[0], line: true, dashed: true }]}
          action={<span className="hq-pill" style={{ whiteSpace: 'nowrap' }}>About {num(next7)} loads next 7 days</span>}
          table={{ head: ['Day', 'Booked', 'Estimate'], rows: a.fdays.map((d, i) => [label(d), Number.isFinite(a.actual[i]) ? a.actual[i] : '–', d > 0 ? a.fc[i] : '–']) }}>
          <LineChart labels={a.fdays.map(label)} height={220} splitAt={a.fdays.indexOf(0)}
            series={[{ name: 'Booked', color: SERIES[0], values: a.actual }, { name: 'Estimate', color: SERIES[0], values: a.fc, dashed: true }]} />
        </ChartPanel>
        <ChartPanel title="How bookings come in" sub="Share of loads by channel, per week"
          legend={a.chans.map((c, i) => ({ label: CHANNEL[c], color: SERIES[[0, 4, 6][i]] }))}
          table={{ head: ['Week', ...a.chans.map((c) => CHANNEL[c])], rows: a.weeks.map((w, j) => [w === 0 ? 'This week' : `${w} wk ago`, ...a.byWeek.map((s) => `${Math.round(s[j])}%`)]) }}>
          <Columns labels={a.weeks.map((w) => (w === 0 ? 'This week' : `${w} wk ago`))} height={220} yMax={100} fmt={(v) => `${Math.round(v)}%`}
            series={a.chans.map((c, i) => ({ name: CHANNEL[c], color: SERIES[[0, 4, 6][i]], values: a.byWeek[i] }))} totalLabel="All" />
        </ChartPanel>
      </div>
    </>
  )
}
