// Предметы, главы и уроки. Предмет — одна страница со всеми главами и уроками, урок — вторая (../content/LessonPage).
// Те же страницы открывает панель преподавателя (/teacher/subjects) для своих предметов, см. ../content/scope.ts
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  getChapter,
  getChapterTree,
  getSubject,
  listSubjects,
  saveLesson,
  saveSubject,
  type AdminChapter,
  type AdminLesson,
  type AdminSubject,
  type ChapterRow,
  type SubjectRow,
} from '../adminApi'
import { ChapterForm, SubjectForm } from '../content/forms'
import { CHARACTERS, newSlug } from '../content/labels'
import LessonPage from '../content/LessonPage'
import { ADMIN_SCOPE, ScopeContext, useScope, type ContentScope } from '../content/scope'
import { Back, Field, ItemRow, Modal, More, NextStep, Status } from '../kit'
import { gradeText, lessonsText, plural, tasksText, useAsync, useLoad } from '../utils'
import { CHARACTERS as CHARACTER_IMG } from '../../lib/characters'

// index — свой список предметов вместо админского
export default function Content({ scope = ADMIN_SCOPE, index }: { scope?: ContentScope; index?: ReactNode }) {
  return (
    <ScopeContext.Provider value={scope}>
      <Routes>
        <Route index element={index ?? <SubjectsView />} />
        <Route path="s/:id" element={<SubjectView />} />
        <Route path="c/:id" element={<ChapterRedirect />} />
        <Route path="l/:id" element={<LessonPage />} />
      </Routes>
    </ScopeContext.Provider>
  )
}

/* ---------- Список предметов ---------- */

export function SubjectList({ items }: { items: SubjectRow[] }) {
  const { base, teacherId } = useScope()
  return (
    <ul className="adm-list">
      {items.map(({ subject: s, chapters, lessons, author }) => (
        <ItemRow
          key={s.id}
          to={`${base}/s/${s.id}`}
          title={s.title}
          note={`${plural(chapters, 'глава', 'главы', 'глав')}, ${lessonsText(lessons)}${author ? `. Преподаватель: ${author}` : ''}`}
          side={
            <>
              {s.premium && <span className="adm-chip adm-chip--yellow">Premium</span>}
              {(teacherId || !s.published) && <Status published={s.published} />}
            </>
          }
        />
      ))}
    </ul>
  )
}

function SubjectsView() {
  const { data: items, error } = useLoad(useCallback(() => listSubjects(), []))
  const [blank, setBlank] = useState<AdminSubject | null>(null)
  const navigate = useNavigate()
  const common = items?.filter((i) => !i.subject.teacher_id) ?? []
  const own = items?.filter((i) => i.subject.teacher_id) ?? []

  return (
    <>
      <div className="adm-row">
        <h1 className="adm-title">Уроки</h1>
        <button className="adm-btn" disabled={!items} onClick={() => setBlank({ slug: newSlug(), title: '', icon: 'book', sort: common.length + 1 })}>
          + Новый предмет
        </button>
      </div>
      <p className="adm-lead">Откройте предмет: внутри его главы, уроки, видео и задания.</p>
      {error && <p className="adm-error">{error}</p>}
      {!items && !error && <p className="adm-muted">Загрузка…</p>}
      <SubjectList items={common} />
      {own.length > 0 && (
        <>
          <h2 className="adm-subtitle adm-section">Предметы преподавателей</h2>
          <SubjectList items={own} />
        </>
      )}
      {blank && <SubjectForm value={blank} onClose={() => setBlank(null)} onSaved={(id) => navigate(`/admin/content/s/${id}`)} />}
    </>
  )
}

/* ---------- Предмет: главы и уроки ---------- */

