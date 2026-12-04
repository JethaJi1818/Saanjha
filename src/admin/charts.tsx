// Small SVG chart kit for Saanjha HQ. Thin marks, hairline grids, one axis, hover tooltips, a table view on every chart.
import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'

export const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647']
export const MUTED = '#b7bdcc'
const GRID = '#e7e7e7'
const AXIS = '#c2c2c2'

/* ---------- width of the parent ---------- */
function useWidth<T extends HTMLElement>(): [React.RefObject<T>, number] {
  const ref = useRef<T>(null)
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setW(el.clientWidth)
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

/* ---------- tooltip ---------- */
export interface TipRow { color?: string; label: string; value: string }
export interface Tip { x: number; y: number; title: string; rows: TipRow[] }
export function Tooltip({ tip }: { tip: Tip | null }) {
  if (!tip) return null
  const left = Math.min(tip.x + 14, window.innerWidth - 220)
  const top = Math.max(8, tip.y - 12)
  return (
    <div className="hq-tip" style={{ left, top }} role="status">
      <div className="t">{tip.title}</div>
      {tip.rows.map((r, i) => (
        <div className="r" key={i}>{r.color && <i style={{ background: r.color }} />}<span>{r.label}</span><b style={{ marginLeft: 'auto' }}>{r.value}</b></div>
      ))}
    </div>
  )
}

/* ---------- nice ticks ---------- */
export function niceMax(v: number) {
  if (v <= 0) return 1
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p
}
const ticks = (max: number, n = 4) => Array.from({ length: n + 1 }, (_, i) => (max / n) * i)
const kfmt = (v: number) => (v >= 1e5 ? `${+(v / 1e5).toFixed(1)}L` : v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : `${+v.toFixed(v < 10 && v % 1 ? 1 : 0)}`)

/* ---------- legend + table toggle wrapper ---------- */
export interface LegendItem { label: string; color: string; line?: boolean; dashed?: boolean }
export function Legend({ items }: { items: LegendItem[] }) {
  return <div className="hq-legend">{items.map((it) => <span key={it.label}><i className={it.line ? 'line' : ''} style={{ background: it.dashed ? `repeating-linear-gradient(90deg, ${it.color} 0 4px, transparent 4px 7px)` : it.color }} />{it.label}</span>)}</div>
}
export function ChartPanel({ title, sub, legend, table, children, action, className, style }: {
  title: string; sub?: ReactNode; legend?: LegendItem[]; table?: { head: string[]; rows: (string | number)[][] }; children: ReactNode; action?: ReactNode; className?: string; style?: React.CSSProperties
}) {
  const [asTable, setAsTable] = useState(false)
  return (
    <section className={'hq-panel ' + (className ?? '')} style={style}>
      <div className="hq-ph">
        <div><h2>{title}</h2>{sub && <div className="sub">{sub}</div>}</div>
        <div className="act">
          {action}
          {table && <button className={'hq-mini' + (asTable ? ' on' : '')} onClick={() => setAsTable(!asTable)} aria-pressed={asTable}>Table</button>}
        </div>
      </div>
      {legend && legend.length > 1 && <div style={{ marginBottom: 10 }}><Legend items={legend} /></div>}
      {asTable && table ? (
        <div className="hq-tblview">
          <table className="hq-table"><thead><tr>{table.head.map((h, i) => <th key={h} className={i ? 'num' : ''}>{h}</th>)}</tr></thead>
            <tbody>{table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={j ? 'num' : ''}>{c}</td>)}</tr>)}</tbody></table>
        </div>
      ) : children}
    </section>
  )
}

/* ---------- sparkline (KPI strip) ---------- */
export function Spark({ values, color = SERIES[0], w = 120, h = 28 }: { values: number[]; color?: string; w?: number; h?: number }) {
  if (values.length < 2) return null
  const max = Math.max(...values), min = Math.min(...values)
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (w - 4) + 2, h - 3 - ((v - min) / (max - min || 1)) * (h - 6)])
  const last = pts[pts.length - 1]
  return (
    <svg className="spark" width={w} height={h} aria-hidden>
      <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r={2.5} fill={color} />
    </svg>
  )
}

