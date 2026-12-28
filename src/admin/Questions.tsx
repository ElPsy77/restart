// Список вопросов и добавление нового: общий для урока (админка, свой предмет) и домашнего задания преподавателя.
// Тип выбирают сразу, плиткой с рисунком, поэтому в окне остаются только поля этого типа.
import { useState } from 'react'
import type { TaskType } from '../lib/types'
import { TYPE_PICTURE } from './icons'
import { TaskEditor, type TaskDraft, type TaskRow } from './TaskEditor'
import { answerText, TYPE_HINT, TYPE_LABEL } from './utils'

export function Questions({
  title,
  noun,
  items,
  folder,
  onSave,
  onDelete,
  onChanged,
}: {
  title: string
  noun: 'задание' | 'вопрос'
  items: TaskRow[]
  /** папка в хранилище для картинок и аудио */
  folder: string
  onSave: (task: TaskDraft, answer: unknown) => Promise<unknown>
  onDelete: (id: number) => Promise<unknown>
  onChanged: () => void
}) {
  const [edit, setEdit] = useState<TaskRow | TaskType | null>(null)
  return (
    <section className="adm-questions">
      <h2 className="adm-subtitle">{title}</h2>
      {items.length > 0 && (
        <ol className="adm-list">
          {items.map((t, i) => (
            <li key={t.id} className="adm-item">
              <button className="adm-item__link" onClick={() => setEdit(t)}>
                <span className="adm-item__n">{i + 1}</span>
                <span className="adm-item__main">
                  <b>{t.question || t.prompt}</b>
                  <small>
                    {TYPE_LABEL[t.type]}. Ответ: {answerText(t.answer)}
                  </small>
                </span>
                {t.payload.image && <span className="adm-chip">картинка</span>}
                {t.payload.audio && <span className="adm-chip">аудио</span>}
                <span className="adm-item__act">Изменить</span>
              </button>
            </li>
          ))}
        </ol>
      )}
      <p className="adm-ask">{items.length ? `Добавить ещё ${noun}:` : `Нажмите, каким будет ${noun === 'вопрос' ? 'первый вопрос' : 'первое задание'}:`}</p>
      <div className="adm-types">
        {(Object.keys(TYPE_LABEL) as TaskType[]).map((k) => (
          <button key={k} onClick={() => setEdit(k)}>
            {TYPE_PICTURE[k]}
            <b>{TYPE_LABEL[k]}</b>
            <small>{TYPE_HINT[k]}</small>
          </button>
        ))}
      </div>
      {edit && (
        <TaskEditor
          key={typeof edit === 'string' ? edit : edit.id}
          task={typeof edit === 'string' ? null : edit}
          newType={typeof edit === 'string' ? edit : undefined}
          nextSort={items.reduce((m, t) => Math.max(m, t.sort), 0) + 1}
          folder={folder}
          noun={noun}
          onSave={onSave}
          onDelete={onDelete}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null)
            onChanged()
          }}
        />
      )}
    </section>
  )
}
