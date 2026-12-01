import { VILLAGES } from '../data/geo'

export function norm(t: string) {
  const dev = '०१२३४५६७८९', gur = '੦੧੨੩੪੫੬੭੮੯'
  t = t.toLowerCase().replace(/[०-९]/g, (c) => String(dev.indexOf(c))).replace(/[੦-੯]/g, (c) => String(gur.indexOf(c)))
  const words: Record<string, number> = {
    'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'छः': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10, 'बीस': 20,
    'ਇੱਕ': 1, 'ਇਕ': 1, 'ਦੋ': 2, 'ਤਿੰਨ': 3, 'ਚਾਰ': 4, 'ਪੰਜ': 5, 'ਛੇ': 6, 'ਸੱਤ': 7, 'ਅੱਠ': 8, 'ਨੌਂ': 9, 'ਨੌ': 9, 'ਦਸ': 10, 'ਵੀਹ': 20,
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20, ik: 1, teen: 3, char: 4, chaar: 4, panj: 5, paanch: 5, das: 10,
  }
  return t.split(/(\s+)/).map((w) => (words[w] !== undefined ? String(words[w]) : w)).join('')
}
export function has(t: string, list: string[]) {
  const toks = t.split(/[^a-z0-9ऀ-ॿ਀-੿]+/)
  return list.some((w) => (/^[a-z]+$/.test(w) && w.length <= 4 ? toks.includes(w) : t.includes(w)))
}
export const YES = ['haan', 'han', 'haa', 'ha', 'yes', 'yeah', 'ok', 'okay', 'sure', 'ji', 'theek', 'thik', 'send', 'bhej', 'book', 'take', 'accept', 'le lo', 'lelo',
  'हाँ', 'हां', 'जी', 'ठीक', 'भेज', 'बुक', 'सही', 'चलो', 'ले लो', 'लेलो', 'चलेगा', 'मंज़ूर',
  'ਹਾਂ', 'ਹਾਂਜੀ', 'ਜੀ', 'ਠੀਕ', 'ਭੇਜ', 'ਬੁੱਕ', 'ਸਹੀ', 'ਚੱਲੋ', 'ਲੈ ਲਓ', 'ਲੈ ਲੋ', 'ਮਨਜ਼ੂਰ']
export const NO = ['nahi', 'nahin', 'no', 'mat', 'nope', 'skip', 'chhod', 'cancel', 'नहीं', 'नही', 'मत', 'छोड़', 'ਨਹੀਂ', 'ਨਹੀ', 'ਨਾ', 'ਛੱਡ', 'ਛੱਡੋ']

