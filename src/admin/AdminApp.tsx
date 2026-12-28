// Админка: /admin. Открывается только администраторам (таблица admins в базе).
import { useEffect, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { getPending, isAdmin } from './adminApi'
import { ICON } from './icons'
import { PanelLayout, PanelMessage } from './Layout'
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

export default function AdminApp() {
  const { session, loading } = useAuth()
  const [allowed, setAllowed] = useState<boolean | null>(null)
  const [pending, setPending] = useState<{ reports: number; withdrawals: number } | null>(null)
  const { pathname } = useLocation()

  useEffect(() => {
    if (session) isAdmin().then(setAllowed)
  }, [session])

  // числа в меню обновляются при переходах: разобрали заявки — число пропало
  useEffect(() => {
    if (allowed) getPending().then(setPending, () => {})
  }, [allowed, pathname])

  if (loading || (session && allowed === null)) return <PanelMessage>Загрузка…</PanelMessage>
  if (!session) return <Navigate to="/login?next=/admin" replace />
  if (!allowed) {
    return (
      <PanelMessage title="Нет доступа">
        <p>Эта страница только для администраторов Restart.</p>
        <Link to="/" className="adm-btn">
          В приложение
        </Link>
      </PanelMessage>
    )
  }

  const groups = [
    { items: [{ to: '/admin', label: 'Главная', icon: ICON.home, end: true }] },
    {
      title: 'Обучение',
      items: [
        { to: '/admin/content', label: 'Уроки', icon: ICON.lessons },
        { to: '/admin/teachers', label: 'Преподаватели', icon: ICON.teachers },
        { to: '/admin/reports', label: 'Жалобы на задания', icon: ICON.reports, badge: pending?.reports },
      ],
    },
    {
      title: 'Ученики',
      items: [
        { to: '/admin/students', label: 'Все ученики', icon: ICON.students },
        { to: '/admin/withdrawals', label: 'Вывод денег', icon: ICON.withdrawals, badge: pending?.withdrawals },
        { to: '/admin/analytics', label: 'Статистика', icon: ICON.analytics },
      ],
    },
    {
      title: 'Написать ученикам',
      items: [
        { to: '/admin/news', label: 'Новости', icon: ICON.news },
        { to: '/admin/notifications', label: 'Уведомления', icon: ICON.notifications },
      ],
    },
  ]

  return (
    <PanelLayout
      name="админка"
      groups={groups}
      links={[
        { to: '/teacher', label: 'Панель преподавателя' },
        { to: '/', label: 'Открыть приложение' },
      ]}
    >
      <Routes>
        <Route index element={<Overview pending={pending} />} />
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
    </PanelLayout>
  )
}
