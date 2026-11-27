export const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN')
export const uid = (p = '') => p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3)
export const code4 = () => String(1000 + Math.floor(Math.random() * 9000))

export function dayDate(day: number) {
  const d = new Date()
  d.setDate(d.getDate() + day)
  return d
}
export function dayLabel(day: number) {
  const d = dayDate(day)
  const name = day === 0 ? 'Today' : day === 1 ? 'Tomorrow' : day === 2 ? 'Day after' : ''
  const date = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
  return name ? `${name} · ${date}` : date
}
export const dayHi = (day: number) => (day === 0 ? 'आज' : day === 1 ? 'कल' : 'परसों')
export function ago(t: number) {
  const s = Math.max(1, Math.round((Date.now() - t) / 1000))
  if (s < 60) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return m + ' min ago'
  const h = Math.round(m / 60)
  if (h < 24) return h + ' hr ago'
  return Math.round(h / 24) + ' d ago'
}
export function time(t: number) {
  return new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
}
export function maskPhone(p: string) {
  const d = p.replace(/\D/g, '')
  return '+91 ••••• •' + d.slice(-4)
}
