// Conversational endpoint for the hands-free call: the Lyzr agent leads, the app executes its actions.
import { callLyzr, clientIp, firstJson, limited, parseBody } from './_lyzr.js'

export const DOS = ['none', 'fill', 'pick', 'book', 'top_up', 'cancel_load', 'message', 'call', 'online', 'offline', 'accept', 'skip', 'pickup', 'deliver', 'withdraw', 'cancel_trip', 'open', 'set_language', 'set_theme', 'helpline', 'end_call']
const KEYS = ['role', 'lang', 'user', 'screen', 'app', 'event', 'user_said', 'result']

export function extractTurn(text: string): { say: string; action: Record<string, unknown> } | null {
  const o = firstJson(text)
  if (!o || typeof o.say !== 'string') return null
  const a = o.action && typeof o.action === 'object' ? o.action : { do: 'none' }
  if (!DOS.includes(a.do)) a.do = 'none'
  return { say: o.say.slice(0, 600), action: a }
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, reason: 'method' })
  const key = process.env.LYZR_API_KEY
  const agent = process.env.LYZR_TALK_AGENT_ID || '6b13003fd29894a6406e5919' // Saanjha Saathi Call agent
  if (!key) return res.status(501).json({ ok: false, reason: 'not_configured' })
  if (limited(clientIp(req), 60)) return res.status(429).json({ ok: false, reason: 'rate_limited' })

  const body = parseBody(req)
  const p = body.payload && typeof body.payload === 'object' ? body.payload : {}
  const clean: Record<string, unknown> = {}
  for (const k of KEYS) if (p[k] !== undefined) clean[k] = p[k]
  if (typeof clean.user_said === 'string') clean.user_said = clean.user_said.slice(0, 500)
  if (!['start', 'user', 'result'].includes(String(clean.event))) return res.status(400).json({ ok: false, reason: 'bad_event' })
  const message = JSON.stringify(clean)
  if (message.length > 9000) return res.status(413).json({ ok: false, reason: 'too_big' })
  const session = String(body.sessionId ?? 'web').replace(/[^\w-]/g, '').slice(0, 60) || 'web'

  const r = await callLyzr(agent, key, session, message, 10000)
  if (!r.ok) return res.status(r.status).json({ ok: false, reason: r.reason, detail: r.detail })
  const data = extractTurn(r.text)
  if (!data) return res.status(200).json({ ok: false, reason: 'bad_output', detail: r.text.slice(0, 200) })
  return res.status(200).json({ ok: true, data, ms: r.ms })
}
