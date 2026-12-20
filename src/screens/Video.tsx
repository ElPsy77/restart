import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Oyu } from '../components/ui'
import { IconCheck, IconClose } from '../components/icons'
import docIcon from '../assets/icons/file-doc.svg'
import imageIcon from '../assets/icons/file-image.svg'
import { getLesson, getLessonProgress, markVideoWatched, type LessonWithChapter } from '../lib/api'
import type { Material } from '../lib/types'

// подпись на плитке материала: расширение файла из ссылки (PDF, JPG, PNG, SVG...)
function ext(m: Material) {
  const e = m.url.split('?')[0].split('.').pop() ?? ''
  return /^[a-z0-9]{2,4}$/i.test(e) ? e.toUpperCase() : m.type === 'pdf' ? 'PDF' : 'IMG'
}

function youtubeId(url: string) {
  const m = url.match(/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/)
  return m?.[1]
}

export default function Video() {
  const { id } = useParams()
  const lessonId = Number(id)
  const navigate = useNavigate()
  const [lesson, setLesson] = useState<LessonWithChapter | null>(null)
  const [watched, setWatched] = useState(false)
  const [viewer, setViewer] = useState<Material | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    getLesson(lessonId).then(setLesson).catch(() => {})
    getLessonProgress(lessonId)
      .then((p) => setWatched(!!p?.video_watched))
      .catch(() => {})
  }, [lessonId])

  async function done() {
    setBusy(true)
    try {
      await markVideoWatched(lessonId)
      navigate(`/lesson/${lessonId}`, { replace: true })
    } finally {
      setBusy(false)
    }
  }

  const yt = lesson?.video_url ? youtubeId(lesson.video_url) : undefined
  const materials = lesson?.materials ?? []
  const heading = lesson?.chapters ? `Тарау ${lesson.chapters.number}, Тақырып ${lesson.chapters.topic_number}` : '...'

  return (
    <div className="screen">
      <div className="task-head">
        <button className="task-head__close" onClick={() => navigate('/')} aria-label="Жабу">
          <IconClose size={28} />
        </button>
        <span className="task-head__title">Видеосабақ</span>
        {watched && (
          <span className="video-badge">
            <IconCheck size={14} strokeWidth={3} /> Оқылды
          </span>
        )}
      </div>

      <h1 className="video-title">{heading}</h1>
      {lesson && (
        <p className="video-sub">
          Сабақ {lesson.number}: {lesson.title}
        </p>
      )}

      {yt ? (
        <div className="video">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${yt}`}
            title="Видеосабақ"
            allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : lesson?.video_url ? (
        <div className="video">
          <video src={lesson.video_url} controls playsInline />
        </div>
      ) : (
        // у урока нет видео: без заглушки «скоро», сразу предлагаем материалы или задания
        lesson && materials.length === 0 && <p className="hint">Бұл сабақта бейне жоқ. Тапсырмаларға өте беріңіз!</p>
      )}

      {materials.length > 0 && (
        <div className="materials">
          {materials.map((m) =>
            m.type === 'image' ? (
              <button key={m.url} className="material material--image" onClick={() => setViewer(m)}>
                <img src={imageIcon} alt="" width={28} height={28} />
                <span className="material__ext">{ext(m)}</span>
                <span className="material__name">{m.title}</span>
                {m.size && <small>{m.size}</small>}
              </button>
            ) : (
              <a key={m.url} className="material material--pdf" href={m.url} target="_blank" rel="noopener noreferrer">
                <img src={docIcon} alt="" width={28} height={28} />
                <span className="material__ext">{ext(m)}</span>
                <span className="material__name">{m.title}</span>
                {m.size && <small>{m.size}</small>}
              </a>
            ),
          )}
        </div>
      )}

      <div className="spacer" />
      <div className="video-actions">
        <button className="btn btn--primary btn--oyu" disabled={busy || !lesson} onClick={done}>
          <Oyu variant="faint" />
          <span>Тестке өту</span>
        </button>
        <button className="sheet__link" onClick={() => navigate('/')}>
          Артқа қайту
        </button>
      </div>

      {viewer && (
        <div className="viewer" role="dialog" aria-modal="true" onClick={() => setViewer(null)}>
          <button className="viewer__close" aria-label="Жабу">
            <IconClose size={28} />
          </button>
          <img src={viewer.url} alt={viewer.title} />
        </div>
      )}
    </div>
  )
}
