// Общие части домашних заданий и карточек: окно с названием, классом и предметом, панель публикации.
import { useCallback, useState, type ReactNode } from 'react'
import { getSubjects } from '../admin/adminApi'
import { Field, Modal, More, NextStep } from '../admin/kit'
import { useAsync, useLoad } from '../admin/utils'
import type { Assignment } from './teacherApi'

export type Meta = Pick<Assignment, 'title' | 'description' | 'subject_id' | 'grade'> & { due_on?: string | null }

/** название, класс, предмет, пояснение; срок — только у заданий (когда due_on передан) */
export function MetaModal({
  title,
  value,
  placeholder,
  action,
  onSave,
  onDelete,
  onClose,
}: {
  title: string
  value: Meta
  placeholder: string
  /** надпись на кнопке */
  action: string
  onSave: (value: Meta) => Promise<unknown>
  /** удаляет сразу: подтверждение спрашивает вызывающий */
  onDelete?: () => Promise<unknown>
  onClose: () => void
}) {
  const [meta, setMeta] = useState(value)
  const { data: subjects } = useLoad(useCallback(() => getSubjects(), []))
  const { busy, error, run } = useAsync()
  const set = (patch: Partial<Meta>) => setMeta({ ...meta, ...patch })
  const withDue = value.due_on !== undefined
  return (
    <Modal
      title={title}
      onClose={onClose}
      onDelete={onDelete && (() => run(onDelete))}
      footer={
        <>
          {error && <span className="adm-error">{error}</span>}
          <button className="adm-btn" disabled={!meta.title.trim() || busy} onClick={() => run(() => onSave({ ...meta, title: meta.title.trim() }))}>
            {action}
          </button>
        </>
      }
    >
      <Field label="Название" hint="Так его увидят ученики">
        <input value={meta.title} maxLength={200} onChange={(e) => set({ title: e.target.value })} placeholder={placeholder} autoFocus />
      </Field>
      <div className="adm-grid2">
        <Field label="Для кого">
          <select value={meta.grade ?? ''} onChange={(e) => set({ grade: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Все классы</option>
            {Array.from({ length: 11 }, (_, i) => i + 1).map((g) => (
              <option key={g} value={g}>
                {g} класс
              </option>
            ))}
          </select>
        </Field>
        {withDue && (
          <Field label="Сдать до (необязательно)">
            <input type="date" value={meta.due_on ?? ''} onChange={(e) => set({ due_on: e.target.value || null })} />
          </Field>
        )}
      </div>
      <More open={!!(value.subject_id || value.description)}>
        <Field label="Предмет">
          <select value={meta.subject_id ?? ''} onChange={(e) => set({ subject_id: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Без предмета</option>
            {subjects?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Пояснение для учеников">
          <textarea rows={2} maxLength={2000} value={meta.description} onChange={(e) => set({ description: e.target.value })} />
        </Field>
      </More>
    </Modal>
  )
}

/** черновик: шаги и кнопка «Опубликовать»; опубликовано: одна строка и «Скрыть от учеников» */
export function PublishStep({
  published,
  first,
  ready,
  busy,
  todo,
  done,
  live,
  onChange,
}: {
  published: boolean
  /** название первого шага: «Вопросы», «Карточки» */
  first: string
  ready: boolean
  busy: boolean
  todo: ReactNode
  done: ReactNode
  live: ReactNode
  onChange: (published: boolean) => void
}) {
  if (published)
    return (
      <NextStep
        action={
          <button className="adm-btn adm-btn--ghost" disabled={busy} onClick={() => onChange(false)}>
            Скрыть от учеников
          </button>
        }
      >
        <p>{live}</p>
      </NextStep>
    )
  return (
    <NextStep
      steps={[first, 'Публикация']}
      current={ready ? 1 : 0}
      action={
        <button className="adm-btn" disabled={busy || !ready} onClick={() => onChange(true)}>
          Опубликовать
        </button>
      }
    >
      <p>{ready ? done : todo}</p>
    </NextStep>
  )
}
