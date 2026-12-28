import { useCallback, useEffect, useState } from 'react'
import { deleteNews, getAllNews, saveNews } from '../adminApi'
import { Field, Modal, More, UploadButton } from '../kit'
import { fmtDate, useAsync, useOpenNew } from '../utils'
import type { NewsItem } from '../../lib/types'

type Draft = Omit<NewsItem, 'id'> & { id?: number }
const blank = (): Draft => ({ category: 'ОҚИҒАЛАР', color: 'yellow', title: '', body: '', image_url: null, published_at: new Date().toISOString() })
const CATEGORIES = ['ЖЕТІСТІКТЕР', 'ОҚИҒАЛАР', 'ХАБАРЛАНДЫРУ']
const COLORS = { blue: 'Синий', yellow: 'Жёлтый', green: 'Зелёный', purple: 'Фиолетовый' } as const

// datetime-local ↔ ISO в местном времени
const toLocal = (iso: string) => {
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export default function NewsAdmin() {
  const [items, setItems] = useState<NewsItem[] | null>(null)
  const openNew = useOpenNew()
  const [edit, setEdit] = useState<Draft | null>(() => (openNew ? blank() : null))
  const [now] = useState(() => Date.now()) // для пометки «запланирована»
  const act = useAsync()

  const load = useCallback(() => {
    getAllNews()
      .then(setItems)
      .catch((e) => act.setError(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(load, [load])

  return (
    <>
      <div className="adm-row">
        <h1 className="adm-title">Новости</h1>
        <button className="adm-btn" onClick={() => setEdit(blank())}>
          + Написать новость
        </button>
      </div>
      {act.error && <p className="adm-error">{act.error}</p>}
      <table className="adm-table">
        <thead>
          <tr>
            <th>Дата</th>
            <th>Новость</th>
            <th>Категория</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {items?.map((n) => (
            <tr key={n.id}>
              <td>
                {fmtDate(n.published_at)}
                {new Date(n.published_at).getTime() > now && <div className="adm-warn">запланирована</div>}
              </td>
              <td>
                <b>{n.title}</b>
                <div className="adm-muted adm-clamp">{n.body}</div>
              </td>
              <td>
                <span className={`adm-chip adm-chip--${n.color}`}>{n.category}</span>
              </td>
              <td className="adm-actions">
                <button className="adm-link" onClick={() => setEdit(n)}>
                  Изменить
                </button>
                <button
                  className="adm-link adm-link--danger"
                  onClick={() => window.confirm(`Удалить новость «${n.title}»?`) && act.run(() => deleteNews(n.id)).then(load)}
                >
                  Удалить
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {items?.length === 0 && <p className="adm-muted">Новостей пока нет.</p>}
      {edit && <NewsForm value={edit} onClose={() => setEdit(null)} onSaved={() => (setEdit(null), load())} />}
    </>
  )
}

function NewsForm({ value, onClose, onSaved }: { value: Draft; onClose: () => void; onSaved: () => void }) {
  const [n, setN] = useState(value)
  const { busy, error, run } = useAsync()
  const set = (patch: Partial<Draft>) => setN({ ...n, ...patch })
  return (
    <Modal
      wide
      title={value.id ? 'Новость' : 'Новая новость'}
      onClose={onClose}
      footer={
        <>
          {error && <span className="adm-error">{error}</span>}
          <button className="adm-btn" disabled={!n.title.trim() || busy} onClick={() => run(() => saveNews(n)).then((r) => r && onSaved())}>
            {value.id ? 'Сохранить' : 'Опубликовать'}
          </button>
        </>
      }
    >
      <Field label="Заголовок">
        <input value={n.title} onChange={(e) => set({ title: e.target.value })} />
      </Field>
      <Field label="Текст" hint="Пустая строка — новый абзац">
        <textarea rows={6} value={n.body} onChange={(e) => set({ body: e.target.value })} />
      </Field>
      <Field label="Картинка (необязательно)">
        <div className="adm-inline">
          <input value={n.image_url ?? ''} onChange={(e) => set({ image_url: e.target.value.trim() || null })} placeholder="https://…" />
          <UploadButton folder="news" accept="image/*" label="Загрузить" onUploaded={(url) => set({ image_url: url })} />
        </div>
      </Field>
      {n.image_url && <img className="adm-preview" src={n.image_url} alt="" />}
      <More>
        <div className="adm-grid3">
          <Field label="Категория">
            <input list="news-categories" value={n.category} onChange={(e) => set({ category: e.target.value.toUpperCase() })} />
            <datalist id="news-categories">
              {CATEGORIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
          <Field label="Цвет">
            <select value={n.color} onChange={(e) => set({ color: e.target.value as Draft['color'] })}>
              {Object.entries(COLORS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Дата публикации" hint="В будущем — новость появится в этот момент">
            <input type="datetime-local" value={toLocal(n.published_at)} onChange={(e) => e.target.value && set({ published_at: new Date(e.target.value).toISOString() })} />
          </Field>
        </div>
      </More>
    </Modal>
  )
}
