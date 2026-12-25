// Карточки преподавателя: список наборов и страница набора (карточки «вопрос — ответ», кто учит).
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Crumbs, Modal } from '../admin/kit'
import { fmtDate, useAsync, useLoad } from '../admin/utils'
import { MetaFields, Status, type Meta } from './parts'
import { deleteDeck, getCards, getDeck, getDeckReport, gradeText, listDecks, saveCards, saveDeck, type CardDraft, type Deck, type Me } from './teacherApi'

export function DecksPage({ me }: { me: Me }) {
  const { data: items, error, reload } = useLoad(useCallback(() => listDecks(me), [me]))
  const [draft, setDraft] = useState<Meta | null>(null)
  const act = useAsync()
  const navigate = useNavigate()

  return (
    <>
      <div className="adm-row">
        <h1 className="adm-title">Карточки</h1>
        <button className="adm-btn" onClick={() => setDraft({ title: '', description: '', subject_id: null, grade: null })}>
          + Новый набор
        </button>
      </div>
      {(error || act.error) && <p className="adm-error">{error || act.error}</p>}
      {!items && !error && <p className="adm-muted">Загрузка…</p>}
      {items && items.length > 0 && (
        <table className="adm-table">
          <thead>
            <tr>
              <th>Набор</th>
              <th>Для кого</th>
              <th>Карточек</th>
              <th>Статус</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map((d) => (
              <tr key={d.id}>
                <td>
                  <Link to={`/teacher/cards/${d.id}`}>{d.title}</Link>
                  <div className="adm-muted">{[d.subject, d.author].filter(Boolean).join(' · ')}</div>
                </td>
                <td>{gradeText(d.grade)}</td>
                <td>{d.cards[0]?.count ?? 0}</td>
                <td>
                  <Status published={d.published} />
                </td>
                <td className="adm-actions">
                  <button
                    className="adm-link adm-link--danger"
                    onClick={() =>
                      window.confirm(`Удалить набор «${d.title}»? Вместе с ним удалятся карточки и отметки учеников.`) &&
                      act.run(() => deleteDeck(d.id)).then(reload)
                    }
                  >
                    Удалить
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {items?.length === 0 && (
        <div className="adm-help">
          <h2>Как сделать карточки</h2>
          <ol>
            <li>Нажмите «+ Новый набор», выберите предмет и класс.</li>
            <li>Заполните карточки: на лицевой стороне вопрос или слово, на обороте ответ.</li>
            <li>Нажмите «Опубликовать». Ученик листает карточки и отмечает, что уже знает, а что нужно повторить.</li>
          </ol>
        </div>
      )}
      {draft && (
        <Modal
          title="Новый набор карточек"
          onClose={() => setDraft(null)}
          footer={
            <>
              {act.error && <span className="adm-error">{act.error}</span>}
              <button
                className="adm-btn"
                disabled={!draft.title.trim() || act.busy}
                onClick={() => act.run(() => saveDeck({ ...draft, title: draft.title.trim() })).then((d) => d && navigate(`/teacher/cards/${d.id}`))}
              >
                Создать и добавить карточки
              </button>
            </>
          }
        >
          <MetaFields value={draft} onChange={(p) => setDraft({ ...draft, ...p })} placeholder="Fruits: жаңа сөздер" />
        </Modal>
      )}
    </>
  )
}

type Row = CardDraft & { key: number }

export function DeckPage() {
  const id = Number(useParams().id)
  const [item, setItem] = useState<Deck | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [removed, setRemoved] = useState<number[]>([])
  const [dirty, setDirty] = useState(false)
  const [saved, setSaved] = useState(false)
  const nextKey = useRef(1)
  const { data: report, error: reportError } = useLoad(useCallback(() => getDeckReport(id), [id]))
  const act = useAsync()
  const { setError } = act

  const row = (c: CardDraft): Row => ({ ...c, key: nextKey.current++ })
  const blank = () => row({ front: '', back: '' })

  const showCards = (cards: CardDraft[]) => {
    setRows(cards.length ? cards.map(row) : [blank(), blank(), blank()])
    setRemoved([])
  }

  useEffect(() => {
    Promise.all([getDeck(id), getCards(id)])
      .then(([deck, cards]) => {
        setItem(deck)
        showCards(cards)
      })
      .catch(() => setError('Набор не найден'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  // несохранённые карточки не должны пропасть при закрытии вкладки
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  if (!item) return act.error ? <p className="adm-error">{act.error}</p> : <p className="adm-muted">Загрузка…</p>

  const filled = rows.filter((c) => c.front.trim() && c.back.trim())
  const half = rows.some((c) => !c.front.trim() !== !c.back.trim())

  const touch = () => {
    setDirty(true)
    setSaved(false)
  }
  const setCard = (key: number, patch: Partial<CardDraft>) => {
    setRows(rows.map((c) => (c.key === key ? { ...c, ...patch } : c)))
    touch()
  }
  const drop = (c: Row) => {
    if (c.id) setRemoved([...removed, c.id])
    setRows(rows.filter((x) => x.key !== c.key))
    touch()
  }

  // сохраняются описание и карточки вместе: одна кнопка на всю страницу
  async function store(patch: Partial<Deck> = {}) {
    if (half) return act.setError('У каждой карточки заполните обе стороны')
    // стёрли обе стороны сохранённой карточки — значит, её удалили
    const cleared = rows.filter((c) => c.id && !c.front.trim() && !c.back.trim()).map((c) => c.id!)
    const res = await act.run(async () => {
      await saveCards(id, filled, [...removed, ...cleared])
      const deck = await saveDeck({ ...item, ...patch, title: item!.title.trim() })
      showCards(await getCards(id))
      return deck
    })
    if (!res) return
    setItem(res)
    setDirty(false)
    setSaved(true)
  }

  return (
    <>
      <Crumbs items={[{ label: 'Карточки', to: '/teacher/cards' }, { label: item.title || '…' }]} />
      <div className="adm-row tch-head">
        <h1 className="adm-title">
          {item.title || 'Без названия'} <Status published={item.published} />
        </h1>
        <div className="tch-buttons">
          {!dirty && filled.length > 0 && (
            <a className="adm-btn adm-btn--ghost" href={`/deck/${id}`} target="_blank" rel="noopener">
              Посмотреть как ученик
            </a>
          )}
          <button
            className="adm-btn"
            disabled={act.busy || !item.title.trim() || (!item.published && filled.length === 0)}
            onClick={() => store({ published: !item.published })}
          >
            {item.published ? 'Снять с публикации' : 'Опубликовать'}
          </button>
        </div>
      </div>
      {act.error && <p className="adm-error">{act.error}</p>}
      {!item.published && <p className="adm-muted adm-lead">Ученики увидят карточки после публикации.</p>}

      <section className="adm-panel">
        <MetaFields
          value={item}
          onChange={(p) => {
            setItem({ ...item, ...p } as Deck)
            touch()
          }}
          placeholder="Fruits: жаңа сөздер"
        />

        <div className="adm-sub">Карточки: {filled.length}</div>
        <div className="tch-cards">
          {rows.map((c, i) => (
            <div key={c.key} className="tch-card">
              <span className="tch-card__n">{i + 1}</span>
              <textarea rows={2} maxLength={500} value={c.front} onChange={(e) => setCard(c.key, { front: e.target.value })} placeholder="Вопрос или слово" aria-label={`Карточка ${i + 1}: вопрос`} />
              <textarea rows={2} maxLength={500} value={c.back} onChange={(e) => setCard(c.key, { back: e.target.value })} placeholder="Ответ" aria-label={`Карточка ${i + 1}: ответ`} />
              <button className="adm-icon-btn" onClick={() => drop(c)} aria-label={`Удалить карточку ${i + 1}`}>
                ✕
              </button>
            </div>
          ))}
        </div>
        <button className="adm-link" onClick={() => setRows([...rows, blank()])}>
          + Карточка
        </button>

        <div className="adm-row adm-row--end">
          {saved && <span className="adm-ok">Сохранено</span>}
          {dirty && <span className="adm-muted">Есть несохранённые изменения</span>}
          <button className="adm-btn" disabled={!item.title.trim() || act.busy} onClick={() => store()}>
            Сохранить
          </button>
        </div>
      </section>

      <h2 className="adm-subtitle tch-section">Кто учит</h2>
      {reportError && <p className="adm-error">{reportError}</p>}
      {report?.length === 0 && <p className="adm-muted">Пока никто не открывал карточки.</p>}
      {!!report?.length && (
        <table className="adm-table">
          <thead>
            <tr>
              <th>Ученик</th>
              <th>Класс</th>
              <th>Знает</th>
              <th>Последний раз</th>
            </tr>
          </thead>
          <tbody>
            {report.map((r, i) => (
              <tr key={i}>
                <td>
                  {r.name} {r.surname}
                </td>
                <td>{r.grade}</td>
                <td>
                  <b>{r.known}</b> из {filled.length}
                </td>
                <td className="adm-muted">{fmtDate(r.last_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}
