// Контент: предметы → разделы (тарау) → уроки → задания.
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
  getSubject,
  getSubjects,
  getTasks,
  saveChapter,
  saveLesson,
  saveSubject,
  saveTask,
  type AdminChapter,
  type AdminLesson,
  type AdminSubject,
  type AdminTask,
} from '../adminApi'
import { Field, Modal, UploadButton } from '../kit'
import { useAsync } from '../utils'
import type { Material, TaskType } from '../../lib/types'

const TYPE_LABEL: Record<TaskType, string> = {
  choice: 'Выбор ответа',
  input: 'Ввод ответа',
  match: 'Сопоставление',
  letters: 'Собери слово',
}
const CHARACTERS = { abai: 'Абай', ahmet: 'Ахмет', shoqan: 'Шоқан', myrzhakyp: 'Міржақып' } as const
const COLORS = { blue: 'Синий', yellow: 'Жёлтый', green: 'Зелёный', purple: 'Фиолетовый' } as const
const ICONS = { math: 'Математика', book: 'Книга', chemistry: 'Химия' } as const
const CASCADE = 'Вместе с ним удалятся всё вложенное и прогресс учеников по этим урокам.'

export default function Content() {
  return (
    <Routes>
      <Route index element={<SubjectsView />} />
      <Route path="s/:id" element={<SubjectView />} />
      <Route path="c/:id" element={<ChapterView />} />
      <Route path="l/:id" element={<LessonView />} />
    </Routes>
  )
}

function Crumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav className="adm-crumbs">
      {items.map((c, i) => (
        <span key={i}>
          {c.to ? <Link to={c.to}>{c.label}</Link> : c.label}
          {i < items.length - 1 && ' / '}
        </span>
      ))}
    </nav>
  )
}

function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const reload = useCallback(() => {
    load()
      .then(setData)
      .catch((e) => setError(e.message))
  }, [load])
  useEffect(reload, [reload])
  return { data, error, reload }
}

/* ---------- Предметы ---------- */

function SubjectsView() {
  const { data: subjects, error, reload } = useLoad(getSubjects)
  const [edit, setEdit] = useState<AdminSubject | null>(null)
  const act = useAsync()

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
      {edit && <SubjectForm value={edit} onClose={() => setEdit(null)} onSaved={() => (setEdit(null), reload())} />}
    </>
  )
}

