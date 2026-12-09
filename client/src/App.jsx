import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import AppShell from './components/AppShell'

const LoginPage = lazy(() => import('./pages/LoginPage'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const TrendsPage = lazy(() => import('./pages/TrendsPage'))
const PeakHoursPage = lazy(() => import('./pages/PeakHoursPage'))
const AlertsPage = lazy(() => import('./pages/AlertsPage'))
const ChallengesPage = lazy(() => import('./pages/ChallengesPage'))
const LeaderboardPage = lazy(() => import('./pages/LeaderboardPage'))
const ReadingsPage = lazy(() => import('./pages/ReadingsPage'))
const AdministrationPage = lazy(() => import('./pages/AdministrationPage'))

function RequireRole({ roles, children }) {
  const { user, isLoadingUser } = useAuth()
  if (isLoadingUser) return <div className="p-margin text-on-surface-variant">Loading...</div>
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />
  return children
}

export default function App() {
  return (
    <Suspense fallback={<div className="p-margin text-on-surface-variant">Loading...</div>}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequireRole><AppShell /></RequireRole>}>
          <Route index element={<DashboardPage />} />
          <Route path="trends" element={<TrendsPage />} />
          <Route path="peak-hours" element={<PeakHoursPage />} />
          <Route path="alerts" element={<AlertsPage />} />
          <Route path="challenges" element={<ChallengesPage />} />
          <Route path="leaderboard" element={<LeaderboardPage />} />
          <Route path="readings" element={<RequireRole roles={['warden']}><ReadingsPage /></RequireRole>} />
          <Route path="admin" element={<RequireRole roles={['admin']}><AdministrationPage /></RequireRole>} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
