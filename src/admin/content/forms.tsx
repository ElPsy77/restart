// Окна «Предмет» и «Глава». Глава — это баннер на главной: слоган, цвет и персонаж выбираются с предпросмотром.
import { useState } from 'react'
import { Banner } from '../../components/Banner'
import lessonBlue from '../../assets/icons/lesson-blue.svg'
import lessonYellow from '../../assets/icons/lesson-yellow-active.svg'
import { CHARACTERS as CHARACTER_IMG } from '../../lib/characters'
import { deleteChapter, deleteSubject, saveChapter, saveSubject, type AdminChapter, type AdminSubject } from '../adminApi'
import { Field, Modal, More } from '../kit'
import { useAsync } from '../utils'
import { useScope } from './scope'
import { CASCADE, CHARACTERS, COLORS, ICONS } from './labels'

export function SubjectForm({
  value,
  onClose,
  onSaved,
  onDeleted,
}: {
  value: AdminSubject
  onClose: () => void
  onSaved: (id: number) => void
  onDeleted?: () => void
}) {
  const [s, setS] = useState(value)
  const { busy, error, run } = useAsync()
  const { teacherId } = useScope()
  const ok = s.title.trim() && /^[a-z0-9-]+$/.test(s.slug)
  return (
    <Modal
      title={value.id ? 'Предмет' : 'Новый предмет'}
      onClose={onClose}
      onDelete={
        value.id
          ? () =>
              window.confirm(`Удалить предмет «${value.title}»? ${CASCADE}`) &&
              run(async () => {
                await deleteSubject(value.id!)
                return true
              }).then((done) => done && onDeleted?.())
          : undefined
      }
      footer={
        <>
          {error && <span className="adm-error">{error}</span>}
          <button
            className="adm-btn"
            disabled={!ok || busy}
            onClick={() => run(() => saveSubject({ ...s, title: s.title.trim() })).then((r) => r && onSaved(r.id))}
          >
            {value.id ? 'Сохранить' : 'Создать предмет'}
          </button>
        </>
      }
    >
      <Field label="Название предмета" hint="Так его увидят ученики">
        <input value={s.title} maxLength={60} onChange={(e) => setS({ ...s, title: e.target.value })} placeholder="Қазақстан тарихы" autoFocus />
      </Field>
      {/* значок, порядок и Premium — дело администратора; у преподавателя их задаёт база */}
      {!teacherId && (
        <>
          <label className="adm-radio adm-check">
            <input type="checkbox" checked={!!s.premium} onChange={(e) => setS({ ...s, premium: e.target.checked })} />
            Только с Premium
          </label>
          <p className="adm-field__hint adm-check__hint">Без Premium ученик видит предмет с замком и предложение купить Premium.</p>
          <More>
            <div className="adm-grid2">
              <Field label="Значок">
                <select value={s.icon} onChange={(e) => setS({ ...s, icon: e.target.value })}>
                  {Object.entries(ICONS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Место в списке">
                <input type="number" value={s.sort} onChange={(e) => setS({ ...s, sort: Number(e.target.value) })} />
              </Field>
            </div>
            <Field label="Код для базы" hint="Только латинские буквы, цифры и дефис">
              <input value={s.slug} onChange={(e) => setS({ ...s, slug: e.target.value.toLowerCase() })} />
            </Field>
          </More>
        </>
      )}
    </Modal>
  )
}

export function ChapterForm({ value, onClose, onSaved }: { value: AdminChapter; onClose: () => void; onSaved: (id: number) => void }) {
  const [c, setC] = useState(value)
  const { busy, error, run } = useAsync()
  const { teacherId } = useScope()
  const set = (patch: Partial<AdminChapter>) => setC({ ...c, ...patch })
  return (
    <Modal
      wide
      title={value.id ? 'Глава' : 'Новая глава'}
      onClose={onClose}
      onDelete={
        value.id
          ? () =>
              window.confirm(`Удалить главу «${value.title}»? ${CASCADE}`) &&
              run(async () => {
                await deleteChapter(value.id!)
                return true
              }).then((done) => done && onSaved(value.id!))
          : undefined
      }
      footer={
        <>
          {error && <span className="adm-error">{error}</span>}
          <button
            className="adm-btn"
            disabled={!c.title.trim() || !c.slogan.trim() || busy}
            onClick={() => run(() => saveChapter({ ...c, title: c.title.trim(), slogan: c.slogan.trim() })).then((r) => r && onSaved(r.id))}
          >
            {value.id ? 'Сохранить' : 'Создать главу'}
          </button>
        </>
      }
    >
      <div className="adm-banner" aria-hidden="true">
        <Banner color={c.color} character={c.character} slogan={c.slogan}>
          {[1, 2, 3, 4].map((n) => (
            <span key={n} className={`lesson-btn ${n > 1 ? 'locked' : 'current'}`}>
              <img src={c.color === 'yellow' ? lessonYellow : lessonBlue} alt="" />
            </span>
          ))}
        </Banner>
      </div>
      <div className="adm-grid2">
        <Field label="Название главы">
          <input value={c.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} placeholder="Ұлы тұлғалар" />
        </Field>
        <Field label="Надпись на карточке" hint="Лучше 3–4 коротких слова">
          <input value={c.slogan} maxLength={60} onChange={(e) => set({ slogan: e.target.value })} />
        </Field>
      </div>
      <div className="adm-sub">Персонаж</div>
      <div className="adm-pick" role="radiogroup" aria-label="Персонаж">
        {(Object.keys(CHARACTERS) as AdminChapter['character'][]).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={c.character === k} className={c.character === k ? 'on' : ''} onClick={() => set({ character: k })}>
            <img src={CHARACTER_IMG[k]} alt="" />
            {CHARACTERS[k]}
          </button>
        ))}
      </div>
      <div className="adm-sub">Цвет карточки</div>
      <div className="adm-pick" role="radiogroup" aria-label="Цвет карточки">
        {(Object.keys(COLORS) as AdminChapter['color'][]).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={c.color === k} className={c.color === k ? 'on' : ''} onClick={() => set({ color: k })}>
            <i className={`banner--${k}`} />
            {COLORS[k]}
          </button>
        ))}
      </div>
      <Field label="Для кого">
        <select value={c.grade ?? ''} onChange={(e) => set({ grade: e.target.value ? Number(e.target.value) : null })}>
          <option value="">Все классы</option>
          {Array.from({ length: 11 }, (_, i) => i + 1).map((g) => (
            <option key={g} value={g}>
              {g} класс
            </option>
          ))}
        </select>
      </Field>
      <More>
        <div className="adm-grid3 adm-grid3--even">
          <Field label="Номер главы">
            <input type="number" min={1} value={c.number} onChange={(e) => set({ number: Number(e.target.value) })} />
          </Field>
          <Field label="Номер темы">
            <input type="number" min={1} value={c.topic_number} onChange={(e) => set({ topic_number: Number(e.target.value) })} />
          </Field>
          {!teacherId && (
            <Field label="Место по порядку">
              <input type="number" value={c.sort} onChange={(e) => set({ sort: Number(e.target.value) })} />
            </Field>
          )}
        </div>
      </More>
    </Modal>
  )
}
