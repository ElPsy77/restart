import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Oyu } from '../components/ui'
import { IconClose, IconPlay } from '../components/icons'
import { markVideoWatched } from '../lib/api'
import { supabase } from '../lib/supabase'
import { useEffect } from 'react'
import type { Lesson } from '../lib/types'

function youtubeId(url: string) {
  const m = url.match(/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/)
  return m?.[1]
}

export default function Video() {
  const { id } = useParams()
  const lessonId = Number(id)
  const navigate = useNavigate()
  const [lesson, setLesson] = useState<Lesson | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    supabase
      .from('lessons')
      .select('*')
      .eq('id', lessonId)
      .single()
      .then(({ data }) => setLesson(data as Lesson))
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

  return (
    <div className="screen">
      <div className="task-head">
        <button className="task-head__close" onClick={() => navigate('/')} aria-label="Жабу">
          <IconClose size={28} />
        </button>
        <span className="task-head__title">Видеосабақ</span>
      </div>

      <h1 className="task-prompt">{lesson ? `Сабақ ${lesson.number}: ${lesson.title}` : '...'}</h1>

      <div className="video">
        {yt ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${yt}`}
            title="Видеосабақ"
            allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        ) : lesson?.video_url ? (
          <video src={lesson.video_url} controls playsInline />
        ) : (
          <div className="video__empty">
            <Oyu variant="white" />
            <span className="video__play">
              <IconPlay size={36} />
            </span>
            <p>Бейне жақында қосылады</p>
          </div>
        )}
      </div>

      <div className="spacer" />
      <button className="btn btn--primary btn--oyu" disabled={busy || !lesson} onClick={done}>
        <Oyu variant="faint" />
        <span>Тапсырмаларға өту</span>
      </button>
    </div>
  )
}
