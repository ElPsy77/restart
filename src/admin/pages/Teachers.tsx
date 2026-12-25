// Преподаватели: кому открыта панель /teacher. Человек сначала регистрируется в приложении сам.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { addTeacher, findStudentByPhone, getTeachers, removeTeacher } from '../adminApi'
import { fmtDate, phone, useAsync, useLoad } from '../utils'

export default function Teachers() {
  const { data: items, error, reload } = useLoad(getTeachers)
  const [number, setNumber] = useState('')
  const act = useAsync()
  const digits = number.replace(/\D/g, '')

  async function add() {
    const added = await act.run(async () => {
      const person = await findStudentByPhone(digits)
      if (!person) throw new Error('С таким номером никто не зарегистрирован. Попросите преподавателя сначала зарегистрироваться в приложении.')
      await addTeacher(person.id)
      return true
    })
    if (!added) return
    setNumber('')
    reload()
  }

  return (
    <>
      <div className="adm-row">
        <h1 className="adm-title">Преподаватели</h1>
        <Link to="/teacher" className="adm-btn adm-btn--ghost">
          Открыть панель преподавателя
        </Link>
      </div>
      <p className="adm-muted adm-lead">
        Преподаватель создаёт задания и карточки для учеников и видит, кто их сдал. К урокам, балансам и заявкам на вывод у него доступа нет.
        Он входит в приложение со своим номером и открывает панель в профиле или по адресу /teacher.
      </p>
      <form
        className="adm-panel adm-inline"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <input
          className="adm-search"
          inputMode="tel"
          value={number}
          onChange={(e) => setNumber(e.target.value)}
          placeholder="+7 700 000 00 00"
          aria-label="Телефон преподавателя"
        />
        <button className="adm-btn" disabled={digits.length < 10 || act.busy}>
          Назначить преподавателем
        </button>
      </form>
      {(error || act.error) && <p className="adm-error">{error || act.error}</p>}
      <table className="adm-table">
        <thead>
          <tr>
            <th>Преподаватель</th>
            <th>Назначен</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {items?.map((t) => (
            <tr key={t.user_id}>
              <td>
                {t.profile ? `${t.profile.name} ${t.profile.surname}` : 'Без профиля'}
                {t.profile && <div className="adm-muted">{phone(t.profile.phone)}</div>}
              </td>
              <td className="adm-muted">{fmtDate(t.created_at)}</td>
              <td className="adm-actions">
                <button
                  className="adm-link adm-link--danger"
                  disabled={act.busy}
                  onClick={() =>
                    window.confirm(`Убрать доступ: ${t.profile?.name ?? ''} ${t.profile?.surname ?? ''}? Опубликованные задания и карточки останутся у учеников.`) &&
                    act.run(() => removeTeacher(t.user_id)).then(reload)
                  }
                >
                  Убрать доступ
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {items?.length === 0 && <p className="adm-muted">Преподавателей пока нет. Администратор может создавать задания и сам.</p>}
    </>
  )
}
