// Окна «Предмет» и «Глава». Глава — это баннер на главной: слоган, цвет и персонаж выбираются с предпросмотром.
import { useState } from 'react'
import { Banner } from '../../components/Banner'
import lessonBlue from '../../assets/icons/lesson-blue.svg'
import lessonYellow from '../../assets/icons/lesson-yellow-active.svg'
import { CHARACTERS as CHARACTER_IMG } from '../../lib/characters'
import { saveChapter, saveSubject, type AdminChapter, type AdminSubject } from '../adminApi'
import { Field, Modal } from '../kit'
import { useAsync } from '../utils'
import { useScope } from './scope'
import { CHARACTERS, COLORS, ICONS } from './labels'

export function SubjectForm({ value, onClose, onSaved }: { value: AdminSubject; onClose: () => void; onSaved: (id: number) => void }) {
  const [s, setS] = useState(value)
  const { busy, error, run } = useAsync()
  const { teacherId } = useScope()
  const ok = s.title.trim() && /^[a-z0-9-]+$/.test(s.slug)
  return (
    <Modal
      title={value.id ? 'Предмет' : 'Новый предмет'}
      onClose={onClose}
      footer={
        <button
          className="adm-btn"
          disabled={!ok || busy}
          onClick={() => run(() => saveSubject({ ...s, title: s.title.trim() })).then((r) => r && onSaved(r.id))}
        >
          {value.id ? 'Сохранить' : 'Создать и добавить главы'}
        </button>
      }
    >
      <Field label="Название (как увидят ученики)">
        <input value={s.title} maxLength={60} onChange={(e) => setS({ ...s, title: e.target.value })} placeholder="Қазақстан тарихы" />
      </Field>
      {/* код, порядок и Premium — дело администратора; у преподавателя их задаёт база */}
      {!teacherId && (
        <>
          <Field label="Код" hint="Латиницей, без пробелов: math, english-7">
            <input value={s.slug} onChange={(e) => setS({ ...s, slug: e.target.value.toLowerCase() })} placeholder="math" />
          </Field>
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
            <Field label="Порядок в списке">
              <input type="number" value={s.sort} onChange={(e) => setS({ ...s, sort: Number(e.target.value) })} />
            </Field>
          </div>
          <label className="adm-radio adm-check">
            <input type="checkbox" checked={!!s.premium} onChange={(e) => setS({ ...s, premium: e.target.checked })} />
            Только с Premium
          </label>
          <p className="adm-field__hint">Без Premium ученик видит предмет с замком и предложение купить Premium.</p>
        </>
      )}
      {error && <p className="adm-error">{error}</p>}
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
      footer={
        <>
          {error && <span className="adm-error">{error}</span>}
          <button
            className="adm-btn"
            disabled={!c.title.trim() || !c.slogan.trim() || busy}
            onClick={() => run(() => saveChapter({ ...c, title: c.title.trim(), slogan: c.slogan.trim() })).then((r) => r && onSaved(r.id))}
          >
            {value.id ? 'Сохранить' : 'Создать и добавить уроки'}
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
        <Field label="Название главы" hint="Строка над карточкой: «Теңдеулер»">
          <input value={c.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} placeholder="Ұлы тұлғалар" />
        </Field>
        <Field label="Слоган на карточке" hint="Лучше 3–4 коротких слова">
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
      <div className={teacherId ? 'adm-grid3 adm-grid3--even' : 'adm-grid2'}>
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
        <Field label="Тарау №">
          <input type="number" min={1} value={c.number} onChange={(e) => set({ number: Number(e.target.value) })} />
        </Field>
        <Field label="Тақырып №">
          <input type="number" min={1} value={c.topic_number} onChange={(e) => set({ topic_number: Number(e.target.value) })} />
        </Field>
        {!teacherId && (
          <Field label="Порядок">
            <input type="number" value={c.sort} onChange={(e) => set({ sort: Number(e.target.value) })} />
          </Field>
        )}
      </div>
    </Modal>
  )
}
