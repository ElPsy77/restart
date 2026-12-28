// Контент: предметы → главы (тарау) → уроки → задания.
// Те же страницы открывает панель преподавателя (/teacher/subjects) для своих предметов, см. ../content/scope.ts
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import {
  deleteChapter,
  deleteLesson,
  deleteSubject,
  deleteTask,
  getChapter,
  getChapters,
  getLesson,
  getLessons,
  getOutline,
  getStudentsByIds,
  getSubject,
  getSubjects,
  getTasks,
  saveLesson,
  saveSubject,
  saveTask,
  type AdminChapter,
  type AdminLesson,
  type AdminSubject,
  type OutlineLesson,
} from '../adminApi'
import { ChapterForm, SubjectForm } from '../content/forms'
import { CASCADE, CHARACTERS, COLORS, ICONS } from '../content/labels'
import { ADMIN_SCOPE, ScopeContext, uploadFolder, useScope, type ContentScope } from '../content/scope'
import { Crumbs, Field, Modal, UploadButton } from '../kit'
import { TaskEditor, type TaskRow } from '../TaskEditor'
import { answerText, TYPE_LABEL, useAsync, useLoad } from '../utils'
import { CHARACTERS as CHARACTER_IMG } from '../../lib/characters'
import { hasIntro } from '../../lib/api'
import type { Material } from '../../lib/types'
import { isVideoFile, youtubeEmbed } from '../../lib/video'

// index — свой список предметов вместо админского
export default function Content({ scope = ADMIN_SCOPE, index }: { scope?: ContentScope; index?: ReactNode }) {
  return (
    <ScopeContext.Provider value={scope}>
      <Routes>
        <Route index element={index ?? <SubjectsView />} />
        <Route path="s/:id" element={<SubjectView />} />
        <Route path="c/:id" element={<ChapterView />} />
        <Route path="l/:id" element={<LessonView />} />
      </Routes>
    </ScopeContext.Provider>
  )
}

/* ---------- Предметы ---------- */

