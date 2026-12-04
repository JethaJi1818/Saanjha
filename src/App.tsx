import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { me, tick, useStore } from './data/store'
import { Saathi } from './components/Saathi'
import { CallBar } from './components/CallBar'
import { CallScreen, Toast } from './components/Overlays'
import Login from './pages/Login'
import CallDemo from './pages/CallDemo'
import FarmerHome from './pages/farmer/Home'
import PostLoad from './pages/farmer/PostLoad'
import Quote from './pages/farmer/Quote'
import MyLoads from './pages/farmer/MyLoads'
import LoadDetail from './pages/farmer/LoadDetail'
import Offers from './pages/driver/Offers'
import TripDetail, { ActiveTrip } from './pages/driver/TripDetail'
import Earnings from './pages/driver/Earnings'
import Wallet from './pages/shared/Wallet'
import Notices from './pages/shared/Notices'
import Profile from './pages/shared/Profile'
import Help from './pages/shared/Help'
import Chat from './pages/shared/Chat'

const AdminApp = lazy(() => import('./admin/AdminApp'))

function Guard({ role, children }: { role?: 'farmer' | 'driver'; children: JSX.Element }) {
  useStore()
  const u = me()
  if (!u) return <Navigate to="/login" replace />
  if (role && u.role !== role) return <Navigate to={u.role === 'farmer' ? '/farmer' : '/driver'} replace />
  return children
}

export default function App() {
  const s = useStore()
  const loc = useLocation()
  useEffect(() => { tick(); const t = setInterval(tick, 2000); return () => clearInterval(t) }, [])
  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])
  const u = me()
  return (
    <>
      <Routes>
        <Route path="/" element={<Navigate to={u ? (u.role === 'farmer' ? '/farmer' : '/driver') : '/login'} replace />} />
        <Route path="/login" element={u ? <Navigate to="/" replace /> : <Login />} />
        <Route path="/call-demo" element={<CallDemo />} />
        <Route path="/farmer" element={<Guard role="farmer"><FarmerHome /></Guard>} />
        <Route path="/farmer/post" element={<Guard role="farmer"><PostLoad /></Guard>} />
        <Route path="/farmer/quote" element={<Guard role="farmer"><Quote /></Guard>} />
        <Route path="/farmer/loads" element={<Guard role="farmer"><MyLoads /></Guard>} />
        <Route path="/farmer/load/:id" element={<Guard role="farmer"><LoadDetail /></Guard>} />
        <Route path="/driver" element={<Guard role="driver"><Offers /></Guard>} />
        <Route path="/driver/active" element={<Guard role="driver"><ActiveTrip /></Guard>} />
        <Route path="/driver/trip/:id" element={<Guard role="driver"><TripDetail /></Guard>} />
        <Route path="/driver/earnings" element={<Guard role="driver"><Earnings /></Guard>} />
        <Route path="/wallet" element={<Guard><Wallet /></Guard>} />
        <Route path="/notices" element={<Guard><Notices /></Guard>} />
        <Route path="/profile" element={<Guard><Profile /></Guard>} />
        <Route path="/help" element={<Guard><Help /></Guard>} />
        <Route path="/chat/:tripId" element={<Guard><Chat /></Guard>} />
        <Route path="/admin/*" element={<Suspense fallback={<div style={{ position: 'fixed', inset: 0, background: '#f1f3f8' }} />}><AdminApp /></Suspense>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Saathi />
      <CallBar />
      <CallScreen />
      <Toast />
    </>
  )
}
