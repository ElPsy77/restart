// Админка: /admin. Открывается только администраторам (таблица admins в базе).
import { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { Logo } from '../components/ui'
import { useAuth } from '../lib/auth'
import { isAdmin } from './adminApi'
import Overview from './pages/Overview'
import Analytics from './pages/Analytics'
import Content from './pages/Content'
import NewsAdmin from './pages/NewsAdmin'
import NotificationsAdmin from './pages/NotificationsAdmin'
import Reports from './pages/Reports'
import Withdrawals from './pages/Withdrawals'
import Students from './pages/Students'
import Teachers from './pages/Teachers'
import './admin.css'

const SECTIONS = [
  { to: '/admin', label: 'Обзор', end: true },
  { to: '/admin/analytics', label: 'Аналитика' },
  { to: '/admin/content', label: 'Уроки и задания' },
  { to: '/admin/news', label: 'Новости' },
  { to: '/admin/notifications', label: 'Уведомления' },
  { to: '/admin/reports', label: 'Ошибки в заданиях' },
  { to: '/admin/withdrawals', label: 'Заявки на вывод' },
  { to: '/admin/students', label: 'Ученики' },
  { to: '/admin/teachers', label: 'Преподаватели' },
]

export default function AdminApp() {
  const { session, loading } = useAuth()
  const [allowed, setAllowed] = useState<boolean | null>(null)

  useEffect(() => {
    if (session) isAdmin().then(setAllowed)
  }, [session])

  if (loading || (session && allowed === null)) return <div className="adm-center">Загрузка…</div>
  if (!session) return <Navigate to="/login?next=/admin" replace />
  if (!allowed) {
    return (
      <div className="adm-center">
        <h1>Нет доступа</h1>
        <p>Эта страница только для администраторов Restart.</p>
        <Link to="/" className="adm-btn">
          В приложение
        </Link>
      </div>
    )
  }

  return (
    <div className="adm">
      <aside className="adm-side">
        <div className="adm-brand">
          <Logo size={36} />
          <span>
            Restart
            <small>админка</small>
          </span>
        </div>
        <nav className="adm-nav">
          {SECTIONS.map((s) => (
            <NavLink key={s.to} to={s.to} end={s.end} className={({ isActive }) => (isActive ? 'on' : '')}>
              {s.label}
            </NavLink>
          ))}
        </nav>
        <Link to="/" className="adm-side__back">
          ← В приложение
        </Link>
      </aside>
      <main className="adm-main">
        <Routes>
          <Route index element={<Overview />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="content/*" element={<Content />} />
          <Route path="news" element={<NewsAdmin />} />
          <Route path="notifications" element={<NotificationsAdmin />} />
          <Route path="reports" element={<Reports />} />
          <Route path="withdrawals" element={<Withdrawals />} />
          <Route path="students" element={<Students />} />
          <Route path="teachers" element={<Teachers />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>
  )
}
