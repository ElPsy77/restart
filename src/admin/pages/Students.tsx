import { useEffect, useState } from 'react'
import { creditStudent, getStudents, type Student } from '../adminApi'
import { Field, Modal } from '../kit'
import { fmtDate, money, phone, useAsync } from '../utils'

export default function Students() {
  const [search, setSearch] = useState('')
  const [items, setItems] = useState<Student[] | null>(null)
  const [bonus, setBonus] = useState<Student | null>(null)
  const act = useAsync()

  // поиск с небольшой задержкой, чтобы не отправлять запрос на каждую букву
  useEffect(() => {
    const t = setTimeout(() => {
      getStudents(search)
        .then(setItems)
        .catch((e) => act.setError(e.message))
    }, 250)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  return (
    <>
      <div className="adm-row">
        <h1 className="adm-title">Ученики</h1>
        <input className="adm-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Поиск по имени или телефону" />
      </div>
      {act.error && <p className="adm-error">{act.error}</p>}
      <table className="adm-table">
        <thead>
          <tr>
            <th>Ученик</th>
            <th>Класс</th>
            <th>Очки</th>
            <th>Дней подряд</th>
            <th>Монеты (тиын)</th>
            <th>Баланс</th>
            <th>Регистрация</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {items?.map((s) => (
            <tr key={s.id}>
              <td>
                {s.name} {s.surname}
                {s.premium_until && new Date(s.premium_until) > new Date() && (
                  <span className="adm-chip adm-chip--yellow adm-chip--inline" title={`до ${fmtDate(s.premium_until)}`}>
                    Premium
                  </span>
                )}
                <div className="adm-muted">{phone(s.phone)}</div>
              </td>
              <td>{s.grade}</td>
              <td>{s.points}</td>
              <td>{s.streak}</td>
              <td>{s.coins}</td>
              <td>{money(s.balance)} ₸</td>
              <td className="adm-muted">{fmtDate(s.created_at)}</td>
              <td className="adm-actions">
                <button className="adm-link" onClick={() => setBonus(s)}>
                  Начислить бонус
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {items?.length === 0 && <p className="adm-muted">Никого не нашлось.</p>}
      {items?.length === 200 && <p className="adm-muted">Показаны последние 200 — уточните поиск.</p>}
      {bonus && (
        <BonusForm
          student={bonus}
          onClose={() => setBonus(null)}
          onSaved={() => {
            setBonus(null)
            getStudents(search).then(setItems)
          }}
        />
      )}
    </>
  )
}

function BonusForm({ student, onClose, onSaved }: { student: Student; onClose: () => void; onSaved: () => void }) {
  const [amount, setAmount] = useState('')
  const [title, setTitle] = useState('Апталық кэшбек')
  const { busy, error, run } = useAsync()
  const value = Number(amount.replace(',', '.'))
  return (
    <Modal
      title={`Бонус: ${student.name} ${student.surname}`}
      onClose={onClose}
      footer={
        <>
          {error && <span className="adm-error">{error}</span>}
          <button
            className="adm-btn"
            disabled={!(value > 0) || busy}
            onClick={() =>
              window.confirm(`Начислить ${money(value)} ₸ ученику ${student.name} ${student.surname}?`) &&
              run(async () => {
                await creditStudent(student.id, value, title)
                return true
              }).then((ok) => ok && onSaved())
            }
          >
            Начислить
          </button>
        </>
      }
    >
      <p className="adm-muted">Сейчас на балансе {money(student.balance)} ₸. Начисление появится в истории баланса ученика.</p>
      <Field label="Сумма, ₸">
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="500" />
      </Field>
      <Field label="Подпись в истории">
        <input value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
    </Modal>
  )
}
