// «Мұғалімнен»: задания и карточки, которые преподаватели опубликовали для класса ученика.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { IconBack, IconCards, IconCheck, IconChevronRight, IconTask } from '../components/icons'
import { getTeacherFeed, type FeedAssignment, type TeacherFeed } from '../lib/teacherTasks'

const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })
const overdue = (iso: string) => new Date(`${iso}T23:59:59`) < new Date()

function assignmentNote(a: FeedAssignment) {
  if (a.completed_at) return `Орындалды: ${a.correct}/${a.total} · +${a.points} ұпай`
  if (!a.due_on) return `${a.tasks} сұрақ`
  return `${a.tasks} сұрақ · ${overdue(a.due_on) ? `мерзімі өтті (${day(a.due_on)})` : `${day(a.due_on)} дейін тапсыру керек`}`
}

export default function TeacherTasks() {
  const navigate = useNavigate()
  const [feed, setFeed] = useState<TeacherFeed | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    getTeacherFeed()
      .then(setFeed)
      .catch(() => setError(true))
  }, [])

  const by = (x: { subject: string | null; teacher: string | null }) => [x.subject, x.teacher].filter(Boolean).join(' · ')

  return (
    <div className="screen">
      <div className="page-head">
        <button className="page-head__back" onClick={() => navigate('/')} aria-label="Артқа">
          <IconBack size={26} />
        </button>
        <h1 className="page-head__title">Мұғалімнен</h1>
      </div>
      {error && <p className="error-text">Тапсырмаларды жүктеу мүмкін болмады</p>}
      {!feed && !error && <div className="loader" />}
      {feed && feed.assignments.length + feed.decks.length === 0 && <p className="muted center">Мұғалімнен тапсырма әзірге жоқ</p>}

      {!!feed?.assignments.length && <h2 className="section-title">Тапсырмалар</h2>}
      <div className="tt-list">
        {feed?.assignments.map((a) => (
          <button key={a.id} className={`tt-item ${a.completed_at ? 'tt-item--done' : ''}`} disabled={!!a.completed_at} onClick={() => navigate(`/assignment/${a.id}`)}>
            <span className="tt-item__ico">{a.completed_at ? <IconCheck size={22} strokeWidth={2.4} /> : <IconTask size={24} />}</span>
            <span className="tt-item__main">
              {by(a) && <small>{by(a)}</small>}
              <b>{a.title}</b>
              {a.description && <span className="tt-item__text">{a.description}</span>}
              <span className={`tt-item__note ${!a.completed_at && a.due_on && overdue(a.due_on) ? 'tt-item__note--late' : ''}`}>{assignmentNote(a)}</span>
            </span>
            {!a.completed_at && <IconChevronRight size={20} />}
          </button>
        ))}
      </div>

      {!!feed?.decks.length && <h2 className="section-title">Карточкалар</h2>}
      <div className="tt-list">
        {feed?.decks.map((d) => (
          <button key={d.id} className="tt-item" onClick={() => navigate(`/deck/${d.id}`)}>
            <span className="tt-item__ico tt-item__ico--cards">
              <IconCards size={24} />
            </span>
            <span className="tt-item__main">
              {by(d) && <small>{by(d)}</small>}
              <b>{d.title}</b>
              {d.description && <span className="tt-item__text">{d.description}</span>}
              <span className="tt-item__note">
                {d.known}/{d.cards} карточка жатталды
              </span>
              <span className="tt-item__bar">
                <i style={{ width: `${(d.known / d.cards) * 100}%` }} />
              </span>
            </span>
            <IconChevronRight size={20} />
          </button>
        ))}
      </div>
    </div>
  )
}
