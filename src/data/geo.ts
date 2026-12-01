import type { VehicleType } from './types'

export const VILLAGES = ['Kheri', 'Bhagwanpura', 'Rampur', 'Machhiwara', 'Bhamian', 'Doraha', 'Payal', 'Sahnewal', 'Mullanpur', 'Raikot', 'Samrala'] as const
export const MANDIS = ['Khanna Mandi', 'Samrala Mandi', 'Ludhiana Mandi', 'Jagraon Mandi'] as const

export const HINDI: Record<string, string> = {
  Kheri: 'खेड़ी', Bhagwanpura: 'भगवानपुरा', Rampur: 'रामपुर', Machhiwara: 'माछीवाड़ा', Bhamian: 'भमियां', Doraha: 'दोराहा',
  Payal: 'पायल', Sahnewal: 'साहनेवाल', Mullanpur: 'मुल्लांपुर', Raikot: 'रायकोट', Samrala: 'समराला',
  'Khanna Mandi': 'खन्ना मंडी', 'Samrala Mandi': 'समराला मंडी', 'Ludhiana Mandi': 'लुधियाना मंडी', 'Jagraon Mandi': 'जगराओं मंडी',
}

// road distance in km from each village to each mandi
const KM: Record<string, [number, number, number, number]> = {
  Kheri: [42, 18, 48, 70], Bhagwanpura: [40, 16, 50, 72], Rampur: [39, 15, 45, 68], Machhiwara: [32, 14, 38, 75],
  Bhamian: [30, 17, 34, 72], Doraha: [20, 22, 24, 52], Payal: [28, 30, 30, 48], Sahnewal: [30, 28, 15, 50],
  Mullanpur: [55, 50, 20, 22], Raikot: [52, 58, 40, 25], Samrala: [25, 2, 40, 70],
}
export function km(village: string, mandi: string): number {
  const i = (MANDIS as readonly string[]).indexOf(mandi)
  const row = KM[village]
  if (!row || i < 0) return 30
  return row[i]
}

// positions for the little route map (viewBox 0 0 520 340)
export const POS: Record<string, [number, number]> = {
  Kheri: [110, 95], Bhagwanpura: [150, 60], Rampur: [165, 125], Machhiwara: [250, 50], Bhamian: [285, 95], Doraha: [215, 215],
  Payal: [150, 255], Sahnewal: [300, 245], Mullanpur: [70, 205], Raikot: [85, 305], Samrala: [225, 120],
  'Khanna Mandi': [430, 150], 'Samrala Mandi': [232, 128], 'Ludhiana Mandi': [365, 290], 'Jagraon Mandi': [28, 290],
}

export const VEHICLES: Record<VehicleType, { cap: number; base: number; perKm: number }> = {
  'Tata Ace': { cap: 1000, base: 800, perKm: 38 },
  'Mahindra Pickup': { cap: 1700, base: 1100, perKm: 48 },
  'Tractor trolley': { cap: 3500, base: 1400, perKm: 55 },
}
export function vehicleFor(kg: number): VehicleType {
  if (kg <= 1000) return 'Tata Ace'
  if (kg <= 1700) return 'Mahindra Pickup'
  return 'Tractor trolley'
}

export const PUNJABI: Record<string, string> = {
  Kheri: 'ਖੇੜੀ', Bhagwanpura: 'ਭਗਵਾਨਪੁਰਾ', Rampur: 'ਰਾਮਪੁਰ', Machhiwara: 'ਮਾਛੀਵਾੜਾ', Bhamian: 'ਭਮੀਆਂ', Doraha: 'ਦੋਰਾਹਾ',
  Payal: 'ਪਾਇਲ', Sahnewal: 'ਸਾਹਨੇਵਾਲ', Mullanpur: 'ਮੁੱਲਾਂਪੁਰ', Raikot: 'ਰਾਏਕੋਟ', Samrala: 'ਸਮਰਾਲਾ',
  'Khanna Mandi': 'ਖੰਨਾ ਮੰਡੀ', 'Samrala Mandi': 'ਸਮਰਾਲਾ ਮੰਡੀ', 'Ludhiana Mandi': 'ਲੁਧਿਆਣਾ ਮੰਡੀ', 'Jagraon Mandi': 'ਜਗਰਾਓਂ ਮੰਡੀ',
}
export const placeLocal = (p: string, lang: string) => (lang === 'pa' ? PUNJABI[p] : HINDI[p]) ?? p

