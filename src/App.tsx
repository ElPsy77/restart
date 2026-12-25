import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth'
import Login from './screens/Login'
import Register from './screens/Register'
import Forgot from './screens/Forgot'
import Home from './screens/Home'
import Lesson from './screens/Lesson'
import Video from './screens/Video'
import Result from './screens/Result'
import Profile from './screens/Profile'
import Leaderboard from './screens/Leaderboard'
import Repeat from './screens/Repeat'
import News from './screens/News'
import Notifications from './screens/Notifications'
import Premium from './screens/Premium'
import TeacherTasks from './screens/TeacherTasks'
import Cards from './screens/Cards'
import { Legal } from './screens/Simple'
import { Logo } from './components/ui'
import { syncReminders } from './lib/push'

// админка и панель преподавателя грузятся отдельными файлами, только когда их открывают
const AdminApp = lazy(() => import('./admin/AdminApp'))
const TeacherApp = lazy(() => import('./teacher/TeacherApp'))

function Splash() {
  return (
    <div className="screen" style={{ justifyContent: 'center' }}>
      <Logo size={140} />
    </div>
  )
}

function Private({ children }: { children: ReactNode }) {
  const { session, profile, loading } = useAuth()
  if (loading) return <Splash />
  if (!session) return <Navigate to="/login" replace />
  if (!profile) return <Splash />
  return children
}

function Public({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth()
  const next = new URLSearchParams(useLocation().search).get('next')
  if (loading) return <Splash />
  // ?next=/admin — после входа вернуться туда
  if (session) return <Navigate to={next?.startsWith('/') && !next.startsWith('//') ? next : '/'} replace />
  return children
}

// Напоминания о стрике: после входа и после каждого урока (профиль обновился)
function ReminderSync() {
  const { profile } = useAuth()
  useEffect(() => {
    if (profile) syncReminders(profile)
  }, [profile])
  return null
}

function StudentApp() {
  return (
    <div className="app">
      <ReminderSync />
      <Routes>
        <Route path="/login" element={<Public><Login /></Public>} />
        <Route path="/register" element={<Public><Register /></Public>} />
        <Route path="/forgot" element={<Forgot />} />
        <Route path="/terms" element={<Legal kind="terms" />} />
        <Route path="/privacy" element={<Legal kind="privacy" />} />
        <Route path="/delete-account" element={<Legal kind="delete" />} />

        <Route path="/" element={<Private><Home /></Private>} />
        <Route path="/repeat" element={<Private><Repeat /></Private>} />
        <Route path="/news" element={<Private><News /></Private>} />
        <Route path="/leaderboard" element={<Private><Leaderboard /></Private>} />
        <Route path="/profile" element={<Private><Profile /></Private>} />
        <Route path="/notifications" element={<Private><Notifications /></Private>} />
        <Route path="/premium" element={<Private><Premium /></Private>} />
        <Route path="/lesson/:id" element={<Private><Lesson /></Private>} />
        <Route path="/weekly-test" element={<Private><Lesson mode="weekly" /></Private>} />
        <Route path="/tasks" element={<Private><TeacherTasks /></Private>} />
        <Route path="/assignment/:id" element={<Private><Lesson mode="assignment" /></Private>} />
        <Route path="/deck/:id" element={<Private><Cards /></Private>} />
        <Route path="/lesson/:id/video" element={<Private><Video /></Private>} />
        <Route path="/lesson/:id/result" element={<Private><Result /></Private>} />
        <Route path="/result" element={<Private><Result /></Private>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/admin/*" element={<Suspense fallback={<Splash />}><AdminApp /></Suspense>} />
          <Route path="/teacher/*" element={<Suspense fallback={<Splash />}><TeacherApp /></Suspense>} />
          <Route path="*" element={<StudentApp />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