/* ---------- multi-line chart with crosshair ---------- */
export interface LineSeries { name: string; color: string; values: number[]; area?: boolean; dashed?: boolean }
export function LineChart({ labels, series, height = 240, fmt = kfmt, tipFmt, yMax, markLast = true, splitAt }: {
  labels: string[]; series: LineSeries[]; height?: number; fmt?: (v: number) => string; tipFmt?: (v: number) => string; yMax?: number; markLast?: boolean; splitAt?: number
}) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const [tip, setTip] = useState<Tip | null>(null)
  const padL = 44, padR = 16, padT = 10, padB = 26
  const iw = Math.max(10, W - padL - padR), ih = height - padT - padB
  const max = yMax ?? niceMax(Math.max(1, ...series.flatMap((s) => s.values.filter((v) => Number.isFinite(v)))))
  const x = (i: number) => padL + (labels.length < 2 ? iw / 2 : (i / (labels.length - 1)) * iw)
  const y = (v: number) => padT + ih - (v / max) * ih
  const every = Math.ceil(labels.length / Math.max(2, Math.floor(iw / 70)))
  const move = (e: React.MouseEvent) => {
    const r = (e.currentTarget as SVGElement).getBoundingClientRect()
    const i = Math.max(0, Math.min(labels.length - 1, Math.round(((e.clientX - r.left - padL) / iw) * (labels.length - 1))))
    setHover(i)
    setTip({ x: e.clientX, y: e.clientY, title: labels[i], rows: series.filter((s) => Number.isFinite(s.values[i])).map((s) => ({ color: s.color, label: s.name, value: (tipFmt ?? fmt)(s.values[i]) })) })
  }
  const path = (vals: number[]) => {
    let d = '', pen = false
    vals.forEach((v, i) => { if (!Number.isFinite(v)) { pen = false; return } d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`; pen = true })
    return d
  }
  return (
    <div ref={ref} className="hq-chart" style={{ height }}>
      {W > 0 && (
        <svg width={W} height={height} onMouseMove={move} onMouseLeave={() => { setHover(null); setTip(null) }} role="img" aria-label={series.map((s) => s.name).join(', ')}>
          {ticks(max).map((t) => (
            <g key={t}><line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke={t === 0 ? AXIS : GRID} strokeWidth={1} /><text x={padL - 8} y={y(t) + 4} textAnchor="end">{fmt(t)}</text></g>
          ))}
          {splitAt !== undefined && <g><line x1={x(splitAt)} x2={x(splitAt)} y1={padT} y2={padT + ih} stroke={AXIS} strokeDasharray="3 3" /><text x={x(splitAt) + 6} y={padT + 10}>Forecast</text></g>}
          {labels.map((l, i) => (i % every === 0 || i === labels.length - 1) && (labels.length - 1 - i >= every / 2 || i === labels.length - 1) ? <text key={i} x={x(i)} y={height - 6} textAnchor={i === 0 ? 'start' : i === labels.length - 1 ? 'end' : 'middle'}>{l}</text> : null)}
          {series.map((s) => s.area && (
            <path key={s.name + 'a'} d={`${path(s.values)}L${x(s.values.length - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill={s.color} opacity={0.1} />
          ))}
          {series.map((s) => <path key={s.name} d={path(s.values)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dashed ? '5 4' : undefined} />)}
          {markLast && series.map((s) => { const i = s.values.length - 1; return Number.isFinite(s.values[i]) ? <circle key={s.name + 'l'} cx={x(i)} cy={y(s.values[i])} r={4} fill={s.color} stroke="#fff" strokeWidth={2} /> : null })}
          {hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={padT} y2={padT + ih} stroke="#8a90a4" strokeWidth={1} />
              {series.map((s) => Number.isFinite(s.values[hover]) && <circle key={s.name} cx={x(hover)} cy={y(s.values[hover])} r={4.5} fill={s.color} stroke="#fff" strokeWidth={2} />)}
            </g>
          )}
        </svg>
      )}
      <Tooltip tip={tip} />
    </div>
  )
}

