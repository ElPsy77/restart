import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { deleteReport, getReports, getStudentsByIds, setReportResolved, type Report, type Student } from '../adminApi'
import { fmtDate, phone, useAsync } from '../utils'

export default function Reports() {
  const [onlyOpen, setOnlyOpen] = useState(true)
  const [items, setItems] = useState<Report[] | null>(null)
  const [people, setPeople] = useState<Map<string, Student>>(new Map())
  const act = useAsync()

  const load = useCallback(() => {
    getReports(onlyOpen)
      .then(async (list) => {
        setItems(list)
        setPeople(await getStudentsByIds(list.map((r) => r.user_id)))
      })
      .catch((e) => act.setError(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onlyOpen])
  useEffect(load, [load])

  return (
    <>
      <div className="adm-row">
        <h1 className="adm-title">Жалобы на задания</h1>
        <div className="adm-seg">
          <button className={onlyOpen ? 'on' : ''} onClick={() => setOnlyOpen(true)}>
            Новые
          </button>
          <button className={onlyOpen ? '' : 'on'} onClick={() => setOnlyOpen(false)}>
            Все
          </button>
        </div>
      </div>
      <p className="adm-lead">Ученики пишут сюда, если нашли ошибку в задании. Откройте задание, исправьте его и нажмите «Исправлено».</p>
      {act.error && <p className="adm-error">{act.error}</p>}
      <table className="adm-table">
        <thead>
          <tr>
            <th>Дата</th>
            <th>Задание</th>
            <th>Сообщение</th>
            <th>Ученик</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {items?.map((r) => {
            const p = people.get(r.user_id)
            return (
              <tr key={r.id} className={r.resolved_at ? 'adm-done' : ''}>
                <td>{fmtDate(r.created_at)}</td>
                <td>
                  {r.tasks ? (
                    <Link to={`/admin/content/l/${r.tasks.lesson_id}`}>
                      {r.tasks.prompt}
                      {r.tasks.question && <div className="adm-muted">{r.tasks.question}</div>}
                    </Link>
                  ) : (
                    <span className="adm-muted">общее / задание удалено</span>
                  )}
                </td>
                <td>{r.message}</td>
                <td className="adm-muted">{p ? `${p.name} ${p.surname}, ${phone(p.phone)}` : '—'}</td>
                <td className="adm-actions">
                  <button className="adm-link" onClick={() => act.run(() => setReportResolved(r.id, !r.resolved_at)).then(load)}>
                    {r.resolved_at ? 'Вернуть в новые' : 'Исправлено'}
                  </button>
                  <button
                    className="adm-link adm-link--danger"
                    onClick={() => window.confirm('Удалить сообщение?') && act.run(() => deleteReport(r.id)).then(load)}
                  >
                    Удалить
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {items?.length === 0 && <p className="adm-muted">{onlyOpen ? 'Новых жалоб нет.' : 'Жалоб пока нет.'}</p>}
    </>
  )
}
