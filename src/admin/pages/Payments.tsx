import { useMemo, useState } from 'react'
import { hq, inr, compactInr, num, dateShort, timeShort, DAY } from '../data'
import { PageHead, KPIs, Table, Seg, Status, delta } from '../ui'
import { ChartPanel, Columns, SegBar, Legend, SERIES } from '../charts'
import { DriverDrawer } from './drawers'

export default function Payments() {
  const H = hq()
  const [tab, setTab] = useState<'payouts' | 'refunds'>('payouts')
  const [drv, setDrv] = useState<string | null>(null)
  const m = useMemo(() => {
    const held = H.loads.filter((l) => l.payment === 'held')
    const heldBy = (st: string[]) => held.filter((l) => st.includes(H.trip[l.tripId!].status)).reduce((a, l) => a + l.price, 0)
    const rel = (a: number, b: number) => H.trips.filter((t) => t.status === 'delivered' && t.day >= a && t.day <= b).reduce((x, t) => x + t.fare, 0)
    const refunds = H.loads.filter((l) => l.payment === 'refunded').sort((a, b) => b.createdAt - a.createdAt)
    const days = Array.from({ length: 30 }, (_, i) => i - 29)
    const payoutsDaily = days.map((d) => H.payouts.filter((p) => p.at >= H.today + d * DAY && p.at < H.today + (d + 1) * DAY).reduce((x, p) => x + p.amount, 0))
    const relDaily = days.map((d) => rel(d, d))
    const earnedAll = H.trips.filter((t) => t.status === 'delivered' && t.driverId).reduce((x, t) => x + t.fare, 0)
    return {
      held: held.reduce((a, l) => a + l.price, 0), heldN: held.length,
      heldParts: [
        { label: 'Waiting for a driver', value: heldBy(['open']), color: SERIES[1] },
        { label: 'Driver assigned', value: heldBy(['accepted']), color: SERIES[6] },
        { label: 'Collecting or on the way', value: heldBy(['picking', 'in_transit']), color: SERIES[0] },
      ],
      rel30: rel(-29, 0), relPrev: rel(-59, -30), refunds, ref30: refunds.filter((l) => l.day >= -29).reduce((a, l) => a + l.price, 0),
      paid30: H.payouts.filter((p) => p.at >= H.today - 29 * DAY).reduce((a, p) => a + p.amount, 0),
      wallets: earnedAll - H.payouts.reduce((a, p) => a + p.amount, 0), days, payoutsDaily, relDaily,
    }
  }, [])
  const pendingId = H.payouts.find((p) => p.pending)?.id
  return (
    <>
      <PageHead title="Payments" sub="Farmers pay when they book. Saanjha holds it, and the driver gets it when the delivery code matches." />
      <KPIs items={[
        { label: 'Held safely now', value: compactInr(m.held), note: `For ${num(m.heldN)} loads not yet delivered` },
        { label: 'Released to drivers', value: compactInr(m.rel30), delta: delta(m.rel30, m.relPrev, true, 'vs the 30 days before') },
        { label: 'Sent to drivers\' banks', value: compactInr(m.paid30), note: 'UPI withdrawals, 30 days' },
        { label: 'In driver wallets', value: compactInr(m.wallets), note: 'Earned, not withdrawn yet' },
        { label: 'Refunded to farmers', value: inr(m.ref30), note: `${m.refunds.filter((l) => l.day >= -29).length} cancelled loads, 30 days` },
      ]} />
      <div className="hq-row" style={{ gridTemplateColumns: 'minmax(0,1.5fr) minmax(0,1fr)' }}>
        <ChartPanel title="Released to drivers each day" sub="Paid out the moment a farmer's delivery code matches"
          table={{ head: ['Day', 'Released', 'Withdrawn to bank'], rows: m.days.map((d, i) => [dateShort(H.today + d * DAY), inr(m.relDaily[i]), inr(m.payoutsDaily[i])]) }}>
          <Columns labels={m.days.map((d) => (d === 0 ? 'Today' : dateShort(H.today + d * DAY)))} height={230} series={[{ name: 'Released', color: SERIES[2], values: m.relDaily }]} tipFmt={inr} fmt={(v) => (v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`)} />
        </ChartPanel>
        <ChartPanel title="Where the held money is" sub={`${compactInr(m.held)} for loads in progress`}
          table={{ head: ['Stage', 'Amount'], rows: m.heldParts.map((p) => [p.label, inr(p.value)]) }}>
          <SegBar parts={m.heldParts.map((p, i) => ({ ...p, dark: i === 1 ? false : i === 0 }))} fmt={inr} height={34} />
          <div style={{ marginTop: 12 }}><Legend items={m.heldParts.map((p) => ({ label: `${p.label}, ${compactInr(p.value)}`, color: p.color }))} /></div>
          <p className="hq-note" style={{ marginTop: 16 }}>If a driver drops a trip, the money stays held and the load is offered again at the same price. If a farmer cancels before pickup, it goes back to their wallet.</p>
        </ChartPanel>
      </div>
      <div className="hq-filters"><Seg value={tab} onChange={setTab} options={[['payouts', 'Driver withdrawals'], ['refunds', 'Farmer refunds']]} /></div>
      <section className="hq-panel flush">
        {tab === 'payouts' ? (
          <Table rowKey={(p) => p.id} rows={H.payouts} onRow={(p) => setDrv(p.driverId)} initialSort={{ key: 'at', desc: true }} cols={[
            { key: 'id', head: 'Payout', cell: (p) => <span className="strong">{p.id}</span>, sort: (p) => p.id },
            { key: 'at', head: 'When', cell: (p) => `${dateShort(p.at)}, ${timeShort(p.at)}`, sort: (p) => p.at },
            { key: 'd', head: 'Driver', cell: (p) => H.driver[p.driverId].name, sort: (p) => H.driver[p.driverId].name },
            { key: 'u', head: 'UPI', cell: (p) => <span className="muted">xxxx{p.upi.slice(4)}</span> },
            { key: 'a', head: 'Amount', num: true, cell: (p) => inr(p.amount), sort: (p) => p.amount },
            { key: 's', head: 'Status', cell: (p) => (p.id === pendingId ? <Status s="open" label="Waiting on bank" /> : <Status s="delivered" label="Sent" />) },
          ]} />
        ) : (
          <Table rowKey={(l) => l.id} rows={m.refunds} initialSort={{ key: 'at', desc: true }} empty="No refunds." cols={[
            { key: 'id', head: 'Load', cell: (l) => <span className="strong">{l.id}</span> },
            { key: 'at', head: 'Day', cell: (l) => dateShort(l.dayStart), sort: (l) => l.dayStart },
            { key: 'f', head: 'Farmer', cell: (l) => H.farmer[l.farmerId].name, sort: (l) => H.farmer[l.farmerId].name },
            { key: 'r', head: 'Load', cell: (l) => `${l.crop}, ${num(l.kg)} kg, ${l.from} to ${l.to.replace(' Mandi', '')}` },
            { key: 'a', head: 'Refunded', num: true, cell: (l) => inr(l.price), sort: (l) => l.price },
            { key: 's', head: 'Status', cell: () => <Status s="delivered" label="Back in wallet" /> },
          ]} />
        )}
      </section>
      {drv && <DriverDrawer id={drv} onClose={() => setDrv(null)} />}
    </>
  )
}
