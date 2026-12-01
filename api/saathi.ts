// Vercel serverless function: the browser talks to this, this talks to Lyzr.
// The Lyzr API key stays on the server (env var), never in the app bundle.

const LYZR_URL = 'https://agent-prod.studio.lyzr.ai/v3/inference/chat/'
const INTENTS = ['load', 'choose', 'yes', 'no', 'where', 'price', 'wallet', 'human', 'new_load', 'cancel', 'repeat', 'offers', 'earnings', 'route', 'offline', 'online', 'question', 'unclear']

// light abuse guard: max 40 calls per minute per IP (per warm instance)
const hits = new Map<string, number[]>()
function limited(ip: string) {
  const now = Date.now()
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 60_000)
  list.push(now)
  hits.set(ip, list)
  return list.length > 40
}

export function extractJson(text: string): Record<string, unknown> | null {
  if (!text) return null
  const s = text.replace(/```(?:json)?/gi, '').trim()
  const a = s.indexOf('{'), b = s.lastIndexOf('}')
  if (a < 0 || b <= a) return null
  try {
    const o = JSON.parse(s.slice(a, b + 1))
    if (!o || typeof o !== 'object' || !INTENTS.includes(o.intent)) return null
    return o
  } catch { return null }
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, reason: 'method' })
  const key = process.env.LYZR_API_KEY
  const agent = process.env.LYZR_AGENT_ID || '6b0ebe97b64d05e5dd5c4d82' // Saanjha Saathi agent in Lyzr Studio
  if (!key) return res.status(501).json({ ok: false, reason: 'not_configured' })

  const ip = String(req.headers['x-forwarded-for'] ?? 'x').split(',')[0].trim()
  if (limited(ip)) return res.status(429).json({ ok: false, reason: 'rate_limited' })

  let body: any = req.body
  if (typeof body === 'string') { try { body = JSON.parse(body) } catch { body = {} } }
  body = body ?? {}
  const text = String(body.text ?? '').slice(0, 500)
  if (!text.trim()) return res.status(400).json({ ok: false, reason: 'empty' })
  const lang = ['hi', 'pa', 'en'].includes(body.lang) ? body.lang : 'hi'
  const role = body.role === 'driver' ? 'driver' : 'farmer'
  const session = String(body.sessionId ?? 'web').replace(/[^\w-]/g, '').slice(0, 60) || 'web'
  const message = JSON.stringify({
    app_language: lang,
    user_role: role,
    state: body.state ?? {},
    saathi_said: String(body.saathiSaid ?? '').slice(0, 600),
    user_said: text,
  }).slice(0, 4000)

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 9000)
  const started = Date.now()
  try {
    const r = await fetch(LYZR_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': key },
      body: JSON.stringify({
        user_id: process.env.LYZR_USER_ID || 'saanjha-app',
        agent_id: agent,
        session_id: `${agent}-${session}`,
        message,
      }),
      signal: ctrl.signal,
    })
    const raw = await r.text()
    if (!r.ok) return res.status(502).json({ ok: false, reason: 'lyzr_' + r.status, detail: raw.slice(0, 200) })
    let out: any
    try { out = JSON.parse(raw) } catch { out = raw }
    const reply = typeof out === 'string' ? out : typeof out?.response === 'string' ? out.response : JSON.stringify(out?.response ?? out)
    const data = extractJson(reply)
    if (!data) return res.status(200).json({ ok: false, reason: 'bad_output', detail: String(reply).slice(0, 200) })
    return res.status(200).json({ ok: true, data, ms: Date.now() - started })
  } catch (e: any) {
    return res.status(504).json({ ok: false, reason: e?.name === 'AbortError' ? 'timeout' : 'network' })
  } finally {
    clearTimeout(timer)
  }
}
