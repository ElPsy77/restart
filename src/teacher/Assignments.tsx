// Задания преподавателя: список и страница задания (описание, вопросы, кто сдал).
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Crumbs, Modal } from '../admin/kit'
import { TaskEditor, type TaskRow } from '../admin/TaskEditor'
import { answerText, fmtDate, TYPE_LABEL, useAsync, useLoad } from '../admin/utils'
import { MetaFields, Status, type Meta } from './parts'
import {
  deleteAssignment,
  deleteQuestion,
  getAssignment,
  getAssignmentReport,
  getQuestions,
  gradeText,
  listAssignments,
  saveAssignment,
  saveQuestion,
  type Assignment,
  type Me,
} from './teacherApi'

const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('ru-RU')
const isLate = (due: string | null, done: string) => !!due && new Date(done) > new Date(`${due}T23:59:59`)

export function AssignmentsPage({ me }: { me: Me }) {
  const { data: items, error, reload } = useLoad(useCallback(() => listAssignments(me), [me]))
  const [draft, setDraft] = useState<Meta | null>(null)
  const act = useAsync()
  const navigate = useNavigate()

  return (
    <>
      <div className="adm-row">
        <h1 className="adm-title">Задания</h1>
        <button className="adm-btn" onClick={() => setDraft({ title: '', description: '', subject_id: null, grade: null, due_on: null })}>
          + Новое задание
        </button>
      </div>
      {(error || act.error) && <p className="adm-error">{error || act.error}</p>}
      {!items && !error && <p className="adm-muted">Загрузка…</p>}
      {items && items.length > 0 && (
        <table className="adm-table">
          <thead>
            <tr>
              <th>Задание</th>
              <th>Для кого</th>
              <th>Сдать до</th>
              <th>Вопросов</th>
              <th>Сдали</th>
              <th>Статус</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map((a) => (
              <tr key={a.id}>
                <td>
                  <Link to={`/teacher/assignments/${a.id}`}>{a.title}</Link>
                  <div className="adm-muted">{[a.subject, a.author].filter(Boolean).join(' · ')}</div>
                </td>
                <td>{gradeText(a.grade)}</td>
                <td>{a.due_on ? day(a.due_on) : '—'}</td>
                <td>{a.assignment_tasks[0]?.count ?? 0}</td>
                <td>{a.assignment_results[0]?.count ?? 0}</td>
                <td>
                  <Status published={a.published} />
                </td>
                <td className="adm-actions">
                  <button
                    className="adm-link adm-link--danger"
                    onClick={() =>
                      window.confirm(`Удалить задание «${a.title}»? Вместе с ним удалятся вопросы и результаты учеников.`) &&
                      act.run(() => deleteAssignment(a.id)).then(reload)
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
          <h2>Как дать задание</h2>
          <ol>
            <li>Нажмите «+ Новое задание», выберите предмет и класс.</li>
            <li>Добавьте вопросы: выбор ответа, ввод, сопоставление или «собери слово».</li>
            <li>Нажмите «Опубликовать». Ученики класса увидят задание на главной, а вы увидите, кто его сдал.</li>
          </ol>
        </div>
      )}
      {draft && (
        <Modal
          title="Новое задание"
          onClose={() => setDraft(null)}
          footer={
            <>
              {act.error && <span className="adm-error">{act.error}</span>}
              <button
                className="adm-btn"
                disabled={!draft.title.trim() || act.busy}
                onClick={() =>
                  act.run(() => saveAssignment({ ...draft, title: draft.title.trim() })).then((a) => a && navigate(`/teacher/assignments/${a.id}`))
                }
              >
                Создать и добавить вопросы
              </button>
            </>
          }
        >
          <MetaFields value={draft} onChange={(p) => setDraft({ ...draft, ...p })} placeholder="Теңдеулер: үй жұмысы" />
        </Modal>
      )}
    </>
  )
}

export function AssignmentPage({ me }: { me: Me }) {
  const id = Number(useParams().id)
  const [item, setItem] = useState<Assignment | null>(null)
  const [saved, setSaved] = useState(false)
  const [edit, setEdit] = useState<TaskRow | 'new' | null>(null)
  const { data: questions, error, reload } = useLoad(useCallback(() => getQuestions(id), [id]))
  const { data: report, error: reportError } = useLoad(useCallback(() => getAssignmentReport(id), [id]))
  const act = useAsync()
  const { setError } = act

  useEffect(() => {
    getAssignment(id)
      .then(setItem)
      .catch(() => setError('Задание не найдено'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  if (!item) return act.error ? <p className="adm-error">{act.error}</p> : <p className="adm-muted">Загрузка…</p>

  async function store(patch: Partial<Assignment> = {}) {
    const res = await act.run(() => saveAssignment({ ...item, ...patch, title: item!.title.trim() }))
    if (!res) return
    setItem(res)
    setSaved(true)
  }

  return (
    <>
      <Crumbs items={[{ label: 'Задания', to: '/teacher/assignments' }, { label: item.title || '…' }]} />
      <div className="adm-row tch-head">
        <h1 className="adm-title">
          {item.title || 'Без названия'} <Status published={item.published} />
        </h1>
        <div className="tch-buttons">
          {!!questions?.length && (
            <a className="adm-btn adm-btn--ghost" href={`/assignment/${id}`} target="_blank" rel="noopener">
              Посмотреть как ученик
            </a>
          )}
          <button className="adm-btn" disabled={act.busy || !item.title.trim() || (!item.published && !questions?.length)} onClick={() => store({ published: !item.published })}>
            {item.published ? 'Снять с публикации' : 'Опубликовать'}
          </button>
        </div>
      </div>
      {(act.error || error) && <p className="adm-error">{act.error || error}</p>}
      {!item.published && (
        <p className="adm-muted adm-lead">
          {questions?.length === 0 ? 'Добавьте хотя бы один вопрос, и задание можно будет опубликовать.' : 'Ученики увидят задание после публикации.'}
        </p>
      )}

      <section className="adm-panel">
        <MetaFields
          value={item}
          onChange={(p) => {
            setItem({ ...item, ...p } as Assignment)
            setSaved(false)
          }}
          placeholder="Теңдеулер: үй жұмысы"
        />
        <div className="adm-row adm-row--end">
          {saved && <span className="adm-ok">Сохранено</span>}
          <button className="adm-btn" disabled={!item.title.trim() || act.busy} onClick={() => store()}>
            Сохранить
          </button>
        </div>
      </section>

      <div className="adm-row">
        <h2 className="adm-subtitle">Вопросы</h2>
        <button className="adm-btn" onClick={() => setEdit('new')}>
          + Добавить вопрос
        </button>
      </div>
      {questions?.length === 0 && <p className="adm-muted">Вопросов пока нет.</p>}
      {!!questions?.length && (
        <table className="adm-table">
          <thead>
            <tr>
              <th>№</th>
              <th>Тип</th>
              <th>Вопрос</th>
              <th>Ответ</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {questions.map((t, i) => (
              <tr key={t.id}>
                <td>{i + 1}</td>
                <td>
                  {TYPE_LABEL[t.type]}
                  {t.payload.image && <span className="adm-chip">картинка</span>}
                  {t.payload.audio && <span className="adm-chip">аудио</span>}
                </td>
                <td>
                  {t.prompt}
                  {t.question && <div className="adm-muted">{t.question}</div>}
                </td>
                <td className="adm-muted">{answerText(t.answer)}</td>
                <td className="adm-actions">
                  <button className="adm-link" onClick={() => setEdit(t)}>
                    Изменить
                  </button>
                  <button
                    className="adm-link adm-link--danger"
                    onClick={() => window.confirm(`Удалить вопрос «${t.prompt}»?`) && act.run(() => deleteQuestion(t.id)).then(reload)}
                  >
                    Удалить
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2 className="adm-subtitle tch-section">Кто сдал</h2>
      {reportError && <p className="adm-error">{reportError}</p>}
      {report?.length === 0 && <p className="adm-muted">Пока никто не сдал.</p>}
      {!!report?.length && (
        <table className="adm-table">
          <thead>
            <tr>
              <th>Ученик</th>
              <th>Класс</th>
              <th>Верно</th>
              <th>Когда</th>
            </tr>
          </thead>
          <tbody>
            {report.map((r, i) => (
              <tr key={i}>
                <td>
                  {r.name} {r.surname}
                </td>
                <td>{r.grade}</td>
                <td>
                  <b>
                    {r.correct} из {r.total}
                  </b>{' '}
                  <span className="adm-muted">{Math.round((r.correct / r.total) * 100)}%</span>
                </td>
                <td className="adm-muted">
                  {fmtDate(r.completed_at)}
                  {isLate(item.due_on, r.completed_at) && <span className="adm-chip adm-chip--yellow adm-chip--inline">после срока</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {edit && (
        <TaskEditor
          noun="вопрос"
          folder={`teachers/${me.id}`}
          task={edit === 'new' ? null : edit}
          nextSort={(questions?.reduce((m, t) => Math.max(m, t.sort), 0) ?? 0) + 1}
          onSave={(draft, answer) => saveQuestion(id, draft, answer)}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null)
            reload()
          }}
        />
      )}
    </>
  )
}
