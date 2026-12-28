// Урок: видео, файлы и задания. Всё сохраняется само, отдельной кнопки «Сохранить» нет.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { hasIntro } from '../../lib/api'
import type { Material } from '../../lib/types'
import { isVideoFile, youtubeEmbed } from '../../lib/video'
import { deleteLesson, deleteTask, getChapter, getLesson, getSubject, getTasks, saveLesson, saveTask, type AdminLesson, type AdminSubject } from '../adminApi'
import { Back, Field, More, UploadButton } from '../kit'
import { Questions } from '../Questions'
import { useAsync, useLoad } from '../utils'
import { CASCADE } from './labels'
import { uploadFolder, useScope } from './scope'

type Saved = Required<AdminLesson>

export default function LessonPage() {
  const id = Number(useParams().id)
  const [lesson, setLesson] = useState<Saved | null>(null)
  const [subject, setSubject] = useState<Required<AdminSubject> | null>(null)
  const { data: tasks, error: tasksError, reload } = useLoad(useCallback(() => getTasks(id), [id]))
  const [state, setState] = useState<'' | 'saving' | 'saved' | 'failed'>('')
  const act = useAsync()
  const { setError } = act
  const navigate = useNavigate()
  const scope = useScope()
  const { base, teacherId } = scope

  useEffect(() => {
    getLesson(id)
      .then(async (l) => {
        setLesson(l)
        setSubject(await getSubject((await getChapter(l.chapter_id)).subject_id))
      })
      .catch((e) => setError(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  // ---- автосохранение: текст — через полсекунды после ввода или при выходе из поля, файлы и видео — сразу
  const waiting = useRef<{ row: Saved; timer: number } | null>(null)
  const queue = useRef<Promise<unknown>>(Promise.resolve()) // по очереди, чтобы старый ответ не затёр новый
  const flush = useCallback(() => {
    const w = waiting.current
    if (!w) return
    waiting.current = null
    clearTimeout(w.timer)
    if (!w.row.title.trim()) return
    setState('saving')
    queue.current = queue.current.then(() =>
      saveLesson({ ...w.row, title: w.row.title.trim() }).then(
        () => setState((s) => (s === 'saving' ? 'saved' : s)),
        (e: Error) => {
          setState('failed')
          setError(e.message)
        },
      ),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => flush, [flush]) // ушли со страницы — дописываем
  useEffect(() => {
    if (state !== 'saving') return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [state])

  if (!lesson) return act.error ? <p className="adm-error">{act.error}</p> : <p className="adm-muted">Загрузка…</p>

  function change(patch: Partial<Saved>, now = false) {
    const row = { ...lesson!, ...patch }
    setLesson(row)
    setError('')
    setState('saving')
    if (waiting.current) clearTimeout(waiting.current.timer)
    waiting.current = { row, timer: window.setTimeout(flush, 600) }
    if (now) flush()
  }
  const setMaterials = (materials: Material[], now = true) => change({ materials }, now)

  return (
    <div onBlur={flush}>
      <Back to={subject ? `${base}/s/${subject.id}` : base}>{subject?.title ?? 'Предмет'}</Back>
      <div className="adm-row">
        <h1 className="adm-title">Урок {lesson.number}</h1>
        {state === 'failed' ? (
          <button className="adm-small" onClick={() => change({}, true)}>
            Не сохранено. Повторить
          </button>
        ) : (
          <span className={`adm-saved ${lesson.title.trim() ? '' : 'adm-warn'}`} role="status">
            {!lesson.title.trim() ? 'Напишите название урока' : state === 'saving' ? 'Сохраняю…' : state === 'saved' ? '✓ Сохранено' : 'Изменения сохраняются сами'}
          </span>
        )}
      </div>
      {(act.error || tasksError) && <p className="adm-error">{act.error || tasksError}</p>}

      <section className="adm-panel">
        <Field label="Название урока">
          <input value={lesson.title} onChange={(e) => change({ title: e.target.value })} />
        </Field>
        <VideoField url={lesson.video_url} folder={uploadFolder(scope, 'videos')} onChange={(video_url) => change({ video_url }, true)} />

        <div className="adm-files">
          <span className="adm-field__label">Файлы к уроку (необязательно)</span>
          {lesson.materials.map((m, i) => (
            <div key={i} className="adm-file">
              <a href={m.url} target="_blank" rel="noopener">
                {m.type === 'pdf' ? 'PDF' : 'Картинка'}
              </a>
              <input
                value={m.title}
                aria-label="Название файла"
                onChange={(e) => setMaterials(lesson.materials.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)), false)}
              />
              <button className="adm-link adm-link--danger" onClick={() => setMaterials(lesson.materials.filter((_, j) => j !== i))}>
                Убрать
              </button>
            </div>
          ))}
          <UploadButton
            folder={uploadFolder(scope, 'materials')}
            accept="application/pdf,image/*"
            label="+ PDF или картинка"
            onUploaded={(url, file, size) =>
              setMaterials([
                ...lesson.materials,
                file.type === 'application/pdf' ? { type: 'pdf', title: 'Файл', url, size } : { type: 'image', title: 'Сурет', url, size },
              ])
            }
          />
        </div>
        <More>
          <div className="adm-grid2">
            <Field label="Номер урока">
              <input type="number" value={lesson.number} onChange={(e) => change({ number: Number(e.target.value) })} />
            </Field>
            {!teacherId && (
              <Field label="Монет (тиын) за урок">
                <input type="number" value={lesson.reward} onChange={(e) => change({ reward: Number(e.target.value) })} />
              </Field>
            )}
          </div>
          <button
            className="adm-link adm-link--danger"
            onClick={() =>
              window.confirm(`Удалить урок «${lesson.title}»? ${CASCADE}`) &&
              act
                .run(async () => {
                  await deleteLesson(id)
                  return true
                })
                .then((ok) => ok && navigate(subject ? `${base}/s/${subject.id}` : base))
            }
          >
            Удалить урок
          </button>
        </More>
      </section>

      {tasks && (
        <Questions
          title="Задания"
          noun="задание"
          items={tasks}
          folder={uploadFolder(scope, 'tasks')}
          onSave={(task, answer) => saveTask({ ...task, lesson_id: id }, answer)}
          onDelete={deleteTask}
          onChanged={reload}
        />
      )}

      {!!tasks?.length && subject && (
        <div className="adm-finish">
          {teacherId && (
            <a className="adm-btn adm-btn--ghost" href={`/lesson/${id}${hasIntro(lesson) ? '/video' : ''}?preview`} target="_blank" rel="noopener">
              Посмотреть как ученик
            </a>
          )}
          <Link className="adm-btn" to={`${base}/s/${subject.id}`}>
            {subject.teacher_id && !subject.published ? 'Готово, к публикации' : 'Готово'}
          </Link>
        </div>
      )}
    </div>
  )
}

// Видео: либо две понятные кнопки, либо само видео. Ссылка сохраняется, только когда она рабочая.
function VideoField({ url, folder, onChange }: { url: string | null; folder: string; onChange: (url: string | null) => void }) {
  const [link, setLink] = useState('')
  const [error, setError] = useState('')
  const [replacing, setReplacing] = useState(false)
  const apply = (next: string) => {
    onChange(next)
    setLink('')
    setError('')
    setReplacing(false)
  }
  const add = () => {
    const next = link.trim()
    if (!youtubeEmbed(next) && !isVideoFile(next)) return setError('Это не похоже на ссылку YouTube. Откройте видео на YouTube, нажмите «Поделиться» и скопируйте ссылку.')
    apply(next)
  }
  const embed = url && youtubeEmbed(url)
  return (
    <div className="adm-field">
      <span className="adm-field__label">Видео</span>
      {url && !replacing ? (
        <>
          {embed ? (
            <iframe className="adm-video" src={embed} title="Видео урока" allow="encrypted-media; picture-in-picture" allowFullScreen />
          ) : isVideoFile(url) ? (
            <video className="adm-video" src={url} controls playsInline />
          ) : (
            <p className="adm-warn">Видео по ссылке {url} может не открыться у учеников. Замените его.</p>
          )}
          <div className="adm-inline">
            <button className="adm-small" onClick={() => setReplacing(true)}>
              Заменить видео
            </button>
            <button className="adm-link adm-link--danger" onClick={() => window.confirm('Убрать видео из урока?') && onChange(null)}>
              Убрать
            </button>
          </div>
        </>
      ) : (
        <>
          <form
            className="adm-inline adm-inline--wrap"
            onSubmit={(e) => {
              e.preventDefault()
              add()
            }}
          >
            <input value={link} onChange={(e) => (setLink(e.target.value), setError(''))} placeholder="Вставьте ссылку на YouTube" aria-label="Ссылка на видео" />
            <button className="adm-btn adm-btn--ghost" disabled={!link.trim()}>
              Добавить
            </button>
            <span className="adm-or">или</span>
            <UploadButton folder={folder} accept="video/mp4" label="Загрузить mp4" onUploaded={apply} />
            {replacing && (
              <button type="button" className="adm-link" onClick={() => setReplacing(false)}>
                Отмена
              </button>
            )}
          </form>
          {error ? <span className="adm-error">{error}</span> : <span className="adm-field__hint">Ученик сначала смотрит видео, потом делает задания. Файл до 50 МБ.</span>}
        </>
      )}
    </div>
  )
}
