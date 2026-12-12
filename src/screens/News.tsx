import { useEffect, useState } from 'react'
import { Navbar } from '../components/ui'
import { getNews } from '../lib/api'
import type { NewsItem } from '../lib/types'

const MONTHS = ['Қаңтар', 'Ақпан', 'Наурыз', 'Сәуір', 'Мамыр', 'Маусым', 'Шілде', 'Тамыз', 'Қыркүйек', 'Қазан', 'Қараша', 'Желтоқсан']

function dateParts(iso: string) {
  const d = new Date(iso)
  const time = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
  return { day: `${d.getDate()} ${MONTHS[d.getMonth()]}`, time }
}

export default function News() {
  const [items, setItems] = useState<NewsItem[] | null>(null)
  const [error, setError] = useState(false)
  const [open, setOpen] = useState<number | null>(null)

  useEffect(() => {
    getNews()
      .then(setItems)
      .catch(() => setError(true))
  }, [])

  return (
    <>
      <div className="screen screen--tabs">
        <h1 className="title">Жаңалықтар</h1>
        {error && <p className="error-text">Жаңалықтарды жүктеу мүмкін болмады</p>}
        {!items && !error && <div className="loader" />}
        {items?.length === 0 && <p className="muted center">Әзірге жаңалық жоқ</p>}
        <div className="news">
          {items?.map((n) => {
            const { day, time } = dateParts(n.published_at)
            const expanded = open === n.id
            return (
              <article key={n.id} className={`news-card news-card--${n.color}`}>
                <button className="news-card__head" onClick={() => setOpen(expanded ? null : n.id)} aria-expanded={expanded}>
                  <span className="news-card__cat">
                    <i />
                    {n.category}
                  </span>
                  <span className="news-card__date">
                    {day}
                    <small>{time}</small>
                  </span>
                  <span className="news-card__title">{n.title}</span>
                </button>
                <hr className="news-card__line" />
                {expanded && (
                  <div className="news-card__body">
                    {n.body.split('\n').map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                    {n.image_url && <img src={n.image_url} alt="" />}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      </div>
      <Navbar />
    </>
  )
}
