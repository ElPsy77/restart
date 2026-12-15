import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getStats } from '../adminApi'

type Stats = Awaited<ReturnType<typeof getStats>>

export default function Overview() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getStats()
      .then(setStats)
      .catch((e) => setError(e.message))
  }, [])

  const cards = [
    { label: 'Учеников', value: stats?.students, to: '/admin/students' },
    { label: 'Уроков', value: stats?.lessons, to: '/admin/content' },
    { label: 'Заданий', value: stats?.tasks, to: '/admin/content' },
    { label: 'Открытых сообщений об ошибках', value: stats?.reports, to: '/admin/reports', alert: true },
    { label: 'Заявок на вывод ждут решения', value: stats?.withdrawals, to: '/admin/withdrawals', alert: true },
  ]

  return (
    <>
      <h1 className="adm-title">Обзор</h1>
      {error && <p className="adm-error">{error}</p>}
      <div className="adm-cards">
        {cards.map((c) => (
          <Link key={c.label} to={c.to} className={`adm-card ${c.alert && c.value ? 'adm-card--alert' : ''}`}>
            <b>{c.value ?? '…'}</b>
            <span>{c.label}</span>
          </Link>
        ))}
      </div>
      <div className="adm-help">
        <h2>Как добавить урок</h2>
        <ol>
          <li>«Уроки и задания» → предмет → раздел (тарау) → «Добавить урок».</li>
          <li>В уроке укажите ссылку на видео (YouTube или mp4) и при необходимости загрузите материалы: PDF и картинки.</li>
          <li>Добавьте задания. Правильные ответы хранятся отдельно, ученики их не видят до проверки.</li>
        </ol>
        <p>Изменения сразу видны в приложении и на сайте — пересобирать ничего не нужно.</p>
      </div>
    </>
  )
}
