// Карточки: нажал — перевернул, потом «Білемін» или «Қайталау керек». Сначала идут те, что ещё не выучены.
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { IconCheck, IconClose, IconReload } from '../components/icons'
import { Oyu } from '../components/ui'
import { useAuth } from '../lib/auth'
import { getStudyDeck, markCard, type StudyCard } from '../lib/teacherTasks'

export default function Cards() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { session } = useAuth()
  const uid = session?.user.id
  const [title, setTitle] = useState('')
  const [cards, setCards] = useState<StudyCard[] | null>(null)
  // очередь этого прохода: id карточек
  const [queue, setQueue] = useState<number[]>([])
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [error, setError] = useState('')
  const [markError, setMarkError] = useState(false)

  const start = useCallback((list: StudyCard[], all = false) => {
    const rest = list.filter((c) => !c.known)
    setQueue((all || rest.length === 0 ? list : rest).map((c) => c.id))
    setIndex(0)
    setFlipped(false)
  }, [])

  useEffect(() => {
    if (!uid) return
    getStudyDeck(id, uid)
      .then((deck) => {
        setTitle(deck.title)
        setCards(deck.cards)
        start(deck.cards)
        if (deck.cards.length === 0) setError('Бұл жинақта карточка жоқ')
      })
      .catch(() => setError('Карточкаларды жүктеу мүмкін болмады'))
  }, [id, uid, start])

  const close = () => navigate('/tasks')

  if (error) {
    return (
      <div className="screen">
        <p className="hint">{error}</p>
        <div className="spacer" />
        <button className="btn btn--primary" onClick={close}>
          Артқа қайту
        </button>
      </div>
    )
  }
  if (!cards || queue.length === 0) return <div className="screen"><div className="loader" /></div>

  const known = cards.filter((c) => c.known).length

  if (index >= queue.length) {
    const left = cards.length - known
    return (
      <div className="screen cards-end">
        <div className="spacer" />
        <p className="cards-end__sum">
          {known}/{cards.length}
        </p>
        <h1 className="title">{left === 0 ? 'Жарайсың! Бәрін білесің' : 'Жақсы! Тағы бір қайталап көр'}</h1>
        <p className="subtitle">{left === 0 ? 'Барлық карточка жатталды' : `Қайталау керек: ${left} карточка`}</p>
        <div className="spacer" />
        {left > 0 && (
          <button className="btn btn--primary btn--oyu" onClick={() => start(cards)}>
            <Oyu variant="faint" />
            <span>Қайталау</span>
          </button>
        )}
        <button className="sheet__link" onClick={() => start(cards, true)}>
          Барлығын басынан бастау
        </button>
        <button className={left > 0 ? 'sheet__link' : 'btn btn--primary'} onClick={close}>
          Артқа қайту
        </button>
      </div>
    )
  }

  const card = cards.find((c) => c.id === queue[index])!

  // отметку сохраняем в фоне: листать можно не дожидаясь ответа
  function mark(value: boolean) {
    setCards(cards!.map((c) => (c.id === card.id ? { ...c, known: value } : c)))
    setIndex(index + 1)
    setFlipped(false)
    markCard(card.id, value)
      .then(() => setMarkError(false))
      .catch(() => setMarkError(true))
  }

  return (
    <div className="screen task cards">
      <div className="task-head">
        <button className="task-head__close" onClick={close} aria-label="Жабу">
          <IconClose size={28} />
        </button>
        <div className="task-head__bar">
          <span style={{ width: `${Math.max((index / queue.length) * 100, 5)}%` }} />
        </div>
        <span className="cards__count">
          {index + 1}/{queue.length}
        </span>
      </div>
      <p className="task-kicker">{title}</p>

      <button key={card.id} className={`flip ${flipped ? 'flip--on' : ''}`} onClick={() => setFlipped(!flipped)} aria-live="polite">
        <span className="flip__inner">
          <span className="flip__side" aria-hidden={flipped}>
            <span className={`flip__text ${card.front.length > 60 ? 'flip__text--long' : ''}`}>{card.front}</span>
            <small>Жауабын көру үшін басыңыз</small>
          </span>
          <span className="flip__side flip__side--back" aria-hidden={!flipped}>
            <span className={`flip__text ${card.back.length > 60 ? 'flip__text--long' : ''}`}>{card.back}</span>
            <small>Жауабы</small>
          </span>
        </span>
      </button>

      <div className="spacer" />
      {markError && <p className="error-text">Байланыс қатесі. Белгі сақталмады.</p>}
      <div className="cards__actions">
        {flipped ? (
          <>
            <button className="btn btn--none-case cards__again" onClick={() => mark(false)}>
              <IconReload size={18} /> Қайталау керек
            </button>
            <button className="btn btn--none-case cards__know" onClick={() => mark(true)}>
              <IconCheck size={20} strokeWidth={2.6} /> Білемін
            </button>
          </>
        ) : (
          <button className="btn btn--primary btn--oyu" onClick={() => setFlipped(true)}>
            <Oyu variant="faint" />
            <span>Жауабын көру</span>
          </button>
        )}
      </div>
    </div>
  )
}
