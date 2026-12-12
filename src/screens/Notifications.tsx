import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { IconBack } from '../components/icons'
import infoIcon from '../assets/icons/note-info.svg'
import starIcon from '../assets/icons/note-star.svg'
import { getNotifications, markNotificationsRead } from '../lib/api'
import type { AppNotification } from '../lib/types'

function when(iso: string) {
  const d = new Date(iso)
  const time = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
  return d.toDateString() === new Date().toDateString() ? `Бүгін, ${time}` : d.toLocaleDateString('ru-RU')
}

export default function Notifications() {
  const navigate = useNavigate()
  const [items, setItems] = useState<AppNotification[] | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    getNotifications()
      .then((list) => {
        setItems(list)
        // открыли список — всё прочитано (значок на колокольчике исчезнет)
        if (list.some((n) => !n.read)) markNotificationsRead().catch(() => {})
      })
      .catch(() => setError(true))
  }, [])

  return (
    <div className="screen">
      <div className="page-head">
        <button className="page-head__back" onClick={() => navigate(-1)} aria-label="Артқа">
          <IconBack size={26} />
        </button>
        <h1 className="page-head__title">Хабарламалар</h1>
      </div>
      {error && <p className="error-text">Хабарламаларды жүктеу мүмкін болмады</p>}
      {!items && !error && <div className="loader" />}
      {items?.length === 0 && <p className="muted center">Жаңа хабарлама жоқ</p>}
      <div className="notes">
        {items?.map((n) => (
          <div key={n.id} className={`note ${n.read ? '' : 'note--new'}`}>
            <span className={`note__ico note__ico--${n.kind}`}>
              <img src={n.kind === 'star' ? starIcon : infoIcon} alt="" width={22} height={22} />
            </span>
            <div>
              <p className="note__title">{n.title}</p>
              {n.body && <p className="note__body">{n.body}</p>}
              <p className="note__time">{when(n.created_at)}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
