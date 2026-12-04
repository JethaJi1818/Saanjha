import { useMemo, useState } from 'react'
import { hq, num, dateShort, timeShort, DAY, LANG, OUTCOME, Outcome, Lang, HCall } from '../data'
import { PageHead, KPIs, Table, Drawer, Seg, delta } from '../ui'
import { ChartPanel, Columns, HBars, LineChart, SegBar, Legend, SERIES } from '../charts'

const OUT_ORDER: Outcome[] = ['booked', 'trip_taken', 'tracking', 'question', 'handed_to_human', 'dropped']

export default function SaathiCalls() {
  const H = hq()
  const [who, setWho] = useState<'all' | 'farmer' | 'driver'>('all')
  const [open, setOpen] = useState<HCall | null>(null)
  const days = Array.from({ length: 30 }, (_, i) => i - 29)
  const inDay = (c: HCall, d: number) => c.at >= H.today + d * DAY && c.at < H.today + (d + 1) * DAY
  const m = useMemo(() => {
    const today = H.calls.filter((c) => inDay(c, 0))
    const lastWk = H.calls.filter((c) => c.at >= H.today - 7 * DAY && c.at < H.now - 7 * DAY) // same day last week, up to this time
    const wk = H.calls.filter((c) => c.at >= H.today - 6 * DAY)
    const wkPrev = H.calls.filter((c) => c.at >= H.today - 13 * DAY && c.at < H.today - 6 * DAY)
    const ok = (cs: HCall[]) => cs.filter((c) => c.outcome === 'booked' || c.outcome === 'trip_taken').length / (cs.length || 1)
    const med = (cs: HCall[]) => { const s = cs.map((c) => c.latencyMs).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] / 1000 : NaN }
    const credits = H.calls.filter((c) => c.at >= H.today - 29 * DAY).reduce((a, c) => a + c.credits, 0)
    const bookings = H.calls.filter((c) => c.at >= H.today - 29 * DAY && (c.outcome === 'booked' || c.outcome === 'trip_taken')).length
    return {
      today: today.length, lastWk: lastWk.length, ok: ok(wk), okPrev: ok(wkPrev), lat: med(wk), latPrev: med(wkPrev),
      human: wk.filter((c) => c.outcome === 'handed_to_human').length / (wk.length || 1), credits, perBooking: credits / (bookings || 1),
      farmerDaily: days.map((d) => H.calls.filter((c) => c.role === 'farmer' && inDay(c, d)).length),
      driverDaily: days.map((d) => H.calls.filter((c) => c.role === 'driver' && inDay(c, d)).length),
      latDaily: days.map((d) => med(H.calls.filter((c) => inDay(c, d)))),
    }
  }, [])
  const rows = H.calls.filter((c) => who === 'all' || c.role === who)
  const outcomes = OUT_ORDER.map((o) => ({ label: OUTCOME[o], value: H.calls.filter((c) => c.outcome === o && c.at >= H.today - 29 * DAY).length, color: o === 'handed_to_human' || o === 'dropped' ? '#b7bdcc' : SERIES[4] }))
  const langs: Lang[] = ['pa', 'hi', 'en']
  return (
    <>
      <PageHead title="Saathi AI calls" sub="The voice agent (built on Lyzr) that books loads and trips for people who would rather talk than tap." />
      <KPIs items={[
        { label: 'Calls today', value: num(m.today), delta: delta(m.today, m.lastWk, true, 'vs this time last week') },
        { label: 'Ended in a booking or trip', value: `${Math.round(m.ok * 100)}%`, delta: delta(m.ok, m.okPrev, true) },
        { label: 'Saathi reply time', value: `${m.lat.toFixed(1)} s`, delta: delta(m.lat, m.latPrev, false), note: 'Median, 7 days' },
        { label: 'Passed to a person', value: `${Math.round(m.human * 100)}%`, note: 'Asked for the helpline, 7 days' },
        { label: 'Lyzr credits, 30 days', value: num(m.credits), note: `${m.perBooking.toFixed(2)} per booking made` },
      ]} />
      <div className="hq-row" style={{ gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr)' }}>
        <ChartPanel title="Calls per day" sub="Last 30 days" legend={[{ label: 'Farmers', color: SERIES[0] }, { label: 'Drivers', color: SERIES[1] }]}
          table={{ head: ['Day', 'Farmers', 'Drivers'], rows: days.map((d, i) => [dateShort(H.today + d * DAY), m.farmerDaily[i], m.driverDaily[i]]) }}>
          <Columns labels={days.map((d) => (d === 0 ? 'Today' : dateShort(H.today + d * DAY)))} height={220}
            series={[{ name: 'Farmers', color: SERIES[0], values: m.farmerDaily }, { name: 'Drivers', color: SERIES[1], values: m.driverDaily }]} tipFmt={(v) => `${v} calls`} />
        </ChartPanel>
        <ChartPanel title="How calls ended" sub="Last 30 days" table={{ head: ['Outcome', 'Calls'], rows: outcomes.map((o) => [o.label, o.value]) }}>
          <HBars bars={outcomes} labelW={140} rowH={34} tipFmt={(v) => `${num(v)} calls`} />
        </ChartPanel>
      </div>
      <div className="hq-row" style={{ gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr)' }}>
        <ChartPanel title="Saathi reply time" sub="Median seconds from the caller stopping to Saathi speaking"
          table={{ head: ['Day', 'Seconds'], rows: days.map((d, i) => [dateShort(H.today + d * DAY), Number.isFinite(m.latDaily[i]) ? m.latDaily[i].toFixed(1) : '–']) }}>
          <LineChart labels={days.map((d) => (d === 0 ? 'Today' : dateShort(H.today + d * DAY)))} height={200} yMax={4} fmt={(v) => `${v.toFixed(1)} s`} series={[{ name: 'Reply time', color: SERIES[6], values: m.latDaily }]} />
        </ChartPanel>
        <ChartPanel title="Languages on calls" sub="Saathi replies in the caller's language and script"
          table={{ head: ['Language', 'Calls'], rows: langs.map((l) => [LANG[l], H.calls.filter((c) => c.lang === l).length]) }}>
          <SegBar parts={langs.map((l, i) => ({ label: LANG[l], value: H.calls.filter((c) => c.lang === l).length, color: SERIES[i], dark: i > 0 }))} height={34} />
          <div style={{ marginTop: 12 }}><Legend items={langs.map((l, i) => ({ label: LANG[l], color: SERIES[i] }))} /></div>
        </ChartPanel>
      </div>
      <div className="hq-filters"><Seg value={who} onChange={setWho} options={[['all', 'All calls'], ['farmer', 'Farmers'], ['driver', 'Drivers']]} /><span className="hq-note" style={{ marginLeft: 'auto' }}>Click a call to read it</span></div>
      <section className="hq-panel flush">
        <Table rowKey={(c) => c.id} rows={rows} onRow={setOpen} initialSort={{ key: 'at', desc: true }} cols={[
          { key: 'at', head: 'When', cell: (c) => `${dateShort(c.at)}, ${timeShort(c.at)}`, sort: (c) => c.at },
          { key: 'who', head: 'Caller', cell: (c) => <><div className="strong">{c.role === 'farmer' ? H.farmer[c.personId].name : H.driver[c.personId].name}</div><div className="tiny">{c.role === 'farmer' ? 'Farmer' : 'Driver'}</div></>, sort: (c) => c.role },
          { key: 'l', head: 'Language', cell: (c) => LANG[c.lang], sort: (c) => c.lang },
          { key: 'o', head: 'Outcome', cell: (c) => OUTCOME[c.outcome], sort: (c) => c.outcome },
          { key: 's', head: 'Length', num: true, cell: (c) => `${Math.floor(c.secs / 60)}:${String(c.secs % 60).padStart(2, '0')}`, sort: (c) => c.secs },
          { key: 't', head: 'Turns', num: true, cell: (c) => c.turns, sort: (c) => c.turns },
          { key: 'lat', head: 'Reply time', num: true, cell: (c) => `${(c.latencyMs / 1000).toFixed(1)} s`, sort: (c) => c.latencyMs },
          { key: 'cr', head: 'Credits', num: true, cell: (c) => c.credits.toFixed(3), sort: (c) => c.credits },
        ]} />
      </section>
      {open && (
        <Drawer title={`Call ${open.id}`} sub={<>{open.role === 'farmer' ? H.farmer[open.personId].name : H.driver[open.personId].name}, {LANG[open.lang]}, {dateShort(open.at)} at {timeShort(open.at)}</>} onClose={() => setOpen(null)}>
          <dl className="hq-kv" style={{ margin: '12px 0 16px' }}>
            <dt>Outcome</dt><dd>{OUTCOME[open.outcome]}</dd>
            <dt>Length</dt><dd>{Math.floor(open.secs / 60)} min {open.secs % 60} s, {open.turns} turns</dd>
            <dt>Reply time</dt><dd>{(open.latencyMs / 1000).toFixed(1)} s median</dd>
            <dt>Lyzr credits</dt><dd>{open.credits.toFixed(3)}</dd>
          </dl>
          <h4>Excerpt</h4>
          {open.lines.map(([who, t], i) => <div key={i} className={'hq-bubble ' + who}>{t}</div>)}
          <p className="hq-note" style={{ marginTop: 12 }}>Sample excerpt. Real calls would be stored only with the caller's consent.</p>
        </Drawer>
      )}
    </>
  )
}