/* ---------- stacked / single columns ---------- */
export interface ColSeries { name: string; color: string; values: number[] }
export function Columns({ labels, series, height = 240, fmt = kfmt, tipFmt, highlight, totalLabel = 'Total', yMax }: {
  labels: string[]; series: ColSeries[]; height?: number; fmt?: (v: number) => string; tipFmt?: (v: number) => string; highlight?: number; totalLabel?: string; yMax?: number
}) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const [tip, setTip] = useState<Tip | null>(null)
  const [hi, setHi] = useState<number | null>(null)
  const padL = 44, padR = 8, padT = 10, padB = 26
  const iw = Math.max(10, W - padL - padR), ih = height - padT - padB
  const totals = labels.map((_, i) => series.reduce((a, s) => a + (s.values[i] ?? 0), 0))
  const max = yMax ?? niceMax(Math.max(1, ...totals))
  const slot = iw / labels.length
  const bw = Math.min(24, Math.max(4, slot - 4))
  const y = (v: number) => padT + ih - (v / max) * ih
  const every = Math.ceil(labels.length / Math.max(2, Math.floor(iw / 64)))
  return (
    <div ref={ref} className="hq-chart" style={{ height }}>
      {W > 0 && (
        <svg width={W} height={height} onMouseLeave={() => { setTip(null); setHi(null) }} role="img" aria-label={series.map((s) => s.name).join(', ')}>
          {ticks(max).map((t) => <g key={t}><line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke={t === 0 ? AXIS : GRID} /><text x={padL - 8} y={y(t) + 4} textAnchor="end">{fmt(t)}</text></g>)}
          {labels.map((l, i) => {
            const cx = padL + slot * i + slot / 2
            let acc = 0
            const segs = series.map((s, k) => {
              const v = s.values[i] ?? 0
              const y0 = y(acc), y1 = y(acc + v)
              acc += v
              const top = k === series.length - 1 || series.slice(k + 1).every((n) => !(n.values[i] > 0))
              const h = Math.max(0, y0 - y1 - (k > 0 && v > 0 ? 2 : 0))
              if (v <= 0 || h <= 0) return null
              const x0 = cx - bw / 2, r = top ? Math.min(4, bw / 2, h) : 0
              const d = r ? `M${x0},${y0 - (k > 0 ? 2 : 0)}V${y1 + r}Q${x0},${y1} ${x0 + r},${y1}H${x0 + bw - r}Q${x0 + bw},${y1} ${x0 + bw},${y1 + r}V${y0 - (k > 0 ? 2 : 0)}Z` : `M${x0},${y0 - (k > 0 ? 2 : 0)}V${y1}H${x0 + bw}V${y0 - (k > 0 ? 2 : 0)}Z`
              const dim = (hi !== null && hi !== i) || (highlight !== undefined && highlight !== i && hi === null)
              return <path key={s.name} d={d} fill={s.color} opacity={dim ? 0.45 : 1} />
            })
            return (
              <g key={i}>
                {segs}
                <rect x={padL + slot * i} y={padT} width={slot} height={ih} fill="transparent"
                  onMouseMove={(e) => { setHi(i); setTip({ x: e.clientX, y: e.clientY, title: l, rows: [...series.map((s) => ({ color: s.color, label: s.name, value: (tipFmt ?? fmt)(s.values[i] ?? 0) })), ...(series.length > 1 ? [{ label: totalLabel, value: (tipFmt ?? fmt)(totals[i]) }] : [])] }) }} />
                {(i % every === 0) && <text x={cx} y={height - 6} textAnchor="middle">{l}</text>}
              </g>
            )
          })}
        </svg>
      )}
      <Tooltip tip={tip} />
    </div>
  )
}

