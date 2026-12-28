// Предметы преподавателя: список и создание. Главы, уроки и задания — общие страницы с админкой (admin/pages/Content).
import { useCallback, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { deleteSubject, type AdminSubject } from '../admin/adminApi'
import { SubjectForm } from '../admin/content/forms'
import { CASCADE } from '../admin/content/labels'
import { useAsync, useLoad } from '../admin/utils'
import { Status } from './parts'
import { listSubjects, type Me } from './teacherApi'

// код предмета уникален и нужен только базе
const newSlug = () => `t-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

export function SubjectsPage({ me }: { me: Me }) {
  const { data: items, error, reload } = useLoad(useCallback(() => listSubjects(me), [me]))
  const [edit, setEdit] = useState<AdminSubject | null>(null)
  const act = useAsync()
  const navigate = useNavigate()

  return (
    <>
      <div className="adm-row">
        <h1 className="adm-title">Предметы</h1>
        <button
          className="adm-btn"
          onClick={() => setEdit({ slug: newSlug(), title: '', icon: 'book', sort: 100, teacher_id: me.id, published: false })}
        >
          + Новый предмет
        </button>
      </div>
      {me.admin && (
        <p className="adm-muted adm-lead">
          Здесь предметы преподавателей. Общие предметы (Математика и другие) — в <Link to="/admin/content">админке</Link>.
        </p>
      )}
      {(error || act.error) && <p className="adm-error">{error || act.error}</p>}
      {!items && !error && <p className="adm-muted">Загрузка…</p>}
      {items && items.length > 0 && (
        <table className="adm-table">
          <thead>
            <tr>
              <th>Предмет</th>
              <th>Глав</th>
              <th>Уроков</th>
              <th>Статус</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map(({ subject: s, chapters, lessons, author }) => (
              <tr key={s.id}>
                <td>
                  <Link to={`/teacher/subjects/s/${s.id}`}>{s.title}</Link>
                  {author && <div className="adm-muted">{author}</div>}
                </td>
                <td>{chapters}</td>
                <td>{lessons}</td>
                <td>
                  <Status published={s.published} />
                </td>
                <td className="adm-actions">
                  <button className="adm-link" onClick={() => setEdit(s)}>
                    Переименовать
                  </button>
                  <button
                    className="adm-link adm-link--danger"
                    onClick={() =>
                      window.confirm(`Удалить предмет «${s.title}»? ${CASCADE}`) && act.run(() => deleteSubject(s.id)).then(reload)
                    }
                  >
                    Удалить
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {items?.length === 0 && (
        <div className="adm-help">
          <h2>Как создать свой предмет</h2>
          <ol>
            <li>Нажмите «+ Новый предмет» и напишите название.</li>
            <li>Добавьте главу: выберите персонажа, цвет и слоган карточки.</li>
            <li>В главе создайте уроки. К уроку прикрепите видео: ссылку на YouTube или mp4-файл.</li>
            <li>Добавьте задания: вопрос с вариантами, соответствие, вопрос с ответом или «собери слово».</li>
            <li>Нажмите «Опубликовать». Предмет появится у учеников в списке предметов на главной.</li>
          </ol>
        </div>
      )}
      {edit && (
        <SubjectForm
          value={edit}
          onClose={() => setEdit(null)}
          onSaved={(id) => (edit.id ? (setEdit(null), reload()) : navigate(`/teacher/subjects/s/${id}`))}
        />
      )}
    </>
  )
}
