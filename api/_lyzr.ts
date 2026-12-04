// Shared helpers for the Vercel functions that talk to Lyzr. Files starting with "_" are not routes.

export const LYZR_URL = 'https://agent-prod.studio.lyzr.ai/v3/inference/chat/'

const hits = new Map<string, number[]>()
/** light abuse guard per warm instance */
export function limited(ip: string, max = 40) {
  const now = Date.now()
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 60_000)
  list.push(now)
  hits.set(ip, list)
  return list.length > max
}
export const clientIp = (req: any) => String(req.headers?.['x-forwarded-for'] ?? 'x').split(',')[0].trim()

export function parseBody(req: any): any {
  let body: any = req.body
  if (typeof body === 'string') { try { body = JSON.parse(body) } catch { body = {} } }
  return body ?? {}
}

/** first {...} block in a model reply, fences stripped */
export function firstJson(text: string): any | null {
  if (!text) return null
  const s = text.replace(/```(?:json)?/gi, '').trim()
  const a = s.indexOf('{'), b = s.lastIndexOf('}')
  if (a < 0 || b <= a) return null
  try { return JSON.parse(s.slice(a, b + 1)) } catch { return null }
}

export type LyzrResult = { ok: true; text: string; ms: number } | { ok: false; status: number; reason: string; detail?: string }

export async function callLyzr(agent: string, key: string, session: string, message: string, timeoutMs = 9000): Promise<LyzrResult> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  const started = Date.now()
  try {
    const r = await fetch(LYZR_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': key },
      body: JSON.stringify({ user_id: process.env.LYZR_USER_ID || 'saanjha-app', agent_id: agent, session_id: `${agent}-${session}`, message }),
      signal: ctrl.signal,
    })
    const raw = await r.text()
    if (!r.ok) return { ok: false, status: 502, reason: 'lyzr_' + r.status, detail: raw.slice(0, 200) }
    let out: any
    try { out = JSON.parse(raw) } catch { out = raw }
    const text = typeof out === 'string' ? out : typeof out?.response === 'string' ? out.response : JSON.stringify(out?.response ?? out)
    return { ok: true, text, ms: Date.now() - started }
  } catch (e: any) {
    return { ok: false, status: 504, reason: e?.name === 'AbortError' ? 'timeout' : 'network' }
  } finally {
    clearTimeout(timer)
  }
}