export interface Crop { id: string; hi: string; pa: string; perishable: boolean; group: 'grain' | 'veg' | 'other' }
export const VEGETABLES: Crop[] = [
  { id: 'Potato', hi: 'आलू', pa: 'ਆਲੂ', perishable: false, group: 'veg' },
  { id: 'Onion', hi: 'प्याज़', pa: 'ਪਿਆਜ਼', perishable: false, group: 'veg' },
  { id: 'Tomato', hi: 'टमाटर', pa: 'ਟਮਾਟਰ', perishable: true, group: 'veg' },
  { id: 'Cauliflower', hi: 'फूलगोभी', pa: 'ਫੁੱਲ ਗੋਭੀ', perishable: true, group: 'veg' },
  { id: 'Cabbage', hi: 'पत्तागोभी', pa: 'ਬੰਦ ਗੋਭੀ', perishable: true, group: 'veg' },
  { id: 'Brinjal', hi: 'बैंगन', pa: 'ਬੈਂਗਣ', perishable: true, group: 'veg' },
  { id: 'Okra', hi: 'भिंडी', pa: 'ਭਿੰਡੀ', perishable: true, group: 'veg' },
  { id: 'Peas', hi: 'मटर', pa: 'ਮਟਰ', perishable: true, group: 'veg' },
  { id: 'Carrot', hi: 'गाजर', pa: 'ਗਾਜਰ', perishable: true, group: 'veg' },
  { id: 'Radish', hi: 'मूली', pa: 'ਮੂਲੀ', perishable: true, group: 'veg' },
  { id: 'Spinach', hi: 'पालक', pa: 'ਪਾਲਕ', perishable: true, group: 'veg' },
  { id: 'Mustard greens', hi: 'सरसों का साग', pa: 'ਸਰ੍ਹੋਂ ਦਾ ਸਾਗ', perishable: true, group: 'veg' },
  { id: 'Bottle gourd', hi: 'लौकी', pa: 'ਘੀਆ', perishable: true, group: 'veg' },
  { id: 'Bitter gourd', hi: 'करेला', pa: 'ਕਰੇਲਾ', perishable: true, group: 'veg' },
  { id: 'Pumpkin', hi: 'कद्दू', pa: 'ਕੱਦੂ', perishable: true, group: 'veg' },
  { id: 'Cucumber', hi: 'खीरा', pa: 'ਖੀਰਾ', perishable: true, group: 'veg' },
  { id: 'Capsicum', hi: 'शिमला मिर्च', pa: 'ਸ਼ਿਮਲਾ ਮਿਰਚ', perishable: true, group: 'veg' },
  { id: 'Green chilli', hi: 'हरी मिर्च', pa: 'ਹਰੀ ਮਿਰਚ', perishable: true, group: 'veg' },
  { id: 'Garlic', hi: 'लहसुन', pa: 'ਲਸਣ', perishable: false, group: 'veg' },
  { id: 'Ginger', hi: 'अदरक', pa: 'ਅਦਰਕ', perishable: false, group: 'veg' },
]
export const CROPS: Crop[] = [
  { id: 'Wheat', hi: 'गेहूं', pa: 'ਕਣਕ', perishable: false, group: 'grain' },
  { id: 'Paddy', hi: 'धान', pa: 'ਝੋਨਾ', perishable: false, group: 'grain' },
  { id: 'Maize', hi: 'मक्का', pa: 'ਮੱਕੀ', perishable: false, group: 'grain' },
  ...VEGETABLES,
  { id: 'Vegetables', hi: 'मिली-जुली सब्ज़ी', pa: 'ਰਲਵੀਂ ਸਬਜ਼ੀ', perishable: true, group: 'veg' },
  { id: 'Fertiliser', hi: 'खाद', pa: 'ਖਾਦ', perishable: false, group: 'other' },
  { id: 'Other', hi: 'अन्य', pa: 'ਹੋਰ', perishable: false, group: 'other' },
]
export const cropOf = (c: string) => CROPS.find((x) => x.id === c)
export const cropHi = (c: string) => cropOf(c)?.hi ?? c
export const cropLocal = (c: string, lang: string) => (lang === 'pa' ? cropOf(c)?.pa : cropOf(c)?.hi) ?? c
export const isVeg = (c: string) => cropOf(c)?.group === 'veg'
