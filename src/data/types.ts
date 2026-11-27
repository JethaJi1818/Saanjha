export type Role = 'farmer' | 'driver'

export interface Vehicle { type: VehicleType; number: string }
export type VehicleType = 'Tata Ace' | 'Mahindra Pickup' | 'Tractor trolley'

export interface User {
  id: string
  role: Role
  name: string
  phone: string
  village: string
  vehicle?: Vehicle
  online?: boolean
  upi?: string
  joinedByCall?: boolean
}

export type LoadStatus = 'searching' | 'matched' | 'picked' | 'in_transit' | 'delivered' | 'cancelled'

export interface Load {
  id: string
  farmerId: string
  farmerName: string
  crop: string
  kg: number
  from: string
  to: string
  day: number // days from today
  windowEnd: number // latest day this shipper can go
  share: boolean
  quoted: number // locked price
  soloFare: number
  status: LoadStatus
  tripId?: string
  createdAt: number
  deliveryCode: string
  payment: 'held' | 'released' | 'refunded' | 'none'
  seed?: boolean
  byCall?: boolean
}

export type TripStatus = 'open' | 'accepted' | 'picking' | 'in_transit' | 'delivered' | 'cancelled'

export interface ReturnLoad {
  id: string
  from: string // mandi
  to: string // village
  kg: number
  what: string
  dealer: string
  pay: number
  status: 'offered' | 'accepted' | 'picked' | 'delivered'
}

export interface Trip {
  id: string
  loadIds: string[]
  to: string
  day: number
  vehicleType: VehicleType
  fare: number
  km: number
  status: TripStatus
  driverId?: string
  driverName?: string
  vehicleNo?: string
  simulated?: boolean
  acceptedAt?: number
  pickedLoadIds: string[]
  returnLoad?: ReturnLoad
  skippedBy: string[]
  history: { status: TripStatus; at: number; note?: string }[]
  rematchedFrom?: string
  createdAt: number
}

export interface Txn {
  id: string
  at: number
  amount: number // + credit, - debit
  kind: 'topup' | 'held' | 'released' | 'refund' | 'earning' | 'withdraw'
  note: string
}

export interface Wallet { balance: number; held: number; txns: Txn[] }

export interface Message {
  id: string
  tripId: string
  fromId: string
  fromName: string
  kind: 'text' | 'voice'
  text?: string
  audio?: string
  seconds?: number
  at: number
}

export interface Notice {
  id: string
  userId: string
  text: string
  at: number
  read: boolean
  link?: string
  tone?: 'good' | 'warn' | 'info'
}

export interface PastTrip { id: string; at: number; route: string; km: number; pay: number; kg: number }

export interface State {
  v: number
  sessionId?: string
  users: User[]
  loads: Load[]
  trips: Trip[]
  wallets: Record<string, Wallet>
  messages: Message[]
  notices: Notice[]
  pastTrips: Record<string, PastTrip[]>
  settings: { autoMatch: boolean; voiceLang: 'hi' | 'en' }
}
