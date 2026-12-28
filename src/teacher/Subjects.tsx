// Предметы преподавателя: список и создание. Страницы предмета и урока — общие с админкой (admin/pages/Content).
import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { AdminSubject } from '../admin/adminApi'
import { SubjectForm } from '../admin/content/forms'
import { newSlug } from '../admin/content/labels'
import { SubjectList } from '../admin/pages/Content'
import { useLoad, useOpenNew } from '../admin/utils'
import { teacherSubjects, type Me } from './teacherApi'

export function SubjectsPage({ me }: { me: Me }) {
  const { data: items, error } = useLoad(useCallback(() => teacherSubjects(me), [me]))
  const empty = (): AdminSubject => ({ slug: newSlug(), title: '', icon: 'book', sort: 100, teacher_id: me.id, published: false })
  const openNew = useOpenNew()
  const [blank, setBlank] = useState<AdminSubject | null>(() => (openNew ? empty() : null))
  const navigate = useNavigate()

  return (
    <>
      <div className="adm-row">
        <h1 className="adm-title">Предметы</h1>
        <button className="adm-btn" onClick={() => setBlank(empty())}>
          + Новый предмет
        </button>
      </div>
      <p className="adm-lead">
        {items?.length === 0
          ? 'Предметов пока нет. Создайте первый: внутри будут главы, уроки с видео и заданиями.'
          : 'Откройте предмет: внутри его главы, уроки, видео и задания.'}
      </p>
      {error && <p className="adm-error">{error}</p>}
      {!items && !error && <p className="adm-muted">Загрузка…</p>}
      {items && <SubjectList items={items} />}
      {blank && <SubjectForm value={blank} onClose={() => setBlank(null)} onSaved={(id) => navigate(`/teacher/subjects/s/${id}`)} />}
    </>
  )
}