/* ---------- horizontal bars (ranked categories) ---------- */
export interface HBar { label: string; value: number; color?: string; note?: string; parts?: { name: string; value: number; color: string }[] }
export function HBars({ bars, fmt = kfmt, tipFmt, max: maxIn, labelW = 128, rowH = 30, onPick }: {
  bars: HBar[]; fmt?: (v: number) => string; tipFmt?: (v: number) => string; max?: number; labelW?: number; rowH?: number; onPick?: (label: string) => void
}) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const [tip, setTip] = useState<Tip | null>(null)
  const valW = 64
  const iw = Math.max(10, W - labelW - valW - 8)
  const max = maxIn ?? Math.max(1, ...bars.map((b) => b.value))
  const bh = Math.min(18, rowH - 10)
  const h = bars.length * rowH
  return (
    <div ref={ref} className="hq-chart" style={{ height: h }}>
      {W > 0 && (
        <svg width={W} height={h} onMouseLeave={() => setTip(null)} role="img" aria-label="Bar chart">
          <line x1={labelW} x2={labelW} y1={0} y2={h} stroke={AXIS} />
          {bars.map((b, i) => {
            const yy = i * rowH + (rowH - bh) / 2
            const parts = b.parts ?? [{ name: b.label, value: b.value, color: b.color ?? SERIES[0] }]
            let acc = 0
            return (
              <g key={b.label} style={{ cursor: onPick ? 'pointer' : 'default' }} onClick={() => onPick?.(b.label)}
                onMouseMove={(e) => setTip({ x: e.clientX, y: e.clientY, title: b.label, rows: [...(b.parts ? b.parts.map((p) => ({ color: p.color, label: p.name, value: (tipFmt ?? fmt)(p.value) })) : [{ color: b.color ?? SERIES[0], label: b.note ?? 'Value', value: (tipFmt ?? fmt)(b.value) }])] })}>
                <rect x={0} y={i * rowH} width={W} height={rowH} fill="transparent" />
                <text x={labelW - 10} y={i * rowH + rowH / 2 + 4} textAnchor="end" className="lbl" style={{ fontWeight: 500 }}>{b.label}</text>
                {parts.map((p, k) => {
                  const w0 = (acc / max) * iw
                  acc += p.value
                  const w = Math.max(0, (p.value / max) * iw - (k < parts.length - 1 ? 2 : 0))
                  const last = k === parts.length - 1
                  const r = last ? Math.min(4, w, bh / 2) : 0
                  const x0 = labelW + 1 + w0
                  return w > 0 ? <path key={p.name} d={r ? `M${x0},${yy}H${x0 + w - r}Q${x0 + w},${yy} ${x0 + w},${yy + r}V${yy + bh - r}Q${x0 + w},${yy + bh} ${x0 + w - r},${yy + bh}H${x0}Z` : `M${x0},${yy}H${x0 + w}V${yy + bh}H${x0}Z`} fill={p.color} /> : null
                })}
                <text x={labelW + 1 + (b.value / max) * iw + 8} y={i * rowH + rowH / 2 + 4} className="lbl">{fmt(b.value)}</text>
              </g>
            )
          })}
        </svg>
      )}
      <Tooltip tip={tip} />
    </div>
  )
}

