import { useCallback, useEffect, useState } from 'react'
import { getStudentsByIds, getWithdrawals, resolveWithdrawal, type Student, type Withdrawal } from '../adminApi'
import { fmtDate, money, phone, useAsync } from '../utils'

const STATUS: Record<Withdrawal['status'], string> = { pending: 'ждёт', approved: 'одобрена', rejected: 'отклонена' }

export default function Withdrawals() {
  const [onlyPending, setOnlyPending] = useState(true)
  const [items, setItems] = useState<Withdrawal[] | null>(null)
  const [people, setPeople] = useState<Map<string, Student>>(new Map())
  const act = useAsync()

  const load = useCallback(() => {
    getWithdrawals(onlyPending)
      .then(async (list) => {
        setItems(list)
        setPeople(await getStudentsByIds(list.map((w) => w.user_id)))
      })
      .catch((e) => act.setError(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onlyPending])
  useEffect(load, [load])

  return (
    <>
      <div className="adm-row">
        <h1 className="adm-title">Заявки на вывод</h1>
        <div className="adm-seg">
          <button className={onlyPending ? 'on' : ''} onClick={() => setOnlyPending(true)}>
            Ждут решения
          </button>
          <button className={onlyPending ? '' : 'on'} onClick={() => setOnlyPending(false)}>
            Все
          </button>
        </div>
      </div>
      <p className="adm-muted">
        «Одобрить» списывает сумму с баланса ученика и записывает операцию в его историю. Сами деньги переводятся вне приложения.
      </p>
      {act.error && <p className="adm-error">{act.error}</p>}
      <table className="adm-table">
        <thead>
          <tr>
            <th>Дата</th>
            <th>Ученик</th>
            <th>Сумма</th>
            <th>Баланс сейчас</th>
            <th>Статус</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {items?.map((w) => {
            const p = people.get(w.user_id)
            return (
              <tr key={w.id}>
                <td>{fmtDate(w.created_at)}</td>
                <td>
                  {p ? `${p.name} ${p.surname}` : '—'}
                  {p && <div className="adm-muted">{phone(p.phone)}</div>}
                </td>
                <td>
                  <b>{money(w.amount)} ₸</b>
                </td>
                <td>{p ? `${money(p.balance)} ₸` : '—'}</td>
                <td>
                  <span className={`adm-chip adm-chip--${w.status}`}>{STATUS[w.status]}</span>
                </td>
                <td className="adm-actions">
                  {w.status === 'pending' && (
                    <>
                      <button
                        className="adm-link"
                        onClick={() =>
                          window.confirm(`Одобрить вывод ${money(w.amount)} ₸? Сумма спишется с баланса ученика.`) &&
                          act.run(() => resolveWithdrawal(w.id, true)).then(load)
                        }
                      >
                        Одобрить
                      </button>
                      <button
                        className="adm-link adm-link--danger"
                        onClick={() => window.confirm('Отклонить заявку?') && act.run(() => resolveWithdrawal(w.id, false)).then(load)}
                      >
                        Отклонить
                      </button>
                    </>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {items?.length === 0 && <p className="adm-muted">{onlyPending ? 'Новых заявок нет.' : 'Заявок пока нет.'}</p>}
    </>
  )
}
