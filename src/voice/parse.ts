import { VILLAGES } from '../data/geo'

export function norm(t: string) {
  const dev = '०१२३४५६७८९'
  t = t.toLowerCase().replace(/[०-९]/g, (c) => String(dev.indexOf(c)))
  const words: Record<string, number> = { 'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'छः': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10, 'बीस': 20, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20, ik: 1, teen: 3, char: 4, chaar: 4, panj: 5, paanch: 5, das: 10 }
  return t.split(/(\s+)/).map((w) => (words[w] !== undefined ? String(words[w]) : w)).join('')
}
export function has(t: string, list: string[]) {
  const toks = t.split(/[^a-z0-9ऀ-ॿ]+/)
  return list.some((w) => (/^[a-z]+$/.test(w) && w.length <= 4 ? toks.includes(w) : t.includes(w)))
}
export const YES = ['haan', 'han', 'haa', 'ha', 'yes', 'yeah', 'ok', 'okay', 'sure', 'ji', 'theek', 'thik', 'send', 'bhej', 'book', 'take', 'accept', 'le lo', 'lelo', 'हाँ', 'हां', 'जी', 'ठीक', 'भेज', 'बुक', 'सही', 'चलो', 'ले लो', 'लेलो', 'चलेगा', 'मंज़ूर']
export const NO = ['nahi', 'nahin', 'no', 'mat', 'nope', 'skip', 'chhod', 'cancel', 'नहीं', 'नही', 'मत', 'छोड़']

const CROPW: Record<string, string[]> = {
  Wheat: ['wheat', 'kanak', 'gehu', 'gehun', 'gehoon', 'गेहूं', 'गेहूँ', 'गेहू', 'कणक', 'कनक'],
  Paddy: ['paddy', 'jhona', 'dhan', 'dhaan', 'rice', 'धान', 'झोना', 'चावल'],
  Potato: ['potato', 'aloo', 'alu', 'आलू'],
  Vegetables: ['vegetable', 'sabzi', 'sabji', 'सब्जी', 'सब्ज़ी'],
  Fertiliser: ['fertiliser', 'fertilizer', 'khad', 'urea', 'खाद', 'यूरिया'],
}
const VILLW: Record<string, string[]> = {
  Kheri: ['kheri', 'khedi', 'खेड़ी', 'खेड़ी', 'खेरी'], Bhagwanpura: ['bhagwanpura', 'भगवानपुरा'], Rampur: ['rampur', 'रामपुर'], Machhiwara: ['machhiwara', 'machiwara', 'माछीवाड़ा', 'माछीवाड़ा'],
  Bhamian: ['bhamian', 'भमियां'], Doraha: ['doraha', 'दोराहा'], Payal: ['payal', 'पायल'], Sahnewal: ['sahnewal', 'साहनेवाल'], Mullanpur: ['mullanpur', 'मुल्लांपुर'], Raikot: ['raikot', 'रायकोट'],
}
const MANDIW: Record<string, string[]> = {
  'Khanna Mandi': ['khanna', 'खन्ना'], 'Samrala Mandi': ['samrala', 'समराला'], 'Ludhiana Mandi': ['ludhiana', 'लुधियाना'], 'Jagraon Mandi': ['jagraon', 'जगराओं', 'जगरांव', 'जगराँव'],
}
export interface Parsed { crop?: string; kg?: number; from?: string; to?: string; day?: number }
export function parseLoad(t: string, expectKg = false): Parsed {
  const g: Parsed = {}
  for (const k in CROPW) if (has(t, CROPW[k])) g.crop = k
  const m = t.match(/(\d+(?:\.\d+)?)\s*(सौ|sau|hundred)?\s*(quintal|qtl|kwintal|kuintal|क्विंटल|क्वींटल|ton|tonne|टन|kg|kgs|kilo|kilogram|किलो|केजी)?/)
  if (m && (m[2] || m[3] || expectKg)) {
    let n = parseFloat(m[1]); if (m[2]) n *= 100
    const u = m[3] || ''
    if (/quintal|qtl|kwintal|kuintal|क्विंटल|क्वींटल/.test(u)) n *= 100
    else if (/ton|टन/.test(u)) n *= 1000
    else if (!u && n <= 35) n *= 100
    if (n >= 20 && n <= 3500) g.kg = Math.round(n)
  }
  // "X se Y" → from X; mandi names → to
  for (const k in MANDIW) if (has(t, MANDIW[k])) g.to = k
  for (const k in VILLW) if (has(t, VILLW[k])) g.from = k
  if (!g.from && has(t, ['samrala se', 'समराला से'])) g.from = 'Samrala'
  if (has(t, ['parso', 'parson', 'day after', 'परसों'])) g.day = 2
  else if (has(t, ['kal', 'tomorrow', 'कल'])) g.day = 1
  else if (has(t, ['aaj', 'today', 'आज', 'abhi'])) g.day = 0
  return g
}
export const isVillage = (v: string) => (VILLAGES as readonly string[]).includes(v)
