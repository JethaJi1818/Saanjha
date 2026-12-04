import type { SVGProps } from 'react'
import { Wheat, Sprout, Carrot, Package, FlaskConical, LeafyGreen, Bean, Salad, type LucideProps } from 'lucide-react'
export {
  Wheat, Sprout, Carrot, Package, FlaskConical, Wallet, Bell, Phone, PhoneOff, MessageCircle, Mic, MicOff, House, Plus, User, Map as MapIcon,
  TrendingUp, CircleHelp, Lock, ShieldCheck, Check, X, ArrowRight, RefreshCw, Undo2, Landmark, Search, Pencil, Calendar, MapPin, Fuel, Store,
  Star, Repeat, Volume2, Keyboard, Play, Send, Square, Info, TriangleAlert, Banknote, Smartphone, Clock, Route, ChevronRight, LogOut, RotateCcw,
  CircleCheckBig, Handshake, PartyPopper, Truck, Tractor, Headphones, ClipboardList, MessageSquareText, BellRing, Moon, ArrowLeftRight, CornerDownLeft,
  CirclePlus, Scale, PhoneCall, Hash, Power, LayoutDashboard, ChevronDown, Salad as SaladIcon,
} from 'lucide-react'

// Lucide has no potato; a simple matching line icon
export function Potato({ size = 24, strokeWidth = 2, color = 'currentColor', ...p }: LucideProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" {...(p as SVGProps<SVGSVGElement>)}>
      <path d="M7.5 4.5c3-1.8 7.6-1.3 10.2 1.4 2.8 2.9 3 7.6.5 10.9-2.4 3.2-7 4.4-10.6 2.7C4 18 2.6 13.9 3.6 10.3c.6-2.4 2-4.5 3.9-5.8Z" />
      <path d="M9 9h.01M14 8h.01M15.5 13h.01M10 14.5h.01" strokeWidth={Number(strokeWidth) + 0.6} />
    </svg>
  )
}

const CROP_ICON: Record<string, (p: LucideProps) => JSX.Element> = {
  Wheat: (p) => <Wheat {...p} />, Maize: (p) => <Wheat {...p} />, Paddy: (p) => <Sprout {...p} />, Potato: (p) => <Potato {...p} />,
  Spinach: (p) => <LeafyGreen {...p} />, 'Mustard greens': (p) => <LeafyGreen {...p} />, Cabbage: (p) => <LeafyGreen {...p} />,
  Peas: (p) => <Bean {...p} />, Vegetables: (p) => <Salad {...p} />, Fertiliser: (p) => <FlaskConical {...p} />, Other: (p) => <Package {...p} />,
}
const VEG = ['Onion', 'Tomato', 'Cauliflower', 'Brinjal', 'Okra', 'Carrot', 'Radish', 'Bottle gourd', 'Bitter gourd', 'Pumpkin', 'Cucumber', 'Capsicum', 'Green chilli', 'Garlic', 'Ginger']
export function CropIcon({ crop, size = 16, ...p }: { crop: string } & LucideProps) {
  const C = CROP_ICON[crop] ?? (VEG.includes(crop) ? (q: LucideProps) => <Carrot {...q} /> : CROP_ICON.Other)
  return <C size={size} className="i" {...p} />
}
