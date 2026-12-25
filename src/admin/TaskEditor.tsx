// Редактор вопроса: общий для уроков в админке и заданий преподавателя.
// Правильный ответ передаётся в onSave отдельно: в базе он лежит в таблице, закрытой от учеников.
import { useState, type ReactNode } from 'react'
import { Field, Modal, UploadButton } from './kit'
import { TYPE_LABEL, useAsync } from './utils'
import type { Task, TaskType } from '../lib/types'

/** вопрос без привязки к уроку или заданию */
export type TaskDraft = Pick<Task, 'sort' | 'type' | 'prompt' | 'question' | 'payload'> & { id?: number }
export type TaskRow = TaskDraft & { id: number; answer: unknown }

// перемешивание (по возможности отличное от исходного порядка)
function shuffle<T>(items: T[]): T[] {
  for (let attempt = 0; attempt < 6; attempt++) {
    const a = [...items]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    if (a.some((x, i) => x !== items[i]) || items.length < 2) return a
  }
  return [...items].reverse()
}

/* ---------- Редактор задания ---------- */

export function TaskEditor({
  task,
  nextSort,
  folder = 'tasks',
  noun = 'задание',
  onSave,
  onClose,
  onSaved,
}: {
  task: TaskRow | null
  nextSort: number
  /** папка в хранилище для картинок и аудио */
  folder?: string
  /** как назвать строку в заголовке окна: «Новое задание», «Новый вопрос» */
  noun?: 'задание' | 'вопрос'
  onSave: (task: TaskDraft, answer: unknown) => Promise<unknown>
  onClose: () => void
  onSaved: () => void
}) {
  const initialType = task?.type ?? 'choice'
  const ans = task?.answer
  const [type, setType] = useState<TaskType>(initialType)
  const [prompt, setPrompt] = useState(task?.prompt ?? '')
  const [question, setQuestion] = useState(task?.question ?? '')
  const [sort, setSort] = useState(task?.sort ?? nextSort)
  const [image, setImage] = useState(task?.payload.image ?? '')
  const [audio, setAudio] = useState(task?.payload.audio ?? '')
  const [options, setOptions] = useState<string[]>(initialType === 'choice' ? (task?.payload.options ?? ['', '']) : ['', ''])
  const [correct, setCorrect] = useState(initialType === 'choice' && typeof ans === 'string' ? ans : '')
  const [placeholder, setPlaceholder] = useState(task?.payload.placeholder ?? '')
  const [accepted, setAccepted] = useState(initialType === 'input' && Array.isArray(ans) ? (ans as string[]).join('\n') : '')
  const [pairs, setPairs] = useState<[string, string][]>(
    initialType === 'match' && Array.isArray(ans) ? (ans as [string, string][]) : [['', ''], ['', '']],
  )
  const [word, setWord] = useState(initialType === 'letters' && typeof ans === 'string' ? ans : '')
  const { busy, error, setError, run } = useAsync()

  // собираем payload и правильный ответ; строка — ошибка заполнения
  function build(): { payload: TaskDraft['payload']; answer: unknown } | string {
    const media = { ...(image.trim() ? { image: image.trim() } : {}), ...(audio.trim() ? { audio: audio.trim() } : {}) }
    if (type === 'choice') {
      const opts = options.map((o) => o.trim()).filter(Boolean)
      if (opts.length < 2) return 'Нужно минимум два варианта ответа'
      if (new Set(opts).size !== opts.length) return 'Варианты не должны повторяться'
      if (!opts.includes(correct.trim())) return 'Отметьте правильный вариант'
      return { payload: { options: opts, ...media }, answer: correct.trim() }
    }
    if (type === 'input') {
      const list = accepted.split('\n').map((s) => s.trim()).filter(Boolean)
      if (list.length === 0) return 'Укажите хотя бы один правильный ответ'
      return { payload: { ...(placeholder.trim() ? { placeholder: placeholder.trim() } : {}), ...media }, answer: list }
    }
    if (type === 'match') {
      const full = pairs.map(([l, r]) => [l.trim(), r.trim()] as [string, string]).filter(([l, r]) => l && r)
      if (full.length < 2) return 'Нужно минимум две заполненные пары'
      const left = full.map((p) => p[0])
      const right = full.map((p) => p[1])
      if (new Set(left).size !== left.length || new Set(right).size !== right.length) return 'Значения в паре не должны повторяться'
      return { payload: { left, right: shuffle(right), ...media }, answer: full }
    }
    const w = word.trim()
    if (w.length < 2) return 'Введите слово (минимум 2 буквы)'
    return { payload: { letters: shuffle(w.split('')), ...media }, answer: w }
  }

  async function submit() {
    const built = build()
    if (typeof built === 'string') return setError(built)
    if (!prompt.trim()) return setError('Заполните текст задания')
    const saved = await run(async () => {
      await onSave({ id: task?.id, sort, type, prompt: prompt.trim(), question: question.trim() || null, payload: built.payload }, built.answer)
      return true
    })
    if (saved) onSaved()
  }

  return (
    <Modal
      wide
      title={noun === 'вопрос' ? (task ? 'Вопрос' : 'Новый вопрос') : task ? 'Задание' : 'Новое задание'}
      onClose={onClose}
      footer={
        <>
          {error && <span className="adm-error">{error}</span>}
          <button className="adm-btn" disabled={busy} onClick={submit}>
            Сохранить
          </button>
        </>
      }
    >
      <div className="adm-grid3">
        <Field label="Тип">
          <select value={type} onChange={(e) => setType(e.target.value as TaskType)}>
            {Object.entries(TYPE_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Порядок">
          <input type="number" value={sort} onChange={(e) => setSort(Number(e.target.value))} />
        </Field>
      </div>
      <Field label="Текст задания" hint="Крупный заголовок: «Теңдеуді шеш», «Сәйкестендір»">
        <input value={prompt} onChange={(e) => setPrompt(e.target.value)} />
      </Field>
      <Field label="Вопрос (необязательно)" hint="Например, «5x + 10 = 25» или слово для перевода">
        <input value={question} onChange={(e) => setQuestion(e.target.value)} />
      </Field>

      {type === 'choice' && (
        <Block title="Варианты ответа — отметьте правильный">
          {options.map((o, i) => (
            <div key={i} className="adm-option">
              <input type="radio" name="correct" checked={!!o.trim() && correct === o} onChange={() => setCorrect(o)} aria-label="Правильный ответ" />
              <input
                value={o}
                onChange={(e) => {
                  if (correct === o) setCorrect(e.target.value)
                  setOptions(options.map((x, j) => (j === i ? e.target.value : x)))
                }}
                placeholder={`Вариант ${i + 1}`}
              />
              {options.length > 2 && (
                <button className="adm-link adm-link--danger" onClick={() => setOptions(options.filter((_, j) => j !== i))}>
                  Убрать
                </button>
              )}
            </div>
          ))}
          {options.length < 6 && (
            <button className="adm-link" onClick={() => setOptions([...options, ''])}>
              + Вариант
            </button>
          )}
        </Block>
      )}

      {type === 'input' && (
        <Block title="Правильные ответы">
          <Field label="Все допустимые ответы, каждый с новой строки" hint="Регистр и пробелы по краям не важны">
            <textarea rows={3} value={accepted} onChange={(e) => setAccepted(e.target.value)} placeholder={'banana\nbananas'} />
          </Field>
          <Field label="Подсказка в поле (необязательно)">
            <input value={placeholder} onChange={(e) => setPlaceholder(e.target.value)} placeholder="Жауабыңызды жазыңыз" />
          </Field>
        </Block>
      )}

      {type === 'match' && (
        <Block title="Пары — правая колонка перемешается сама">
          {pairs.map(([l, r], i) => (
            <div key={i} className="adm-pair">
              <input value={l} onChange={(e) => setPairs(pairs.map((p, j) => (j === i ? [e.target.value, p[1]] : p)))} placeholder="apple" />
              <span>—</span>
              <input value={r} onChange={(e) => setPairs(pairs.map((p, j) => (j === i ? [p[0], e.target.value] : p)))} placeholder="алма" />
              {pairs.length > 2 && (
                <button className="adm-link adm-link--danger" onClick={() => setPairs(pairs.filter((_, j) => j !== i))}>
                  Убрать
                </button>
              )}
            </div>
          ))}
          {pairs.length < 6 && (
            <button className="adm-link" onClick={() => setPairs([...pairs, ['', '']])}>
              + Пара
            </button>
          )}
        </Block>
      )}

      {type === 'letters' && (
        <Block title="Слово — буквы перемешаются сами">
          <Field label="Правильное слово">
            <input value={word} onChange={(e) => setWord(e.target.value)} placeholder="apple" />
          </Field>
        </Block>
      )}

      <Block title="Картинка и аудио (необязательно)">
        <Field label="Картинка над вариантами">
          <div className="adm-inline">
            <input value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://…" />
            <UploadButton folder={folder} accept="image/*" label="Загрузить" onUploaded={(url) => setImage(url)} />
          </div>
        </Field>
        {image && <img className="adm-preview" src={image} alt="" />}
        <Field label="Аудио «тыңда»">
          <div className="adm-inline">
            <input value={audio} onChange={(e) => setAudio(e.target.value)} placeholder="https://…" />
            <UploadButton folder={folder} accept="audio/*" label="Загрузить" onUploaded={(url) => setAudio(url)} />
          </div>
        </Field>
        {audio && <audio className="adm-audio" src={audio} controls />}
      </Block>
    </Modal>
  )
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="adm-block">
      <legend>{title}</legend>
      {children}
    </fieldset>
  )
}
