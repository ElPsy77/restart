// Панель преподавателя: /teacher. Свои предметы с уроками, домашние задания и карточки для учеников.
// Открывается преподавателям (таблица teachers, назначает администратор в /admin/teachers) и администраторам.
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, Route, Routes } from 'react-router-dom'
import { isAdmin } from '../admin/adminApi'
import { ICON } from '../admin/icons'
import { PanelLayout, PanelMessage } from '../admin/Layout'
import Content from '../admin/pages/Content'
import { useAuth } from '../lib/auth'
import { isTeacher } from '../lib/teacherTasks'
import { AssignmentPage, AssignmentsPage } from './Assignments'
import { DeckPage, DecksPage } from './Decks'
import { TeacherHome } from './Home'
import { SubjectsPage } from './Subjects'
import type { Me } from './teacherApi'
import '../admin/admin.css'
import './teacher.css'

const GROUPS = [
  {
    items: [
      { to: '/teacher', label: 'Главная', icon: ICON.home, end: true },
      { to: '/teacher/subjects', label: 'Предметы', icon: ICON.lessons },
      { to: '/teacher/assignments', label: 'Домашние задания', icon: ICON.homework },
      { to: '/teacher/cards', label: 'Карточки', icon: ICON.cards },
    ],
  },
]

export default function TeacherApp() {
  const { session, loading } = useAuth()
  const [access, setAccess] = useState<{ me: Me | null } | null>(null)
  const uid = session?.user.id
  const scope = useMemo(() => ({ base: '/teacher/subjects', teacherId: uid }), [uid])

  useEffect(() => {
    if (!uid) return
    Promise.all([isTeacher(), isAdmin()]).then(([teacher, admin]) => setAccess({ me: teacher ? { id: uid, admin } : null }))
  }, [uid])

  if (loading || (session && !access)) return <PanelMessage>Загрузка…</PanelMessage>
  if (!session) return <Navigate to="/login?next=/teacher" replace />
  const me = access?.me
  if (!me) {
    return (
      <PanelMessage title="Нет доступа">
        <p>Эта страница для преподавателей. Доступ открывает администратор Restart по номеру телефона.</p>
        <Link to="/" className="adm-btn">
          В приложение
        </Link>
      </PanelMessage>
    )
  }

  return (
    <PanelLayout
      name="для преподавателя"
      groups={GROUPS}
      links={[...(me.admin ? [{ to: '/admin', label: 'Перейти в админку' }] : []), { to: '/', label: 'Открыть приложение' }]}
    >
      <Routes>
        <Route index element={<TeacherHome me={me} />} />
        <Route path="subjects/*" element={<Content scope={scope} index={<SubjectsPage me={me} />} />} />
        <Route path="assignments" element={<AssignmentsPage me={me} />} />
        <Route path="assignments/:id" element={<AssignmentPage me={me} />} />
        <Route path="cards" element={<DecksPage me={me} />} />
        <Route path="cards/:id" element={<DeckPage />} />
        <Route path="*" element={<Navigate to="/teacher" replace />} />
      </Routes>
    </PanelLayout>
  )
}
