// Домашние задания преподавателя: список и страница задания (вопросы, публикация, кто сдал).
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Back, ItemRow, Status } from '../admin/kit'
import { Questions } from '../admin/Questions'
import { fmtDate, gradeText, plural, useAsync, useLoad, useOpenNew } from '../admin/utils'
import { MetaModal, PublishStep, type Meta } from './parts'
import {
  deleteAssignment,
  deleteQuestion,
  getAssignment,
  getAssignmentReport,
  getQuestions,
  listAssignments,
  saveAssignment,
  saveQuestion,
  type Assignment,
  type Me,
} from './teacherApi'

const BLANK: Meta = { title: '', description: '', subject_id: null, grade: null, due_on: null }
const EXAMPLE = 'Теңдеулер: үй жұмысы'
const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('ru-RU')
const isLate = (due: string | null, done: string) => !!due && new Date(done) > new Date(`${due}T23:59:59`)

export function AssignmentsPage({ me }: { me: Me }) {
  const { data: items, error } = useLoad(useCallback(() => listAssignments(me), [me]))
  const openNew = useOpenNew()
  const [creating, setCreating] = useState(openNew)
  const navigate = useNavigate()

  return (
    <>
      <div className="adm-row">
        <h1 className="adm-title">Домашние задания</h1>
        <button className="adm-btn" onClick={() => setCreating(true)}>
          + Новое задание
        </button>
      </div>
      <p className="adm-lead">
        {items?.length === 0
          ? 'Заданий пока нет. Создайте первое: ученики увидят его на главной, а вы — кто сдал.'
          : 'Откройте задание, чтобы изменить вопросы или посмотреть, кто сдал.'}
      </p>
      {error && <p className="adm-error">{error}</p>}
      {!items && !error && <p className="adm-muted">Загрузка…</p>}
      <ul className="adm-list">
        {items?.map((a) => (
          <ItemRow
            key={a.id}
            to={`/teacher/assignments/${a.id}`}
            title={a.title}
            note={[
              gradeText(a.grade),
              a.subject,
              plural(a.assignment_tasks[0]?.count ?? 0, 'вопрос', 'вопроса', 'вопросов'),
              a.due_on && `сдать до ${day(a.due_on)}`,
              a.author && `преподаватель ${a.author}`,
            ]
              .filter(Boolean)
              .join(', ')}
            side={
              <>
                {a.published && <span className="adm-facts">Сдали: {a.assignment_results[0]?.count ?? 0}</span>}
                <Status published={a.published} />
              </>
            }
          />
        ))}
      </ul>
      {creating && (
        <MetaModal
          title="Новое домашнее задание"
          value={BLANK}
          placeholder={EXAMPLE}
          action="Создать задание"
          onClose={() => setCreating(false)}
          onSave={async (meta) => navigate(`/teacher/assignments/${(await saveAssignment(meta)).id}`)}
        />
      )}
    </>
  )
}

export function AssignmentPage({ me }: { me: Me }) {
  const id = Number(useParams().id)
  const [item, setItem] = useState<Assignment | null>(null)
  const [settings, setSettings] = useState(false)
  const { data: questions, error, reload } = useLoad(useCallback(() => getQuestions(id), [id]))
  const { data: report, error: reportError } = useLoad(useCallback(() => getAssignmentReport(id), [id]))
  const act = useAsync()
  const { setError } = act
  const navigate = useNavigate()

  useEffect(() => {
    getAssignment(id)
      .then(setItem)
      .catch(() => setError('Задание не найдено'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  if (!item) return act.error ? <p className="adm-error">{act.error}</p> : <p className="adm-muted">Загрузка…</p>
  const who = item.grade ? `Ученики (${item.grade} класс)` : 'Ученики всех классов'

  return (
    <>
      <Back to="/teacher/assignments">Домашние задания</Back>
      <div className="adm-row">
        <h1 className="adm-title">
          {item.title} <Status published={item.published} />
        </h1>
        <button className="adm-btn adm-btn--ghost" onClick={() => setSettings(true)}>
          Название, класс, срок
        </button>
      </div>
      <p className="adm-lead">
        {gradeText(item.grade)}
        {item.due_on ? `, сдать до ${day(item.due_on)}` : ', без срока'}
      </p>
      {(act.error || error) && <p className="adm-error">{act.error || error}</p>}
      <PublishStep
        published={item.published}
        first="Вопросы"
        ready={!!questions?.length}
        busy={act.busy}
        todo="Добавьте вопросы: нажмите на нужный тип ниже."
        done={`Можно публиковать. ${who} увидят задание на главной.`}
        live={`${who} видят задание на главной. Кто сдал, показано внизу страницы.`}
        onChange={(published) => act.run(() => saveAssignment({ ...item, published })).then((res) => res && setItem(res))}
      />

      {questions && (
        <Questions
          title="Вопросы"
          noun="вопрос"
          items={questions}
          folder={`teachers/${me.id}`}
          onSave={(draft, answer) => saveQuestion(id, draft, answer)}
          onDelete={deleteQuestion}
          onChanged={reload}
        />
      )}
      {!!questions?.length && (
        <div className="adm-finish">
          <a className="adm-btn adm-btn--ghost" href={`/assignment/${id}`} target="_blank" rel="noopener">
            Посмотреть как ученик
          </a>
        </div>
      )}

      <h2 className="adm-subtitle adm-section">Кто сдал</h2>
      {reportError && <p className="adm-error">{reportError}</p>}
      {report?.length === 0 && <p className="adm-muted">{item.published ? 'Пока никто не сдал.' : 'Результаты появятся здесь после публикации.'}</p>}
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

      {settings && (
        <MetaModal
          title="Домашнее задание"
          value={{ title: item.title, description: item.description, subject_id: item.subject_id, grade: item.grade, due_on: item.due_on }}
          placeholder={EXAMPLE}
          action="Сохранить"
          onClose={() => setSettings(false)}
          onSave={async (meta) => {
            setItem(await saveAssignment({ ...item, ...meta }))
            setSettings(false)
          }}
          onDelete={async () => {
            if (!window.confirm(`Удалить задание «${item.title}»? Вместе с ним удалятся вопросы и результаты учеников.`)) return
            await deleteAssignment(id)
            navigate('/teacher/assignments')
          }}
        />
      )}
    </>
  )
}
