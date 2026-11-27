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

export const VEHICLES: Record<VehicleType, { cap: number; base: number; perKm: number; icon: string }> = {
  'Tata Ace': { cap: 1000, base: 800, perKm: 38, icon: '🛻' },
  'Mahindra Pickup': { cap: 1700, base: 1100, perKm: 48, icon: '🚚' },
  'Tractor trolley': { cap: 3500, base: 1400, perKm: 55, icon: '🚜' },
}
export function vehicleFor(kg: number): VehicleType {
  if (kg <= 1000) return 'Tata Ace'
  if (kg <= 1700) return 'Mahindra Pickup'
  return 'Tractor trolley'
}

export const CROPS = [
  { id: 'Wheat', hi: 'गेहूं', icon: '🌾', perishable: false },
  { id: 'Paddy', hi: 'धान', icon: '🌾', perishable: false },
  { id: 'Potato', hi: 'आलू', icon: '🥔', perishable: true },
  { id: 'Vegetables', hi: 'सब्ज़ी', icon: '🥬', perishable: true },
  { id: 'Fertiliser', hi: 'खाद', icon: '🧴', perishable: false },
  { id: 'Other', hi: 'अन्य', icon: '📦', perishable: false },
]
export const cropIcon = (c: string) => CROPS.find((x) => x.id === c)?.icon ?? '📦'
export const cropHi = (c: string) => CROPS.find((x) => x.id === c)?.hi ?? c
