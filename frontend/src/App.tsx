import { type ReactNode, useEffect, useState } from 'react'
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { Armchair, Compass, LogOut, Menu, ShieldCheck, Ticket, X } from 'lucide-react'
import { useAuth } from './context/AuthContext'
import { AuthPage } from './pages/AuthPage'
import { EventsPage } from './pages/EventsPage'
import { BookingsPage } from './pages/BookingsPage'
import { AdminPage } from './pages/AdminPage'

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const location = useLocation()
  return user ? <>{children}</> : <Navigate to="/login" state={{ from: location.pathname }} replace />
}

function AdminRoute({ children }: { children: ReactNode }) {
  const { user, isAdmin } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  return isAdmin ? <>{children}</> : <Navigate to="/" replace />
}

function AppLayout() {
  const { user, logout, isAdmin } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  useEffect(() => {
    document.title = 'Book My Seat'
  }, [])

  const navItems = [
    { to: '/', label: 'Discover', icon: Compass },
    { to: '/bookings', label: 'My bookings', icon: Ticket },
    ...(isAdmin ? [{ to: '/admin', label: 'Admin', icon: ShieldCheck }] : []),
  ]

  return (
    <div className="min-h-screen">
      <header className="glass sticky top-0 z-40 flex h-16 items-center justify-between px-5 md:hidden">
        <Link to="/" className="flex items-center gap-2 text-lg font-bold text-cream-200">
          <Armchair size={20} />
          <span>Book My Seat</span>
        </Link>
        <button aria-label="Open navigation" onClick={() => setMenuOpen(true)} className="grid size-10 place-items-center rounded-xl border border-white/10"><Menu size={20} /></button>
      </header>
      {menuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button aria-label="Close navigation" className="absolute inset-0 bg-black/60" onClick={() => setMenuOpen(false)} />
          <aside className="glass absolute right-0 top-0 h-full w-[min(82vw,320px)] p-5">
            <button aria-label="Close" onClick={() => setMenuOpen(false)} className="ml-auto grid size-10 place-items-center rounded-xl border border-white/10"><X size={18} /></button>
            <nav className="mt-8 space-y-2">
              {navItems.map(({ to, label, icon: Icon }) => <Link key={to} to={to} onClick={() => setMenuOpen(false)} className="flex items-center gap-3 rounded-xl px-4 py-3 text-white/75 hover:bg-white/8"><Icon size={19} /> {label}</Link>)}
            </nav>
          </aside>
        </div>
      )}
      <aside className="glass fixed bottom-0 left-0 top-0 z-30 hidden w-64 flex-col p-5 md:flex">
        <Link to="/" className="flex items-center gap-3 px-2">
          <span className="grid size-10 place-items-center rounded-xl bg-cream-200 text-maroon-950"><Armchair size={20} /></span>
          <span className="text-lg font-bold">Book My Seat</span>
        </Link>
        <nav className="mt-10 space-y-2">
          {navItems.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-white/65 transition hover:bg-white/8 hover:text-white"><Icon size={19} /> {label}</Link>
          ))}
        </nav>
        <div className="mt-auto border-t border-white/10 pt-5">
          <div className="flex items-center gap-3 px-2">
            <span className="grid size-10 place-items-center rounded-full bg-cream-200 text-sm font-bold text-maroon-950">{user?.name.charAt(0).toUpperCase()}</span>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{user?.name}</p><p className="truncate text-xs text-white/40">{user?.email}</p></div>
            <button aria-label="Log out" onClick={logout} className="grid size-9 place-items-center rounded-lg text-white/45 hover:bg-white/8 hover:text-white"><LogOut size={17} /></button>
          </div>
        </div>
      </aside>
      <main className="px-5 py-8 md:ml-64 md:px-8 lg:px-10">
        <div className="mx-auto max-w-6xl"><Outlet /></div>
      </main>
    </div>
  )
}

function NotFoundPage() {
  return (
    <main className="grid min-h-screen place-items-center px-5 text-center">
      <div><p className="text-6xl font-bold text-cream-400">404</p><h1 className="mt-4 text-2xl font-bold">Page not found</h1><Link className="mt-6 inline-flex rounded-xl bg-cream-200 px-5 py-3 font-semibold text-maroon-950" to="/">Return home</Link></div>
    </main>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route index element={<EventsPage />} />
        <Route path="bookings" element={<BookingsPage />} />
        <Route path="admin" element={<AdminRoute><AdminPage /></AdminRoute>} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
