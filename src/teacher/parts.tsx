// Общие части страниц преподавателя: поля материала и статус публикации.
import { useCallback } from 'react'
import { getSubjects } from '../admin/adminApi'
import { Field } from '../admin/kit'
import { useLoad } from '../admin/utils'
import type { Assignment } from './teacherApi'

export type Meta = Pick<Assignment, 'title' | 'description' | 'subject_id' | 'grade'> & { due_on?: string | null }

/** название, описание, предмет, класс; срок — только у заданий (когда due_on передан) */
export function MetaFields({ value, onChange, placeholder }: { value: Meta; onChange: (patch: Partial<Meta>) => void; placeholder: string }) {
  const { data: subjects } = useLoad(useCallback(() => getSubjects(), []))
  const withDue = value.due_on !== undefined
  return (
    <>
      <Field label="Название (как увидят ученики)">
        <input value={value.title} maxLength={200} onChange={(e) => onChange({ title: e.target.value })} placeholder={placeholder} />
      </Field>
      <div className={withDue ? 'adm-grid3 adm-grid3--even' : 'adm-grid2'}>
        <Field label="Предмет">
          <select value={value.subject_id ?? ''} onChange={(e) => onChange({ subject_id: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Без предмета</option>
            {subjects?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Для кого">
          <select value={value.grade ?? ''} onChange={(e) => onChange({ grade: e.target.value ? Number(e.target.value) : null })}>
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
            <input type="date" value={value.due_on ?? ''} onChange={(e) => onChange({ due_on: e.target.value || null })} />
          </Field>
        )}
      </div>
      <Field label="Пояснение для учеников (необязательно)">
        <textarea rows={2} maxLength={2000} value={value.description} onChange={(e) => onChange({ description: e.target.value })} />
      </Field>
    </>
  )
}

export function Status({ published }: { published: boolean }) {
  return <span className={`adm-chip ${published ? 'adm-chip--green' : ''}`}>{published ? 'Опубликовано' : 'Черновик'}</span>
}