// отдельной страницы у главы больше нет: старые ссылки ведут к ней на странице предмета
function ChapterRedirect() {
  const id = Number(useParams().id)
  const { base } = useScope()
  const { data, error } = useLoad(useCallback(() => getChapter(id), [id]))
  if (error) return <p className="adm-error">{error}</p>
  return data ? <Navigate to={`${base}/s/${data.subject_id}#c${id}`} replace /> : <p className="adm-muted">Загрузка…</p>
}

const STEPS = ['Глава', 'Урок', 'Задания', 'Публикация']

function SubjectView() {
  const id = Number(useParams().id)
  const { data: subject, error: subjectError, reload: reloadSubject } = useLoad(useCallback(() => getSubject(id), [id]))
  const { data: chapters, error, reload } = useLoad(useCallback(() => getChapterTree(id), [id]))
  const [rename, setRename] = useState(false)
  const [editChapter, setEditChapter] = useState<AdminChapter | null>(null)
  const [newLesson, setNewLesson] = useState<AdminLesson | null>(null)
  const act = useAsync()
  const navigate = useNavigate()
  const { hash } = useLocation()
  const { base, teacherId } = useScope()

  // пришли по ссылке на главу
  const loaded = !!chapters
  useEffect(() => {
    if (loaded && hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [loaded, hash])

  if (!subject || !chapters) {
    const failed = subjectError || error
    return failed ? <p className="adm-error">{failed}</p> : <p className="adm-muted">Загрузка…</p>
  }

  const addChapter = () =>
    setEditChapter({
      subject_id: id,
      grade: null,
      number: (chapters.at(-1)?.number ?? 0) + 1,
      topic_number: 1,
      title: '',
      slogan: 'Білім таппай мақтанба!',
      character: 'abai',
      color: 'blue',
      sort: (chapters.at(-1)?.sort ?? 0) + 1,
    })
  const addLesson = (c: ChapterRow) =>
    setNewLesson({ chapter_id: c.id, number: (c.lessons.at(-1)?.number ?? 0) + 1, title: '', video_url: null, reward: 10, materials: [] })

  const lessons = chapters.flatMap((c) => c.lessons)
  const empty = lessons.filter((l) => l.tasks === 0)
  const step = chapters.length === 0 ? 0 : lessons.length === 0 ? 1 : empty.length === lessons.length ? 2 : 3
  const own = !!subject.teacher_id // общий предмет публиковать не нужно: его видно, как только появится урок
  const publish = (published: boolean) => act.run(() => saveSubject({ ...subject, published })).then(reloadSubject)
  const gaps = step === 3 && empty.length > 0 && (
    <p className="adm-warn">Нет заданий: {empty.map((l) => `«${l.title}»`).join(', ')}. Ученик не сможет пройти дальше такого урока.</p>
  )

  return (
    <>
      <Back to={base}>{teacherId ? 'Предметы' : 'Все предметы'}</Back>
      <div className="adm-row">
        <h1 className="adm-title">
          {subject.title} {own && <Status published={subject.published} />}
        </h1>
        <button className="adm-btn adm-btn--ghost" onClick={() => setRename(true)}>
          {teacherId ? 'Переименовать' : 'Настроить предмет'}
        </button>
      </div>
      {(subjectError || error || act.error) && <p className="adm-error">{subjectError || error || act.error}</p>}

      {own && subject.published ? (
        <NextStep
          action={
            <button className="adm-btn adm-btn--ghost" disabled={act.busy} onClick={() => publish(false)}>
              Скрыть от учеников
            </button>
          }
        >
          <p>Ученики видят предмет в списке на главной. Новые главы и уроки появляются у них сразу.</p>
          {gaps}
        </NextStep>
      ) : step < 3 || own ? (
        <NextStep
          steps={own ? STEPS : STEPS.slice(0, 3)}
          current={step}
          action={
            step === 0 ? (
              <button className="adm-btn" onClick={addChapter}>
                Создать главу
              </button>
            ) : step === 1 ? (
              <button className="adm-btn" onClick={() => addLesson(chapters[0])}>
                Создать урок
              </button>
            ) : step === 2 ? (
              <Link className="adm-btn" to={`${base}/l/${lessons[0].id}`}>
                Добавить задания
              </Link>
            ) : (
              <button className="adm-btn" disabled={act.busy} onClick={() => publish(true)}>
                Опубликовать
              </button>
            )
          }
        >
          {step === 0 && <p>Начните с главы. Это карточка с персонажем, которую ученик видит на главной.</p>}
          {step === 1 && <p>Теперь создайте в главе первый урок.</p>}
          {step === 2 && <p>Урок есть. Добавьте в него видео и задания.</p>}
          {step === 3 && <p>Предмет готов. После публикации он появится у учеников в списке предметов.</p>}
          {gaps}
        </NextStep>
      ) : (
        gaps
      )}

      {chapters.map((c) => (
        <section key={c.id} id={`c${c.id}`} className="adm-chapter">
          <header className="adm-chapter__head">
            <span className={`adm-thumb banner--${c.color}`}>
              <img src={CHARACTER_IMG[c.character]} alt={CHARACTERS[c.character]} />
            </span>
            <div className="adm-chapter__title">
              <h2>{c.title}</h2>
              <small>
                Глава {c.number}, тема {c.topic_number}. {gradeText(c.grade)}
              </small>
            </div>
            <button className="adm-small" onClick={() => setEditChapter(c)}>
              Изменить главу
            </button>
          </header>
          <ul className="adm-list">
            {c.lessons.map((l) => (
              <ItemRow
                key={l.id}
                to={`${base}/l/${l.id}`}
                title={`${l.number}. ${l.title}`}
                side={
                  <span className="adm-facts">
                    <span className={l.video_url ? '' : 'adm-facts__no'}>{l.video_url ? 'видео есть' : 'без видео'}</span>
                    <span className={l.tasks ? '' : 'adm-warn'}>{l.tasks ? tasksText(l.tasks) : 'нет заданий'}</span>
                  </span>
                }
              />
            ))}
          </ul>
          <button className="adm-add" onClick={() => addLesson(c)}>
            + Добавить урок
          </button>
        </section>
      ))}
      {chapters.length > 0 && (
        <button className="adm-add adm-add--wide" onClick={addChapter}>
          + Добавить главу
        </button>
      )}

      {rename && (
        <SubjectForm
          value={subject}
          onClose={() => setRename(false)}
          onSaved={() => (setRename(false), reloadSubject())}
          onDeleted={() => navigate(base)}
        />
      )}
      {editChapter && <ChapterForm value={editChapter} onClose={() => setEditChapter(null)} onSaved={() => (setEditChapter(null), reload())} />}
      {newLesson && (
        <Modal
          title="Новый урок"
          onClose={() => setNewLesson(null)}
          footer={
            <>
              {act.error && <span className="adm-error">{act.error}</span>}
              <button
                className="adm-btn"
                disabled={!newLesson.title.trim() || act.busy}
                onClick={() => act.run(() => saveLesson({ ...newLesson, title: newLesson.title.trim() })).then((r) => r && navigate(`${base}/l/${r.id}`))}
              >
                Создать урок
              </button>
            </>
          }
        >
          <Field label="Название урока" hint="Видео и задания добавите на следующей странице">
            <input value={newLesson.title} onChange={(e) => setNewLesson({ ...newLesson, title: e.target.value })} placeholder="Сызықтық теңдеулер" autoFocus />
          </Field>
          <More>
            <div className="adm-grid2">
              <Field label="Номер урока">
                <input type="number" value={newLesson.number} onChange={(e) => setNewLesson({ ...newLesson, number: Number(e.target.value) })} />
              </Field>
              {!teacherId && (
                <Field label="Монет (тиын) за урок">
                  <input type="number" value={newLesson.reward} onChange={(e) => setNewLesson({ ...newLesson, reward: Number(e.target.value) })} />
                </Field>
              )}
            </div>
          </More>
        </Modal>
      )}
    </>
  )
}