/* ---------- heatmap (sequential, one hue) ---------- */
const BLUE_RAMP = ['#eef4fd', '#d3e3f9', '#a9c9f3', '#76a9ea', '#4a8be2', '#257de0', '#1a5fae', '#13467f']
export function Heatmap({ rows, cols, values, fmt = (v: number) => String(Math.round(v)), cellH = 34, unit = '' }: {
  rows: string[]; cols: string[]; values: number[][]; fmt?: (v: number) => string; cellH?: number; unit?: string
}) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const [tip, setTip] = useState<Tip | null>(null)
  const labelW = 120, top = 22
  const cw = Math.max(10, (W - labelW) / cols.length)
  const all = values.flat()
  const max = Math.max(1, ...all), min = Math.min(...all)
  const color = (v: number) => BLUE_RAMP[Math.min(BLUE_RAMP.length - 1, Math.floor(((v - min) / (max - min || 1)) * (BLUE_RAMP.length - 0.001)))]
  const h = top + rows.length * cellH
  return (
    <div ref={ref} className="hq-chart" style={{ height: h + 34 }}>
      {W > 0 && (
        <svg width={W} height={h + 34} onMouseLeave={() => setTip(null)} role="img" aria-label="Heatmap">
          {cols.map((c, j) => <text key={c} x={labelW + cw * j + cw / 2} y={14} textAnchor="middle">{c}</text>)}
          {rows.map((r, i) => (
            <g key={r}>
              <text x={labelW - 10} y={top + i * cellH + cellH / 2 + 4} textAnchor="end" className="lbl" style={{ fontWeight: 500 }}>{r}</text>
              {cols.map((c, j) => {
                const v = values[i][j]
                const fill = color(v)
                const dark = BLUE_RAMP.indexOf(fill) >= 4
                return (
                  <g key={c} onMouseMove={(e) => setTip({ x: e.clientX, y: e.clientY, title: `${r}, ${c}`, rows: [{ label: unit || 'Value', value: fmt(v) }] })}>
                    <rect x={labelW + cw * j + 1} y={top + i * cellH + 1} width={cw - 2} height={cellH - 2} rx={4} fill={fill} />
                    {cw > 34 && <text x={labelW + cw * j + cw / 2} y={top + i * cellH + cellH / 2 + 4} textAnchor="middle" style={{ fill: dark ? '#fff' : '#1b2033', fontSize: 11 }}>{fmt(v)}</text>}
                  </g>
                )
              })}
            </g>
          ))}
          <g transform={`translate(${labelW},${h + 12})`}>
            <text x={0} y={14}>{fmt(min)}</text>
            {BLUE_RAMP.map((c, k) => <rect key={c} x={40 + k * 22} y={4} width={20} height={12} rx={2} fill={c} />)}
            <text x={40 + BLUE_RAMP.length * 22 + 6} y={14}>{fmt(max)}{unit ? ' ' + unit : ''}</text>
          </g>
        </svg>
      )}
      <Tooltip tip={tip} />
    </div>
  )
}

/* ---------- one stacked bar for part-to-whole ---------- */
export function SegBar({ parts, fmt = (v: number) => String(v), height = 28 }: { parts: { label: string; value: number; color: string; dark?: boolean }[]; fmt?: (v: number) => string; height?: number }) {
  const tot = parts.reduce((a, p) => a + p.value, 0) || 1
  const [tip, setTip] = useState<Tip | null>(null)
  return (
    <>
      <div className="hq-segbar" style={{ height }} onMouseLeave={() => setTip(null)}>
        {parts.filter((p) => p.value > 0).map((p) => (
          <div key={p.label} className={p.dark ? 'dark' : ''} style={{ flex: p.value, background: p.color }}
            onMouseMove={(e) => setTip({ x: e.clientX, y: e.clientY, title: p.label, rows: [{ color: p.color, label: 'Share', value: `${Math.round((100 * p.value) / tot)}%` }, { label: 'Count', value: fmt(p.value) }] })}>
            {p.value / tot > 0.09 ? `${Math.round((100 * p.value) / tot)}%` : ''}
          </div>
        ))}
      </div>
      <Tooltip tip={tip} />
    </>
  )
}

/* ---------- a gentle "now" ticker for live pages ---------- */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t) }, [ms])
  return now
}