// order matters: later, more specific entries win (e.g. "patta gobhi" after "gobhi")
const CROPW: [string, string[]][] = [
  ['Vegetables', ['vegetable', 'sabzi', 'sabji', 'सब्जी', 'सब्ज़ी', 'ਸਬਜ਼ੀ', 'ਸਬਜੀ']],
  ['Wheat', ['wheat', 'kanak', 'gehu', 'gehun', 'gehoon', 'गेहूं', 'गेहूँ', 'गेहू', 'कणक', 'कनक', 'ਕਣਕ']],
  ['Paddy', ['paddy', 'jhona', 'dhan', 'dhaan', 'rice', 'धान', 'झोना', 'चावल', 'ਝੋਨਾ', 'ਧਾਨ', 'ਚੌਲ']],
  ['Maize', ['maize', 'corn', 'makka', 'makki', 'मक्का', 'मक्की', 'ਮੱਕੀ', 'ਮੱਕਾ']],
  ['Potato', ['potato', 'aloo', 'alu', 'आलू', 'ਆਲੂ']],
  ['Onion', ['onion', 'pyaz', 'pyaaz', 'kanda', 'प्याज', 'प्याज़', 'ਪਿਆਜ਼', 'ਪਿਆਜ']],
  ['Peas', ['peas', 'matar', 'mattar', 'मटर', 'ਮਟਰ']],
  ['Tomato', ['tomato', 'tamatar', 'टमाटर', 'ਟਮਾਟਰ']],
  ['Cauliflower', ['cauliflower', 'gobhi', 'gobi', 'phool gobhi', 'गोभी', 'ਗੋਭੀ']],
  ['Cabbage', ['cabbage', 'patta gobhi', 'band gobhi', 'bandgobhi', 'पत्तागोभी', 'पत्ता गोभी', 'बंद गोभी', 'ਬੰਦ ਗੋਭੀ', 'ਬੰਦਗੋਭੀ']],
  ['Brinjal', ['brinjal', 'baingan', 'bengan', 'eggplant', 'बैंगन', 'ਬੈਂਗਣ', 'ਬੈਂਗਨ']],
  ['Okra', ['okra', 'bhindi', 'lady finger', 'ladyfinger', 'भिंडी', 'ਭਿੰਡੀ']],
  ['Carrot', ['carrot', 'gajar', 'गाजर', 'ਗਾਜਰ']],
  ['Radish', ['radish', 'mooli', 'muli', 'मूली', 'ਮੂਲੀ']],
  ['Spinach', ['spinach', 'palak', 'पालक', 'ਪਾਲਕ']],
  ['Mustard greens', ['saag', 'sarson', 'mustard', 'साग', 'सरसों', 'ਸਾਗ', 'ਸਰ੍ਹੋਂ', 'ਸਰੋਂ']],
  ['Bottle gourd', ['bottle gourd', 'lauki', 'ghiya', 'ghia', 'लौकी', 'घिया', 'ਘੀਆ', 'ਲੌਕੀ']],
  ['Bitter gourd', ['bitter gourd', 'karela', 'करेला', 'ਕਰੇਲਾ']],
  ['Pumpkin', ['pumpkin', 'kaddu', 'कद्दू', 'ਕੱਦੂ']],
  ['Cucumber', ['cucumber', 'kheera', 'khira', 'खीरा', 'ਖੀਰਾ']],
  ['Green chilli', ['chilli', 'chili', 'mirch', 'hari mirch', 'मिर्च', 'हरी मिर्च', 'ਮਿਰਚ', 'ਹਰੀ ਮਿਰਚ']],
  ['Capsicum', ['capsicum', 'shimla mirch', 'shimla', 'शिमला मिर्च', 'शिमला', 'ਸ਼ਿਮਲਾ']],
  ['Garlic', ['garlic', 'lahsun', 'lehsun', 'lasan', 'लहसुन', 'ਲਸਣ', 'ਲਸਨ']],
  ['Ginger', ['ginger', 'adrak', 'अदरक', 'ਅਦਰਕ']],
  ['Fertiliser', ['fertiliser', 'fertilizer', 'khad', 'urea', 'खाद', 'यूरिया', 'ਖਾਦ', 'ਯੂਰੀਆ']],
]
const VILLW: Record<string, string[]> = {
  Kheri: ['kheri', 'khedi', 'खेड़ी', 'खेड़ी', 'खेरी', 'ਖੇੜੀ'], Bhagwanpura: ['bhagwanpura', 'भगवानपुरा', 'ਭਗਵਾਨਪੁਰਾ'], Rampur: ['rampur', 'रामपुर', 'ਰਾਮਪੁਰ'],
  Machhiwara: ['machhiwara', 'machiwara', 'माछीवाड़ा', 'माछीवाड़ा', 'ਮਾਛੀਵਾੜਾ'], Bhamian: ['bhamian', 'भमियां', 'ਭਮੀਆਂ'], Doraha: ['doraha', 'दोराहा', 'ਦੋਰਾਹਾ'],
  Payal: ['payal', 'पायल', 'ਪਾਇਲ'], Sahnewal: ['sahnewal', 'साहनेवाल', 'ਸਾਹਨੇਵਾਲ'], Mullanpur: ['mullanpur', 'मुल्लांपुर', 'ਮੁੱਲਾਂਪੁਰ'], Raikot: ['raikot', 'रायकोट', 'ਰਾਏਕੋਟ'],
}
const MANDIW: Record<string, string[]> = {
  'Khanna Mandi': ['khanna', 'खन्ना', 'ਖੰਨਾ'], 'Samrala Mandi': ['samrala', 'समराला', 'ਸਮਰਾਲਾ'], 'Ludhiana Mandi': ['ludhiana', 'लुधियाना', 'ਲੁਧਿਆਣਾ', 'ਲੁਧਿਆਣੇ'],
  'Jagraon Mandi': ['jagraon', 'जगराओं', 'जगरांव', 'जगराँव', 'ਜਗਰਾਓਂ', 'ਜਗਰਾਉਂ'],
}
export interface Parsed { crop?: string; kg?: number; from?: string; to?: string; day?: number }
export function parseLoad(t: string, expectKg = false): Parsed {
  const g: Parsed = {}
  for (const [k, ws] of CROPW) if (has(t, ws)) g.crop = k
  const m = t.match(/(\d+(?:\.\d+)?)\s*(सौ|ਸੌ|sau|hundred)?\s*(quintal|qtl|kwintal|kuintal|क्विंटल|क्वींटल|ਕੁਇੰਟਲ|ਕਵਿੰਟਲ|ਕੁਵਿੰਟਲ|ton|tonne|टन|ਟਨ|kg|kgs|kilo|kilogram|किलो|केजी|ਕਿੱਲੋ|ਕਿਲੋ)?/)
  if (m && (m[2] || m[3] || expectKg)) {
    let n = parseFloat(m[1]); if (m[2]) n *= 100
    const u = m[3] || ''
    if (/quintal|qtl|kwintal|kuintal|क्विंटल|क्वींटल|ਕੁਇੰਟਲ|ਕਵਿੰਟਲ|ਕੁਵਿੰਟਲ/.test(u)) n *= 100
    else if (/ton|टन|ਟਨ/.test(u)) n *= 1000
    else if (!u && n <= 35) n *= 100
    if (n >= 20 && n <= 3500) g.kg = Math.round(n)
  }
  for (const k in MANDIW) if (has(t, MANDIW[k])) g.to = k
  for (const k in VILLW) if (has(t, VILLW[k])) g.from = k
  if (has(t, ['parso', 'parson', 'day after', 'परसों', 'ਪਰਸੋਂ', 'ਪਰਸੋਂ'])) g.day = 2
  else if (has(t, ['kal', 'tomorrow', 'कल', 'ਕੱਲ੍ਹ', 'ਕੱਲ', 'ਭਲਕੇ'])) g.day = 1
  else if (has(t, ['aaj', 'today', 'आज', 'abhi', 'ਅੱਜ'])) g.day = 0
  return g
}
export const isVillage = (v: string) => (VILLAGES as readonly string[]).includes(v)
