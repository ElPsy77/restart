// Панель преподавателя: /teacher. Задания с вопросами и карточки для учеников.
// Открывается преподавателям (таблица teachers, назначает администратор в /admin/teachers) и администраторам.
import { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { isAdmin } from '../admin/adminApi'
import { Logo } from '../components/ui'
import { useAuth } from '../lib/auth'
import { isTeacher } from '../lib/teacherTasks'
import { AssignmentPage, AssignmentsPage } from './Assignments'
import { DeckPage, DecksPage } from './Decks'
import type { Me } from './teacherApi'
import '../admin/admin.css'
import './teacher.css'

const SECTIONS = [
  { to: '/teacher/assignments', label: 'Задания' },
  { to: '/teacher/cards', label: 'Карточки' },
]

export default function TeacherApp() {
  const { session, loading } = useAuth()
  const [access, setAccess] = useState<{ me: Me | null } | null>(null)
  const uid = session?.user.id

  useEffect(() => {
    if (!uid) return
    Promise.all([isTeacher(), isAdmin()]).then(([teacher, admin]) => setAccess({ me: teacher ? { id: uid, admin } : null }))
  }, [uid])

  if (loading || (session && !access)) return <div className="adm-center">Загрузка…</div>
  if (!session) return <Navigate to="/login?next=/teacher" replace />
  const me = access?.me
  if (!me) {
    return (
      <div className="adm-center">
        <h1>Нет доступа</h1>
        <p>Эта страница для преподавателей. Доступ открывает администратор Restart по номеру телефона.</p>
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
            <small>преподаватель</small>
          </span>
        </div>
        <nav className="adm-nav">
          {SECTIONS.map((s) => (
            <NavLink key={s.to} to={s.to} className={({ isActive }) => (isActive ? 'on' : '')}>
              {s.label}
            </NavLink>
          ))}
        </nav>
        <div className="adm-side__back tch-links">
          {me.admin && <Link to="/admin">Админка</Link>}
          <Link to="/">← В приложение</Link>
        </div>
      </aside>
      <main className="adm-main">
        <Routes>
          <Route index element={<Navigate to="/teacher/assignments" replace />} />
          <Route path="assignments" element={<AssignmentsPage me={me} />} />
          <Route path="assignments/:id" element={<AssignmentPage me={me} />} />
          <Route path="cards" element={<DecksPage me={me} />} />
          <Route path="cards/:id" element={<DeckPage />} />
          <Route path="*" element={<Navigate to="/teacher" replace />} />
        </Routes>
      </main>
    </div>
  )
}
