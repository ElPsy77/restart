// Карточки преподавателя: список наборов и страница набора (карточки «вопрос — ответ», кто учит).
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Back, ItemRow, Status } from '../admin/kit'
import { fmtDate, gradeText, plural, useAsync, useLoad, useOpenNew } from '../admin/utils'
import { MetaModal, PublishStep, type Meta } from './parts'
import { deleteDeck, getCards, getDeck, getDeckReport, listDecks, saveCards, saveDeck, type CardDraft, type Deck, type Me } from './teacherApi'

const BLANK: Meta = { title: '', description: '', subject_id: null, grade: null }
const EXAMPLE = 'Fruits: жаңа сөздер'

export function DecksPage({ me }: { me: Me }) {
  const { data: items, error } = useLoad(useCallback(() => listDecks(me), [me]))
  const openNew = useOpenNew()
  const [creating, setCreating] = useState(openNew)
  const navigate = useNavigate()

  return (
    <>
      <div className="adm-row">
        <h1 className="adm-title">Карточки для запоминания</h1>
        <button className="adm-btn" onClick={() => setCreating(true)}>
          + Новый набор
        </button>
      </div>
      <p className="adm-lead">
        {items?.length === 0
          ? 'Наборов пока нет. Создайте первый: на одной стороне слово или вопрос, на другой ответ.'
          : 'Откройте набор, чтобы изменить карточки или посмотреть, кто учит.'}
      </p>
      {error && <p className="adm-error">{error}</p>}
      {!items && !error && <p className="adm-muted">Загрузка…</p>}
      <ul className="adm-list">
        {items?.map((d) => (
          <ItemRow
            key={d.id}
            to={`/teacher/cards/${d.id}`}
            title={d.title}
            note={[gradeText(d.grade), d.subject, plural(d.cards[0]?.count ?? 0, 'карточка', 'карточки', 'карточек'), d.author && `преподаватель ${d.author}`]
              .filter(Boolean)
              .join(', ')}
            side={<Status published={d.published} />}
          />
        ))}
      </ul>
      {creating && (
        <MetaModal
          title="Новый набор карточек"
          value={BLANK}
          placeholder={EXAMPLE}
          action="Создать набор"
          onClose={() => setCreating(false)}
          onSave={async (meta) => navigate(`/teacher/cards/${(await saveDeck(meta)).id}`)}
        />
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
  const navigate = useNavigate()
  const [settings, setSettings] = useState(false)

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

  // карточки сохраняются вместе, публикация тоже сначала сохраняет их
  async function store(patch: Partial<Deck> = {}) {
    if (half) return act.setError('У каждой карточки заполните обе стороны')
    // стёрли обе стороны сохранённой карточки — значит, её удалили
    const cleared = rows.filter((c) => c.id && !c.front.trim() && !c.back.trim()).map((c) => c.id!)
    const res = await act.run(async () => {
      await saveCards(id, filled, [...removed, ...cleared])
      const deck = await saveDeck({ ...item, ...patch, title: item!.title })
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
      <Back to="/teacher/cards">Карточки</Back>
      <div className="adm-row">
        <h1 className="adm-title">
          {item.title} <Status published={item.published} />
        </h1>
        <button className="adm-btn adm-btn--ghost" onClick={() => setSettings(true)}>
          Название и класс
        </button>
      </div>
      <p className="adm-lead">{gradeText(item.grade)}</p>
      {act.error && <p className="adm-error">{act.error}</p>}
      <PublishStep
        published={item.published}
        first="Карточки"
        ready={filled.length > 0}
        busy={act.busy}
        todo="Заполните хотя бы одну карточку: слева вопрос или слово, справа ответ."
        done="Можно публиковать: карточки сохранятся и появятся у учеников."
        live="Ученики видят карточки на главной. Кто учит, показано внизу страницы."
        onChange={(published) => store({ published })}
      />

      <section className="adm-panel">
        <div className="tch-card tch-card--head">
          <span />
          <b>Вопрос или слово</b>
          <b>Ответ</b>
        </div>
        <div className="tch-cards">
          {rows.map((c, i) => (
            <div key={c.key} className="tch-card">
              <span className="tch-card__n">{i + 1}</span>
              <textarea rows={2} maxLength={500} value={c.front} onChange={(e) => setCard(c.key, { front: e.target.value })} placeholder="apple" aria-label={`Карточка ${i + 1}: вопрос`} />
              <textarea rows={2} maxLength={500} value={c.back} onChange={(e) => setCard(c.key, { back: e.target.value })} placeholder="алма" aria-label={`Карточка ${i + 1}: ответ`} />
              <button className="adm-icon-btn" onClick={() => drop(c)} aria-label={`Удалить карточку ${i + 1}`}>
                ✕
              </button>
            </div>
          ))}
        </div>
        <button className="adm-add" onClick={() => setRows([...rows, blank()])}>
          + Добавить карточку
        </button>

        <div className="adm-row adm-row--end">
          {saved && <span className="adm-ok">✓ Сохранено</span>}
          {!dirty && filled.length > 0 && (
            <a className="adm-btn adm-btn--ghost" href={`/deck/${id}`} target="_blank" rel="noopener">
              Посмотреть как ученик
            </a>
          )}
          {dirty && (
            <button className={`adm-btn ${item.published ? '' : 'adm-btn--ghost'}`} disabled={act.busy} onClick={() => store()}>
              Сохранить карточки
            </button>
          )}
        </div>
      </section>

      <h2 className="adm-subtitle adm-section">Кто учит</h2>
      {reportError && <p className="adm-error">{reportError}</p>}
      {report?.length === 0 && <p className="adm-muted">{item.published ? 'Пока никто не открывал карточки.' : 'Ученики появятся здесь после публикации.'}</p>}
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
      {settings && (
        <MetaModal
          title="Набор карточек"
          value={{ title: item.title, description: item.description, subject_id: item.subject_id, grade: item.grade }}
          placeholder={EXAMPLE}
          action="Сохранить"
          onClose={() => setSettings(false)}
          onSave={async (meta) => {
            setItem(await saveDeck({ ...item, ...meta }))
            setSettings(false)
          }}
          onDelete={async () => {
            if (!window.confirm(`Удалить набор «${item.title}»? Вместе с ним удалятся карточки и отметки учеников.`)) return
            await deleteDeck(id)
            navigate('/teacher/cards')
          }}
        />
      )}
    </>
  )
}
