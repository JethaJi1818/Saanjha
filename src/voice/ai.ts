// Talks to /api/saathi (Vercel function → Lyzr agent). Returns null on any problem so the
// rule-based brain can take over without the user noticing.

export type Intent = 'load' | 'choose' | 'yes' | 'no' | 'where' | 'price' | 'wallet' | 'human' | 'new_load' | 'cancel'
  | 'repeat' | 'offers' | 'earnings' | 'route' | 'offline' | 'online' | 'question' | 'unclear'
export interface AIResult {
  intent: Intent
  crop: string | null
  kg: number | null
  from: string | null
  to: string | null
  day: number | null
  share: boolean | null
  answer: string | null
}

let disabled = false // set when the server says AI isn't configured, so we stop asking
export const aiAvailable = () => !disabled

export async function understand(req: { text: string; lang: string; role: string; state: unknown; saathiSaid: string; sessionId: string }): Promise<AIResult | null> {
  if (disabled) return null
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 8000)
  try {
    const r = await fetch('/api/saathi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
      signal: ctrl.signal,
    })
    if (r.status === 501 || r.status === 404 || r.status === 405) { disabled = true; return null }
    if (!r.ok) return null
    const j = await r.json()
    return j?.ok && j.data ? (j.data as AIResult) : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