function SubjectForm({ value, onClose, onSaved }: { value: AdminSubject; onClose: () => void; onSaved: () => void }) {
  const [s, setS] = useState(value)
  const { busy, error, run } = useAsync()
  const ok = s.title.trim() && /^[a-z0-9-]+$/.test(s.slug)
  return (
    <Modal
      title={value.id ? 'Предмет' : 'Новый предмет'}
      onClose={onClose}
      footer={
        <button className="adm-btn" disabled={!ok || busy} onClick={() => run(() => saveSubject({ ...s, title: s.title.trim() })).then((r) => r && onSaved())}>
          Сохранить
        </button>
      }
    >
      <Field label="Название (как увидят ученики)">
        <input value={s.title} onChange={(e) => setS({ ...s, title: e.target.value })} placeholder="Математика" />
      </Field>
      <Field label="Код" hint="Латиницей, без пробелов: math, english-7">
        <input value={s.slug} onChange={(e) => setS({ ...s, slug: e.target.value.toLowerCase() })} placeholder="math" />
      </Field>
      <div className="adm-grid2">
        <Field label="Значок">
          <select value={s.icon} onChange={(e) => setS({ ...s, icon: e.target.value })}>
            {Object.entries(ICONS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Порядок в списке">
          <input type="number" value={s.sort} onChange={(e) => setS({ ...s, sort: Number(e.target.value) })} />
        </Field>
      </div>
      <label className="adm-radio adm-check">
        <input type="checkbox" checked={!!s.premium} onChange={(e) => setS({ ...s, premium: e.target.checked })} />
        Только с Premium
      </label>
      <p className="adm-field__hint">Без Premium ученик видит предмет с замком и предложение купить Premium.</p>
      {error && <p className="adm-error">{error}</p>}
    </Modal>
  )
}

/* ---------- Разделы предмета ---------- */

function SubjectView() {
  const id = Number(useParams().id)
  const loadSubject = useCallback(() => getSubject(id), [id])
  const loadChapters = useCallback(() => getChapters(id), [id])
  const { data: subject } = useLoad(loadSubject)
  const { data: chapters, error, reload } = useLoad(loadChapters)
  const [edit, setEdit] = useState<AdminChapter | null>(null)
  const act = useAsync()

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
      <Crumbs items={[{ label: 'Предметы', to: '/admin/content' }, { label: subject?.title ?? '…' }]} />
      <div className="adm-row">
        <h1 className="adm-title">{subject?.title ?? '…'}: разделы</h1>
        <button className="adm-btn" onClick={() => setEdit(blank())}>
          + Добавить раздел
        </button>
      </div>
      {(error || act.error) && <p className="adm-error">{error || act.error}</p>}
      <table className="adm-table">
        <thead>
          <tr>
            <th>Тарау</th>
            <th>Название</th>
            <th>Класс</th>
            <th>Баннер</th>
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
                <Link to={`/admin/content/c/${c.id}`}>{c.title}</Link>
                <div className="adm-muted">{c.slogan}</div>
              </td>
              <td>{c.grade ? `${c.grade} класс` : 'все'}</td>
              <td>
                <span className={`adm-chip adm-chip--${c.color}`}>{COLORS[c.color]}</span> {CHARACTERS[c.character]}
              </td>
              <td className="adm-actions">
                <button className="adm-link" onClick={() => setEdit(c)}>
                  Изменить
                </button>
                <button
                  className="adm-link adm-link--danger"
                  onClick={() =>
                    window.confirm(`Удалить раздел «${c.title}»? ${CASCADE}`) && act.run(() => deleteChapter(c.id)).then(reload)
                  }
                >
                  Удалить
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {chapters?.length === 0 && <p className="adm-muted">Разделов пока нет — ученики увидят «Бұл пән бойынша сабақтар әзірге жоқ».</p>}
      {edit && <ChapterForm value={edit} onClose={() => setEdit(null)} onSaved={() => (setEdit(null), reload())} />}
    </>
  )
}

function ChapterForm({ value, onClose, onSaved }: { value: AdminChapter; onClose: () => void; onSaved: () => void }) {
  const [c, setC] = useState(value)
  const { busy, error, run } = useAsync()
  const set = (patch: Partial<AdminChapter>) => setC({ ...c, ...patch })
  return (
    <Modal
      title={value.id ? 'Раздел' : 'Новый раздел'}
      onClose={onClose}
      footer={
        <button className="adm-btn" disabled={!c.title.trim() || busy} onClick={() => run(() => saveChapter(c)).then((r) => r && onSaved())}>
          Сохранить
        </button>
      }
    >
      <Field label="Название">
        <input value={c.title} onChange={(e) => set({ title: e.target.value })} placeholder="Теңдеулер" />
      </Field>
      <div className="adm-grid3">
        <Field label="Тарау №">
          <input type="number" value={c.number} onChange={(e) => set({ number: Number(e.target.value) })} />
        </Field>
        <Field label="Тақырып №">
          <input type="number" value={c.topic_number} onChange={(e) => set({ topic_number: Number(e.target.value) })} />
        </Field>
        <Field label="Класс">
          <select value={c.grade ?? ''} onChange={(e) => set({ grade: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Все классы</option>
            {Array.from({ length: 11 }, (_, i) => i + 1).map((g) => (
              <option key={g} value={g}>
                {g} класс
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Слоган на баннере">
        <input value={c.slogan} onChange={(e) => set({ slogan: e.target.value })} />
      </Field>
      <div className="adm-grid3">
        <Field label="Персонаж">
          <select value={c.character} onChange={(e) => set({ character: e.target.value as AdminChapter['character'] })}>
            {Object.entries(CHARACTERS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Цвет баннера">
          <select value={c.color} onChange={(e) => set({ color: e.target.value as AdminChapter['color'] })}>
            {Object.entries(COLORS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Порядок">
          <input type="number" value={c.sort} onChange={(e) => set({ sort: Number(e.target.value) })} />
        </Field>
      </div>
      {error && <p className="adm-error">{error}</p>}
    </Modal>
  )
}

/* ---------- Уроки раздела ---------- */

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

  useEffect(() => {
    if (chapter) getSubject(chapter.subject_id).then((s) => setSubject(s.title))
  }, [chapter])

  return (
    <>
      <Crumbs
        items={[
          { label: 'Предметы', to: '/admin/content' },
          { label: subject, to: chapter ? `/admin/content/s/${chapter.subject_id}` : undefined },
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
            <th>Тиын</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {lessons?.map((l) => (
            <tr key={l.id}>
              <td>{l.number}</td>
              <td>
                <Link to={`/admin/content/l/${l.id}`}>{l.title}</Link>
              </td>
              <td>{l.video_url ? 'есть' : <span className="adm-warn">нет</span>}</td>
              <td>{l.materials?.length ?? 0}</td>
              <td>{l.reward}</td>
              <td className="adm-actions">
                <button className="adm-link" onClick={() => navigate(`/admin/content/l/${l.id}`)}>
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
      {lessons?.length === 0 && <p className="adm-muted">Уроков пока нет.</p>}
      {edit && (
        <Modal
          title="Новый урок"
          onClose={() => setEdit(null)}
          footer={
            <button
              className="adm-btn"
              disabled={!edit.title.trim() || act.busy}
              onClick={() => act.run(() => saveLesson(edit)).then((r) => r && navigate(`/admin/content/l/${r.id}`))}
            >
              Создать и открыть
            </button>
          }
        >
          <div className="adm-grid2">
            <Field label="Сабақ №">
              <input type="number" value={edit.number} onChange={(e) => setEdit({ ...edit, number: Number(e.target.value) })} />
            </Field>
            <Field label="Тиын за урок">
              <input type="number" value={edit.reward} onChange={(e) => setEdit({ ...edit, reward: Number(e.target.value) })} />
            </Field>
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

type TaskRow = Required<AdminTask> & { answer: unknown }

function LessonView() {
  const id = Number(useParams().id)
  const [lesson, setLesson] = useState<AdminLesson | null>(null)
  const [trail, setTrail] = useState<{ subject?: { id: number; title: string }; chapter?: { id: number; title: string } }>({})
  const [tasks, setTasks] = useState<TaskRow[] | null>(null)
  const [edit, setEdit] = useState<TaskRow | 'new' | null>(null)
  const [saved, setSaved] = useState(false)
  const act = useAsync()

  const loadTasks = useCallback(() => {
    getTasks(id)
      .then(setTasks)
      .catch((e) => act.setError(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  useEffect(() => {
    getLesson(id).then(async (l) => {
      setLesson(l)
      const chapter = await getChapter(l.chapter_id)
      const subject = await getSubject(chapter.subject_id)
      setTrail({ chapter: { id: chapter.id, title: chapter.title }, subject: { id: subject.id!, title: subject.title } })
    })
    loadTasks()
  }, [id, loadTasks])

  if (!lesson) return <p className="adm-muted">Загрузка…</p>
  const set = (patch: Partial<AdminLesson>) => {
    setLesson({ ...lesson, ...patch })
    setSaved(false)
  }
  const setMaterial = (i: number, patch: Partial<Material>) =>
    set({ materials: lesson.materials.map((m, j) => (j === i ? { ...m, ...patch } : m)) })

  return (
    <>
      <Crumbs
        items={[
          { label: 'Предметы', to: '/admin/content' },
          { label: trail.subject?.title ?? '…', to: trail.subject && `/admin/content/s/${trail.subject.id}` },
          { label: trail.chapter?.title ?? '…', to: trail.chapter && `/admin/content/c/${trail.chapter.id}` },
          { label: lesson.title },
        ]}
      />
      <h1 className="adm-title">
        Сабақ {lesson.number}: {lesson.title}
      </h1>
      {act.error && <p className="adm-error">{act.error}</p>}

      <section className="adm-panel">
        <div className="adm-grid3">
          <Field label="Сабақ №">
            <input type="number" value={lesson.number} onChange={(e) => set({ number: Number(e.target.value) })} />
          </Field>
          <Field label="Название">
            <input value={lesson.title} onChange={(e) => set({ title: e.target.value })} />
          </Field>
          <Field label="Тиын за урок">
            <input type="number" value={lesson.reward} onChange={(e) => set({ reward: Number(e.target.value) })} />
          </Field>
        </div>
        <Field label="Видео" hint="Ссылка на YouTube (youtube.com/watch?v=… или youtu.be/…) или на mp4-файл">
          <div className="adm-inline">
            <input value={lesson.video_url ?? ''} onChange={(e) => set({ video_url: e.target.value.trim() || null })} placeholder="https://youtu.be/…" />
            <UploadButton folder="videos" accept="video/mp4" label="Загрузить mp4" onUploaded={(url) => set({ video_url: url })} />
          </div>
        </Field>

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
          folder="materials"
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
          {saved && <span className="adm-ok">Сохранено</span>}
          <button
            className="adm-btn"
            disabled={!lesson.title.trim() || act.busy}
            onClick={() => act.run(() => saveLesson(lesson)).then((r) => r && setSaved(true))}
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
          lessonId={id}
          task={edit === 'new' ? null : edit}
          nextSort={(tasks?.reduce((m, t) => Math.max(m, t.sort), 0) ?? 0) + 1}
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

function answerText(answer: unknown): string {
  if (Array.isArray(answer)) {
    if (Array.isArray(answer[0])) return (answer as string[][]).map(([l, r]) => `${l} — ${r}`).join(', ')
    return (answer as string[]).join(' / ')
  }
  return answer == null ? '—' : String(answer)
}

// перемешивание (по возможности отличное от исходного порядка)
function shuffle<T>(items: T[]): T[] {
  for (let attempt = 0; attempt < 6; attempt++) {
    const a = [...items]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    if (a.some((x, i) => x !== items[i]) || items.length < 2) return a
  }
  return [...items].reverse()
}

/* ---------- Редактор задания ---------- */

function TaskEditor({
  lessonId,
  task,
  nextSort,
  onClose,
  onSaved,
}: {
  lessonId: number
  task: TaskRow | null
  nextSort: number
  onClose: () => void
  onSaved: () => void
}) {
  const initialType = task?.type ?? 'choice'
  const ans = task?.answer
  const [type, setType] = useState<TaskType>(initialType)
  const [prompt, setPrompt] = useState(task?.prompt ?? '')
  const [question, setQuestion] = useState(task?.question ?? '')
  const [sort, setSort] = useState(task?.sort ?? nextSort)
  const [image, setImage] = useState(task?.payload.image ?? '')
  const [audio, setAudio] = useState(task?.payload.audio ?? '')
  const [options, setOptions] = useState<string[]>(initialType === 'choice' ? (task?.payload.options ?? ['', '']) : ['', ''])
  const [correct, setCorrect] = useState(initialType === 'choice' && typeof ans === 'string' ? ans : '')
  const [placeholder, setPlaceholder] = useState(task?.payload.placeholder ?? '')
  const [accepted, setAccepted] = useState(initialType === 'input' && Array.isArray(ans) ? (ans as string[]).join('\n') : '')
  const [pairs, setPairs] = useState<[string, string][]>(
    initialType === 'match' && Array.isArray(ans) ? (ans as [string, string][]) : [['', ''], ['', '']],
  )
  const [word, setWord] = useState(initialType === 'letters' && typeof ans === 'string' ? ans : '')
  const { busy, error, setError, run } = useAsync()

  // собираем payload и правильный ответ; строка — ошибка заполнения
  function build(): { payload: AdminTask['payload']; answer: unknown } | string {
    const media = { ...(image.trim() ? { image: image.trim() } : {}), ...(audio.trim() ? { audio: audio.trim() } : {}) }
    if (type === 'choice') {
      const opts = options.map((o) => o.trim()).filter(Boolean)
      if (opts.length < 2) return 'Нужно минимум два варианта ответа'
      if (new Set(opts).size !== opts.length) return 'Варианты не должны повторяться'
      if (!opts.includes(correct.trim())) return 'Отметьте правильный вариант'
      return { payload: { options: opts, ...media }, answer: correct.trim() }
    }
    if (type === 'input') {
      const list = accepted.split('\n').map((s) => s.trim()).filter(Boolean)
      if (list.length === 0) return 'Укажите хотя бы один правильный ответ'
      return { payload: { ...(placeholder.trim() ? { placeholder: placeholder.trim() } : {}), ...media }, answer: list }
    }
    if (type === 'match') {
      const full = pairs.map(([l, r]) => [l.trim(), r.trim()] as [string, string]).filter(([l, r]) => l && r)
      if (full.length < 2) return 'Нужно минимум две заполненные пары'
      const left = full.map((p) => p[0])
      const right = full.map((p) => p[1])
      if (new Set(left).size !== left.length || new Set(right).size !== right.length) return 'Значения в паре не должны повторяться'
      return { payload: { left, right: shuffle(right), ...media }, answer: full }
    }
    const w = word.trim()
    if (w.length < 2) return 'Введите слово (минимум 2 буквы)'
    return { payload: { letters: shuffle(w.split('')), ...media }, answer: w }
  }

  async function submit() {
    const built = build()
    if (typeof built === 'string') return setError(built)
    if (!prompt.trim()) return setError('Заполните текст задания')
    const result = await run(() =>
      saveTask({ id: task?.id, lesson_id: lessonId, sort, type, prompt: prompt.trim(), question: question.trim() || null, payload: built.payload }, built.answer),
    )
    if (result) onSaved()
  }

  return (
    <Modal
      wide
      title={task ? 'Задание' : 'Новое задание'}
      onClose={onClose}
      footer={
        <>
          {error && <span className="adm-error">{error}</span>}
          <button className="adm-btn" disabled={busy} onClick={submit}>
            Сохранить
          </button>
        </>
      }
    >
      <div className="adm-grid3">
        <Field label="Тип">
          <select value={type} onChange={(e) => setType(e.target.value as TaskType)}>
            {Object.entries(TYPE_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Порядок в уроке">
          <input type="number" value={sort} onChange={(e) => setSort(Number(e.target.value))} />
        </Field>
      </div>
      <Field label="Текст задания" hint="Крупный заголовок: «Теңдеуді шеш», «Сәйкестендір»">
        <input value={prompt} onChange={(e) => setPrompt(e.target.value)} />
      </Field>
      <Field label="Вопрос (необязательно)" hint="Например, «5x + 10 = 25» или слово для перевода">
        <input value={question} onChange={(e) => setQuestion(e.target.value)} />
      </Field>

      {type === 'choice' && (
        <Block title="Варианты ответа — отметьте правильный">
          {options.map((o, i) => (
            <div key={i} className="adm-option">
              <input type="radio" name="correct" checked={!!o.trim() && correct === o} onChange={() => setCorrect(o)} aria-label="Правильный ответ" />
              <input
                value={o}
                onChange={(e) => {
                  if (correct === o) setCorrect(e.target.value)
                  setOptions(options.map((x, j) => (j === i ? e.target.value : x)))
                }}
                placeholder={`Вариант ${i + 1}`}
              />
              {options.length > 2 && (
                <button className="adm-link adm-link--danger" onClick={() => setOptions(options.filter((_, j) => j !== i))}>
                  Убрать
                </button>
              )}
            </div>
          ))}
          {options.length < 6 && (
            <button className="adm-link" onClick={() => setOptions([...options, ''])}>
              + Вариант
            </button>
          )}
        </Block>
      )}

      {type === 'input' && (
        <Block title="Правильные ответы">
          <Field label="Все допустимые ответы, каждый с новой строки" hint="Регистр и пробелы по краям не важны">
            <textarea rows={3} value={accepted} onChange={(e) => setAccepted(e.target.value)} placeholder={'banana\nbananas'} />
          </Field>
          <Field label="Подсказка в поле (необязательно)">
            <input value={placeholder} onChange={(e) => setPlaceholder(e.target.value)} placeholder="Жауабыңызды жазыңыз" />
          </Field>
        </Block>
      )}

      {type === 'match' && (
        <Block title="Пары — правая колонка перемешается сама">
          {pairs.map(([l, r], i) => (
            <div key={i} className="adm-pair">
              <input value={l} onChange={(e) => setPairs(pairs.map((p, j) => (j === i ? [e.target.value, p[1]] : p)))} placeholder="apple" />
              <span>—</span>
              <input value={r} onChange={(e) => setPairs(pairs.map((p, j) => (j === i ? [p[0], e.target.value] : p)))} placeholder="алма" />
              {pairs.length > 2 && (
                <button className="adm-link adm-link--danger" onClick={() => setPairs(pairs.filter((_, j) => j !== i))}>
                  Убрать
                </button>
              )}
            </div>
          ))}
          {pairs.length < 6 && (
            <button className="adm-link" onClick={() => setPairs([...pairs, ['', '']])}>
              + Пара
            </button>
          )}
        </Block>
      )}

      {type === 'letters' && (
        <Block title="Слово — буквы перемешаются сами">
          <Field label="Правильное слово">
            <input value={word} onChange={(e) => setWord(e.target.value)} placeholder="apple" />
          </Field>
        </Block>
      )}

      <Block title="Картинка и аудио (необязательно)">
        <Field label="Картинка над вариантами">
          <div className="adm-inline">
            <input value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://…" />
            <UploadButton folder="tasks" accept="image/*" label="Загрузить" onUploaded={(url) => setImage(url)} />
          </div>
        </Field>
        {image && <img className="adm-preview" src={image} alt="" />}
        <Field label="Аудио «тыңда»">
          <div className="adm-inline">
            <input value={audio} onChange={(e) => setAudio(e.target.value)} placeholder="https://…" />
            <UploadButton folder="tasks" accept="audio/*" label="Загрузить" onUploaded={(url) => setAudio(url)} />
          </div>
        </Field>
        {audio && <audio className="adm-audio" src={audio} controls />}
      </Block>
    </Modal>
  )
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="adm-block">
      <legend>{title}</legend>
      {children}
    </fieldset>
  )
}
