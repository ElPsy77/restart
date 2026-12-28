// Главная админки: что ждёт решения и частые дела. Каждая кнопка ведёт сразу к делу.
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { getStats } from '../adminApi'
import { ICON } from '../icons'
import { lessonsText, plural, tasksText, useLoad } from '../utils'

const ACTIONS: { to: string; icon: ReactNode; title: string; text: string }[] = [
  { to: '/admin/content', icon: ICON.lessons, title: 'Добавить урок', text: 'Выберите предмет, добавьте видео и задания' },
  { to: '/admin/teachers', icon: ICON.teachers, title: 'Назначить преподавателя', text: 'По номеру телефона' },
  { to: '/admin/students', icon: ICON.students, title: 'Найти ученика', text: 'Очки, баланс, начислить бонус' },
  { to: '/admin/news?new', icon: ICON.news, title: 'Написать новость', text: 'Появится в разделе новостей' },
  { to: '/admin/notifications?new', icon: ICON.notifications, title: 'Отправить уведомление', text: 'Всем или одному ученику' },
  { to: '/admin/analytics', icon: ICON.analytics, title: 'Посмотреть статистику', text: 'Кто занимается и какие уроки проходят' },
]

export default function Overview({ pending }: { pending: { reports: number; withdrawals: number } | null }) {
  const { data: stats, error } = useLoad(getStats)
  const waiting = pending && [
    { to: '/admin/withdrawals', n: pending.withdrawals, text: `${plural(pending.withdrawals, 'заявка', 'заявки', 'заявок')} на вывод денег`, action: 'Решить' },
    { to: '/admin/reports', n: pending.reports, text: `${plural(pending.reports, 'жалоба', 'жалобы', 'жалоб')} на ошибки в заданиях`, action: 'Проверить' },
  ].filter((w) => w.n > 0)

  return (
    <>
      <h1 className="adm-title">Что нужно сделать?</h1>
      {error && <p className="adm-error">{error}</p>}
      {waiting && waiting.length > 0 && (
        <ul className="adm-waiting">
          {waiting.map((w) => (
            <li key={w.to}>
              <span>
                Ждут вас: <b>{w.text}</b>
              </span>
              <Link className="adm-btn" to={w.to}>
                {w.action}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="adm-actions-grid">
        {ACTIONS.map((a) => (
          <Link key={a.to} to={a.to} className="adm-action">
            {a.icon}
            <b>{a.title}</b>
            <small>{a.text}</small>
          </Link>
        ))}
      </div>
      {stats && (
        <p className="adm-muted">
          Сейчас в приложении {plural(stats.students, 'ученик', 'ученика', 'учеников')}, {lessonsText(stats.lessons)} и {tasksText(stats.tasks)}.
        </p>
      )}
    </>
  )
}
