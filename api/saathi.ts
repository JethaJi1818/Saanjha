// Intent-only endpoint (classic Saathi): turns one utterance into a structured intent.
import { callLyzr, clientIp, firstJson, limited, parseBody } from './_lyzr.js'

const INTENTS = ['load', 'choose', 'yes', 'no', 'where', 'price', 'wallet', 'human', 'new_load', 'cancel', 'repeat', 'offers', 'earnings', 'route', 'offline', 'online', 'question', 'unclear']

export function extractJson(text: string): Record<string, unknown> | null {
  const o = firstJson(text)
  return o && typeof o === 'object' && INTENTS.includes(o.intent) ? o : null
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, reason: 'method' })
  const key = process.env.LYZR_API_KEY
  const agent = process.env.LYZR_AGENT_ID || '6b0ebe97b64d05e5dd5c4d82' // Saanjha Saathi (intent) agent
  if (!key) return res.status(501).json({ ok: false, reason: 'not_configured' })
  if (limited(clientIp(req))) return res.status(429).json({ ok: false, reason: 'rate_limited' })

  const body = parseBody(req)
  const text = String(body.text ?? '').slice(0, 500)
  if (!text.trim()) return res.status(400).json({ ok: false, reason: 'empty' })
  const lang = ['hi', 'pa', 'en'].includes(body.lang) ? body.lang : 'hi'
  const role = body.role === 'driver' ? 'driver' : 'farmer'
  const session = String(body.sessionId ?? 'web').replace(/[^\w-]/g, '').slice(0, 60) || 'web'
  const message = JSON.stringify({ app_language: lang, user_role: role, state: body.state ?? {}, saathi_said: String(body.saathiSaid ?? '').slice(0, 600), user_said: text }).slice(0, 4000)

  const r = await callLyzr(agent, key, session, message)
  if (!r.ok) return res.status(r.status).json({ ok: false, reason: r.reason, detail: r.detail })
  const data = extractJson(r.text)
  if (!data) return res.status(200).json({ ok: false, reason: 'bad_output', detail: r.text.slice(0, 200) })
  return res.status(200).json({ ok: true, data, ms: r.ms })
}