function SubjectsView() {
  const { data: subjects, error, reload } = useLoad(getSubjects)
  const [edit, setEdit] = useState<AdminSubject | null>(null)
  const [authors, setAuthors] = useState<Map<string, string>>(new Map())
  const act = useAsync()
  const navigate = useNavigate()

  // чьи это предметы: у общих автора нет
  useEffect(() => {
    const ids = subjects?.flatMap((s) => s.teacher_id ?? []) ?? []
    if (ids.length === 0) return
    getStudentsByIds(ids)
      .then((people) => setAuthors(new Map([...people].map(([id, p]) => [id, `${p.name} ${p.surname}`.trim()]))))
      .catch(() => {})
  }, [subjects])

  return (
    <>
      <Crumbs items={[{ label: 'Предметы' }]} />
      <div className="adm-row">
        <h1 className="adm-title">Предметы</h1>
        <button className="adm-btn" onClick={() => setEdit({ slug: '', title: '', icon: 'book', sort: (subjects?.length ?? 0) + 1 })}>
          + Добавить предмет
        </button>
      </div>
      {(error || act.error) && <p className="adm-error">{error || act.error}</p>}
      <table className="adm-table">
        <thead>
          <tr>
            <th>Порядок</th>
            <th>Название</th>
            <th>Код</th>
            <th>Значок</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {subjects?.map((s) => (
            <tr key={s.id}>
              <td>{s.sort}</td>
              <td>
                <Link to={`s/${s.id}`}>{s.title}</Link>
                {s.premium && <span className="adm-chip adm-chip--yellow adm-chip--inline">Premium</span>}
                {s.published === false && <span className="adm-chip adm-chip--inline">Черновик</span>}
                {s.teacher_id && <div className="adm-muted">Преподаватель: {authors.get(s.teacher_id) ?? '…'}</div>}
              </td>
              <td className="adm-muted">{s.slug}</td>
              <td className="adm-muted">{ICONS[s.icon as keyof typeof ICONS] ?? s.icon}</td>
              <td className="adm-actions">
                <button className="adm-link" onClick={() => setEdit(s)}>
                  Изменить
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
      {subjects?.length === 0 && <p className="adm-muted">Предметов пока нет.</p>}
      {edit && (
        <SubjectForm
          value={edit}
          onClose={() => setEdit(null)}
          onSaved={(id) => (edit.id ? (setEdit(null), reload()) : navigate(`/admin/content/s/${id}`))}
        />
      )}
    </>
  )
}

/* ---------- Главы предмета ---------- */

function SubjectView() {
  const id = Number(useParams().id)
  const loadSubject = useCallback(() => getSubject(id), [id])
  const loadChapters = useCallback(() => getChapters(id), [id])
  const loadOutline = useCallback(() => getOutline(id), [id])
  const { data: subject, error: subjectError, reload: reloadSubject } = useLoad(loadSubject)
  const { data: chapters, error, reload } = useLoad(loadChapters)
  const { data: outline, reload: reloadOutline } = useLoad(loadOutline)
  const [edit, setEdit] = useState<AdminChapter | null>(null)
  const act = useAsync()
  const navigate = useNavigate()
  const { base } = useScope()

  const blank = (): AdminChapter => ({
    subject_id: id,
    grade: null,
    number: (chapters?.at(-1)?.number ?? 0) + 1,
    topic_number: 1,
    title: '',
    slogan: 'Білім таппай мақтанба!',
    character: 'abai',
    color: 'blue',
    sort: (chapters?.length ?? 0) + 1,
  })

  return (
    <>
      <Crumbs items={[{ label: 'Предметы', to: base }, { label: subject?.title ?? '…' }]} />
      <div className="adm-row">
        <h1 className="adm-title">{subject?.title ?? '…'}: главы</h1>
        <button className="adm-btn" disabled={!chapters} onClick={() => setEdit(blank())}>
          + Добавить главу
        </button>
      </div>
      {(subjectError || error || act.error) && <p className="adm-error">{subjectError || error || act.error}</p>}
      {/* общие предметы публиковать не нужно: их видно, как только появится урок */}
      {subject?.teacher_id && outline && (
        <PublishPanel
          published={subject.published}
          lessons={outline}
          busy={act.busy}
          onChange={(published) => act.run(() => saveSubject({ ...subject, published })).then(reloadSubject)}
        />
      )}
      <table className="adm-table">
        <thead>
          <tr>
            <th>Тарау</th>
            <th>Название</th>
            <th>Класс</th>
            <th>Карточка</th>
            <th>Уроков</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {chapters?.map((c) => (
            <tr key={c.id}>
              <td>
                {c.number}, тақырып {c.topic_number}
              </td>
              <td>
                <Link to={`${base}/c/${c.id}`}>{c.title}</Link>
                <div className="adm-muted">{c.slogan}</div>
              </td>
              <td>{c.grade ? `${c.grade} класс` : 'все'}</td>
              <td>
                <span className={`adm-thumb banner--${c.color}`} title={`${CHARACTERS[c.character]}, ${COLORS[c.color].toLowerCase()}`}>
                  <img src={CHARACTER_IMG[c.character]} alt={CHARACTERS[c.character]} />
                </span>
              </td>
              <td>{outline?.filter((l) => l.chapter_id === c.id).length ?? '…'}</td>
              <td className="adm-actions">
                <button className="adm-link" onClick={() => setEdit(c)}>
                  Изменить
                </button>
                <button
                  className="adm-link adm-link--danger"
                  onClick={() =>
                    window.confirm(`Удалить главу «${c.title}»? ${CASCADE}`) &&
                    act.run(() => deleteChapter(c.id)).then(() => {
                      reload()
                      reloadOutline()
                    })
                  }
                >
                  Удалить
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {chapters?.length === 0 && <p className="adm-muted">Глав пока нет. Глава — это карточка с персонажем и уроками на главной странице ученика.</p>}
      {edit && (
        <ChapterForm
          value={edit}
          onClose={() => setEdit(null)}
          onSaved={(chapterId) => (edit.id ? (setEdit(null), reload()) : navigate(`${base}/c/${chapterId}`))}
        />
      )}
    </>
  )
}

// Предмет преподавателя: черновик или опубликован, и чего не хватает для публикации
function PublishPanel({
  published,
  lessons,
  busy,
  onChange,
}: {
  published: boolean
  lessons: OutlineLesson[]
  busy: boolean
  onChange: (published: boolean) => void
}) {
  const empty = lessons.filter((l) => l.tasks === 0)
  const ready = lessons.length > empty.length
  return (
    <div className="adm-publish">
      <span className={`adm-chip ${published ? 'adm-chip--green' : ''}`}>{published ? 'Опубликовано' : 'Черновик'}</span>
      <p>
        {published
          ? 'Ученики видят предмет в списке предметов на главной. Новые главы и уроки появляются у них сразу.'
          : ready
            ? 'Ученики пока не видят предмет. После публикации он появится в списке предметов на главной.'
            : 'Чтобы опубликовать предмет, добавьте главу, в ней урок и хотя бы одно задание.'}
        {ready && empty.length > 0 && (
          <span className="adm-warn"> Нет заданий: {empty.map((l) => `«${l.title}»`).join(', ')}. Ученик не сможет пройти дальше такого урока.</span>
        )}
      </p>
      <button className={`adm-btn ${published ? 'adm-btn--ghost' : ''}`} disabled={busy || (!published && !ready)} onClick={() => onChange(!published)}>
        {published ? 'Снять с публикации' : 'Опубликовать'}
      </button>
    </div>
  )
}

/* ---------- Уроки главы ---------- */

function ChapterView() {
  const id = Number(useParams().id)
  const loadChapter = useCallback(() => getChapter(id), [id])
  const loadLessons = useCallback(() => getLessons(id), [id])
  const { data: chapter } = useLoad(loadChapter)
  const { data: lessons, error, reload } = useLoad(loadLessons)
  const [subject, setSubject] = useState<string>('…')
  const [edit, setEdit] = useState<AdminLesson | null>(null)
  const act = useAsync()
  const navigate = useNavigate()
  const { base, teacherId } = useScope()

  useEffect(() => {
    if (chapter) getSubject(chapter.subject_id).then((s) => setSubject(s.title))
  }, [chapter])

  return (
    <>
      <Crumbs
        items={[
          { label: 'Предметы', to: base },
          { label: subject, to: chapter ? `${base}/s/${chapter.subject_id}` : undefined },
          { label: chapter?.title ?? '…' },
        ]}
      />
      <div className="adm-row">
        <h1 className="adm-title">{chapter ? `Тарау ${chapter.number}: ${chapter.title}` : '…'}</h1>
        <button
          className="adm-btn"
          onClick={() =>
            setEdit({ chapter_id: id, number: (lessons?.at(-1)?.number ?? 0) + 1, title: '', video_url: null, reward: 10, materials: [] })
          }
        >
          + Добавить урок
        </button>
      </div>
      {(error || act.error) && <p className="adm-error">{error || act.error}</p>}
      <table className="adm-table">
        <thead>
          <tr>
            <th>Сабақ</th>
            <th>Название</th>
            <th>Видео</th>
            <th>Материалы</th>
            <th>Заданий</th>
            {!teacherId && <th>Тиын</th>}
            <th />
          </tr>
        </thead>
        <tbody>
          {lessons?.map((l) => (
            <tr key={l.id}>
              <td>{l.number}</td>
              <td>
                <Link to={`${base}/l/${l.id}`}>{l.title}</Link>
              </td>
              <td>{l.video_url ? 'есть' : <span className="adm-warn">нет</span>}</td>
              <td>{l.materials?.length ?? 0}</td>
              <td>{l.tasks[0]?.count || <span className="adm-warn">0</span>}</td>
              {!teacherId && <td>{l.reward}</td>}
              <td className="adm-actions">
                <button className="adm-link" onClick={() => navigate(`${base}/l/${l.id}`)}>
                  Открыть
                </button>
                <button
                  className="adm-link adm-link--danger"
                  onClick={() =>
                    window.confirm(`Удалить урок «${l.title}»? ${CASCADE}`) && act.run(() => deleteLesson(l.id)).then(reload)
                  }
                >
                  Удалить
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {lessons?.length === 0 && <p className="adm-muted">Уроков пока нет. Урок — это кружок на карточке: видео, а после него задания.</p>}
      {edit && (
        <Modal
          title="Новый урок"
          onClose={() => setEdit(null)}
          footer={
            <button
              className="adm-btn"
              disabled={!edit.title.trim() || act.busy}
              onClick={() => act.run(() => saveLesson(edit)).then((r) => r && navigate(`${base}/l/${r.id}`))}
            >
              Создать и открыть
            </button>
          }
        >
          <div className="adm-grid2">
            <Field label="Сабақ №">
              <input type="number" value={edit.number} onChange={(e) => setEdit({ ...edit, number: Number(e.target.value) })} />
            </Field>
            {!teacherId && (
              <Field label="Тиын за урок">
                <input type="number" value={edit.reward} onChange={(e) => setEdit({ ...edit, reward: Number(e.target.value) })} />
              </Field>
            )}
          </div>
          <Field label="Название">
            <input value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} placeholder="Сызықтық теңдеулер" />
          </Field>
        </Modal>
      )}
    </>
  )
}

/* ---------- Урок: видео, материалы, задания ---------- */

function LessonView() {
  const id = Number(useParams().id)
  const [lesson, setLesson] = useState<AdminLesson | null>(null)
  const [trail, setTrail] = useState<{ subject?: { id: number; title: string }; chapter?: { id: number; title: string } }>({})
  const [tasks, setTasks] = useState<TaskRow[] | null>(null)
  const [edit, setEdit] = useState<TaskRow | 'new' | null>(null)
  const [saved, setSaved] = useState<'yes' | 'no' | null>(null) // 'no' — есть несохранённые правки
  const act = useAsync()
  const scope = useScope()
  const { base, teacherId } = scope

  const loadTasks = useCallback(() => {
    getTasks(id)
      .then(setTasks)
      .catch((e) => act.setError(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  useEffect(() => {
    getLesson(id)
      .then(async (l) => {
        setLesson(l)
        const chapter = await getChapter(l.chapter_id)
        const subject = await getSubject(chapter.subject_id)
        setTrail({ chapter: { id: chapter.id, title: chapter.title }, subject: { id: subject.id!, title: subject.title } })
      })
      .catch((e) => act.setError(e.message))
    loadTasks()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, loadTasks])

  if (!lesson) return act.error ? <p className="adm-error">{act.error}</p> : <p className="adm-muted">Загрузка…</p>
  const set = (patch: Partial<AdminLesson>) => {
    setLesson({ ...lesson, ...patch })
    setSaved('no')
  }
  const setMaterial = (i: number, patch: Partial<Material>) =>
    set({ materials: lesson.materials.map((m, j) => (j === i ? { ...m, ...patch } : m)) })

  return (
    <>
      <Crumbs
        items={[
          { label: 'Предметы', to: base },
          { label: trail.subject?.title ?? '…', to: trail.subject && `${base}/s/${trail.subject.id}` },
          { label: trail.chapter?.title ?? '…', to: trail.chapter && `${base}/c/${trail.chapter.id}` },
          { label: lesson.title },
        ]}
      />
      <div className="adm-row">
        <h1 className="adm-title">
          Сабақ {lesson.number}: {lesson.title}
        </h1>
        {teacherId && !!tasks?.length && (
          <a className="adm-btn adm-btn--ghost" href={`/lesson/${id}${hasIntro(lesson) ? '/video' : ''}?preview`} target="_blank" rel="noopener">
            Посмотреть как ученик
          </a>
        )}
      </div>
      {act.error && <p className="adm-error">{act.error}</p>}

      <section className="adm-panel">
        <div className={teacherId ? 'adm-grid2 adm-grid2--num' : 'adm-grid3'}>
          <Field label="Сабақ №">
            <input type="number" value={lesson.number} onChange={(e) => set({ number: Number(e.target.value) })} />
          </Field>
          <Field label="Название">
            <input value={lesson.title} onChange={(e) => set({ title: e.target.value })} />
          </Field>
          {!teacherId && (
            <Field label="Тиын за урок">
              <input type="number" value={lesson.reward} onChange={(e) => set({ reward: Number(e.target.value) })} />
            </Field>
          )}
        </div>
        <Field label="Видео" hint="Ссылка на YouTube или свой mp4-файл до 50 МБ. Ученик сначала смотрит видео, потом делает задания.">
          <div className="adm-inline">
            <input value={lesson.video_url ?? ''} onChange={(e) => set({ video_url: e.target.value.trim() || null })} placeholder="https://youtu.be/…" />
            <UploadButton folder={uploadFolder(scope, 'videos')} accept="video/mp4" label="Загрузить mp4" onUploaded={(url) => set({ video_url: url })} />
          </div>
        </Field>
        {lesson.video_url && <VideoPreview url={lesson.video_url} />}

        <div className="adm-sub">Материалы (PDF и картинки под видео)</div>
        {lesson.materials.map((m, i) => (
          <div key={i} className="adm-material">
            <select value={m.type} onChange={(e) => setMaterial(i, { type: e.target.value as Material['type'] })}>
              <option value="pdf">PDF</option>
              <option value="image">Картинка</option>
            </select>
            <input value={m.title} onChange={(e) => setMaterial(i, { title: e.target.value })} placeholder="Название" />
            <input value={m.url} onChange={(e) => setMaterial(i, { url: e.target.value })} placeholder="Ссылка" />
            <input value={m.size ?? ''} onChange={(e) => setMaterial(i, { size: e.target.value })} placeholder="Размер" />
            <button className="adm-link adm-link--danger" onClick={() => set({ materials: lesson.materials.filter((_, j) => j !== i) })}>
              Убрать
            </button>
          </div>
        ))}
        <UploadButton
          folder={uploadFolder(scope, 'materials')}
          accept="application/pdf,image/*"
          label="+ Загрузить материал"
          onUploaded={(url, file, size) =>
            set({
              materials: [
                ...lesson.materials,
                file.type === 'application/pdf' ? { type: 'pdf', title: 'Файл', url, size } : { type: 'image', title: 'Сурет', url, size },
              ],
            })
          }
        />

        <div className="adm-row adm-row--end">
          {saved === 'yes' && <span className="adm-ok">Сохранено</span>}
          {saved === 'no' && <span className="adm-warn">Есть несохранённые изменения</span>}
          <button
            className="adm-btn"
            disabled={!lesson.title.trim() || act.busy}
            onClick={() => act.run(() => saveLesson(lesson)).then((r) => r && setSaved('yes'))}
          >
            Сохранить урок
          </button>
        </div>
      </section>

      <div className="adm-row">
        <h2 className="adm-subtitle">Задания</h2>
        <button className="adm-btn" onClick={() => setEdit('new')}>
          + Добавить задание
        </button>
      </div>
      <table className="adm-table">
        <thead>
          <tr>
            <th>№</th>
            <th>Тип</th>
            <th>Задание</th>
            <th>Ответ</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {tasks?.map((t) => (
            <tr key={t.id}>
              <td>{t.sort}</td>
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
                  onClick={() => window.confirm(`Удалить задание «${t.prompt}»?`) && act.run(() => deleteTask(t.id)).then(loadTasks)}
                >
                  Удалить
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {tasks?.length === 0 && <p className="adm-muted">Заданий пока нет — урок нельзя будет пройти.</p>}
      {edit && (
        <TaskEditor
          task={edit === 'new' ? null : edit}
          nextSort={(tasks?.reduce((m, t) => Math.max(m, t.sort), 0) ?? 0) + 1}
          folder={uploadFolder(scope, 'tasks')}
          onSave={(task, answer) => saveTask({ ...task, lesson_id: id }, answer)}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null)
            loadTasks()
          }}
        />
      )}
    </>
  )
}

// Видео сразу после вставки ссылки: видно, что оно открывается
function VideoPreview({ url }: { url: string }) {
  const embed = youtubeEmbed(url)
  if (embed) return <iframe className="adm-video" src={embed} title="Видео урока" allow="encrypted-media; picture-in-picture" allowFullScreen />
  if (isVideoFile(url)) return <video className="adm-video" src={url} controls playsInline />
  return <p className="adm-warn adm-video-warn">Не похоже на ссылку YouTube или mp4-файл: у учеников видео может не открыться.</p>
}
