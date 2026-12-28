import { useCallback, useEffect, useState } from 'react'
import { deleteNotification, findStudentByPhone, getAllNotifications, getStudentsByIds, saveNotification, type AdminNotification, type Student } from '../adminApi'
import { Field, Modal } from '../kit'
import { fmtDate, phone, useAsync, useOpenNew } from '../utils'

export default function NotificationsAdmin() {
  const [items, setItems] = useState<AdminNotification[] | null>(null)
  const [people, setPeople] = useState<Map<string, Student>>(new Map())
  const openNew = useOpenNew()
  const [creating, setCreating] = useState(openNew)
  const act = useAsync()

  const load = useCallback(() => {
    getAllNotifications()
      .then(async (list) => {
        setItems(list)
        setPeople(await getStudentsByIds(list.flatMap((n) => (n.user_id ? [n.user_id] : []))))
      })
      .catch((e) => act.setError(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(load, [load])

  return (
    <>
      <div className="adm-row">
        <h1 className="adm-title">Уведомления</h1>
        <button className="adm-btn" onClick={() => setCreating(true)}>
          + Отправить уведомление
        </button>
      </div>
      <p className="adm-lead">Ученик увидит уведомление под колокольчиком на главной. На телефон оно не приходит.</p>
      {act.error && <p className="adm-error">{act.error}</p>}
      <table className="adm-table">
        <thead>
          <tr>
            <th>Дата</th>
            <th>Кому</th>
            <th>Уведомление</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {items?.map((n) => {
            const p = n.user_id ? people.get(n.user_id) : null
            return (
              <tr key={n.id}>
                <td>{fmtDate(n.created_at)}</td>
                <td>{n.user_id ? (p ? `${p.name} ${p.surname}` : 'один ученик') : <b>Всем</b>}</td>
                <td>
                  <b>{n.kind === 'star' ? '★ ' : 'ⓘ '}{n.title}</b>
                  {n.body && <div className="adm-muted">{n.body}</div>}
                </td>
                <td className="adm-actions">
                  <button
                    className="adm-link adm-link--danger"
                    onClick={() => window.confirm(`Удалить уведомление «${n.title}»?`) && act.run(() => deleteNotification(n.id)).then(load)}
                  >
                    Удалить
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {items?.length === 0 && <p className="adm-muted">Уведомлений пока нет.</p>}
      {creating && <NotificationForm onClose={() => setCreating(false)} onSaved={() => (setCreating(false), load())} />}
    </>
  )
}

function NotificationForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [kind, setKind] = useState<'info' | 'star'>('info')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [toAll, setToAll] = useState(true)
  const [tel, setTel] = useState('')
  const [student, setStudent] = useState<Student | null>(null)
  const { busy, error, setError, run } = useAsync()

  async function lookup() {
    setStudent(null)
    const s = await run(() => findStudentByPhone(tel))
    if (s) setStudent(s)
    else if (s === null) setError('Ученик с таким номером не найден')
  }

  async function send() {
    if (!toAll && !student) return setError('Найдите ученика по номеру телефона')
    const r = await run(() => saveNotification({ kind, title: title.trim(), body: body.trim(), user_id: toAll ? null : student!.id }))
    if (r) onSaved()
  }

  return (
    <Modal
      title="Новое уведомление"
      onClose={onClose}
      footer={
        <>
          {error && <span className="adm-error">{error}</span>}
          <button className="adm-btn" disabled={!title.trim() || busy} onClick={send}>
            Отправить
          </button>
        </>
      }
    >
      <Field label="Кому">
        <div className="adm-inline">
          <label className="adm-radio">
            <input type="radio" checked={toAll} onChange={() => setToAll(true)} /> Всем ученикам
          </label>
          <label className="adm-radio">
            <input type="radio" checked={!toAll} onChange={() => setToAll(false)} /> Одному ученику
          </label>
        </div>
      </Field>
      {!toAll && (
        <Field label="Телефон ученика">
          <div className="adm-inline">
            <input value={tel} onChange={(e) => setTel(e.target.value)} placeholder="+7 700 000 00 00" />
            <button type="button" className="adm-btn adm-btn--ghost" onClick={lookup} disabled={busy}>
              Найти
            </button>
          </div>
          {student && (
            <span className="adm-ok">
              {student.name} {student.surname}, {student.grade} класс, {phone(student.phone)}
            </span>
          )}
        </Field>
      )}
      <Field label="Значок">
        <select value={kind} onChange={(e) => setKind(e.target.value as 'info' | 'star')}>
          <option value="info">ⓘ Информация</option>
          <option value="star">★ Поздравление</option>
        </select>
      </Field>
      <Field label="Заголовок">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Құрметті қолданушылар!" />
      </Field>
      <Field label="Текст (необязательно)">
        <textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} />
      </Field>
    </Modal>
  )
}
