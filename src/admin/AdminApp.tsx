import './hq.css'
import { Route, Routes, Navigate } from 'react-router-dom'
import { Shell } from './ui'
import Overview from './pages/Overview'
import Trips from './pages/Trips'
import Matching from './pages/Matching'
import Alerts from './pages/Alerts'
import { Farmers, Drivers } from './pages/People'
import Analytics from './pages/Analytics'
import Payments from './pages/Payments'
import SaathiCalls from './pages/SaathiCalls'
import Pricing from './pages/Pricing'

export default function AdminApp() {
  return (
    <Shell>
      <Routes>
        <Route index element={<Overview />} />
        <Route path="trips" element={<Trips />} />
        <Route path="matching" element={<Matching />} />
        <Route path="alerts" element={<Alerts />} />
        <Route path="farmers" element={<Farmers />} />
        <Route path="drivers" element={<Drivers />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="payments" element={<Payments />} />
        <Route path="saathi" element={<SaathiCalls />} />
        <Route path="pricing" element={<Pricing />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </Shell>
  )
}
