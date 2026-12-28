// Редактор вопроса: общий для уроков в админке и заданий преподавателя.
// Правильный ответ передаётся в onSave отдельно: в базе он лежит в таблице, закрытой от учеников.
import { useState, type ReactNode } from 'react'
import { Field, Modal, More, UploadButton } from './kit'
import { TYPE_LABEL, useAsync } from './utils'
import type { Task, TaskType } from '../lib/types'

/** вопрос без привязки к уроку или заданию */
export type TaskDraft = Pick<Task, 'sort' | 'type' | 'prompt' | 'question' | 'payload'> & { id?: number }
export type TaskRow = TaskDraft & { id: number; answer: unknown }

// Заголовок на экране ученика (подставляется сам) и пример вопроса
const TYPES: Record<TaskType, { prompt: string; question: string }> = {
  choice: { prompt: 'Дұрыс жауапты таңда', question: 'Абай қай жылы туған?' },
  match: { prompt: 'Сәйкестендір', question: 'Сөз бен аудармасын сәйкестендір' },
  input: { prompt: 'Жауабын жаз', question: 'Абайдың неше қара сөзі бар?' },
  letters: { prompt: 'Сөзді құрастыр', question: 'алма' },
}
const isDefaultPrompt = (p: string) => !p.trim() || Object.values(TYPES).some((t) => t.prompt === p.trim())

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
  newType = 'choice',
  nextSort,
  folder = 'tasks',
  noun = 'задание',
  onSave,
  onDelete,
  onClose,
  onSaved,
}: {
  task: TaskRow | null
  /** тип нового вопроса */
  newType?: TaskType
  nextSort: number
  /** папка в хранилище для картинок и аудио */
  folder?: string
  /** как назвать строку в заголовке окна: «Новое задание», «Новый вопрос» */
  noun?: 'задание' | 'вопрос'
  onSave: (task: TaskDraft, answer: unknown) => Promise<unknown>
  onDelete?: (id: number) => Promise<unknown>
  onClose: () => void
  onSaved: () => void
}) {
  const initialType = task?.type ?? newType
  const ans = task?.answer
  const [type, setType] = useState<TaskType>(initialType)
  const [prompt, setPrompt] = useState(task?.prompt ?? TYPES[initialType].prompt)
  const [question, setQuestion] = useState(task?.question ?? '')
  const [sort, setSort] = useState(task?.sort ?? nextSort)
  const [image, setImage] = useState(task?.payload.image ?? '')
  const [audio, setAudio] = useState(task?.payload.audio ?? '')
  const [options, setOptions] = useState<string[]>(initialType === 'choice' ? (task?.payload.options ?? ['', '', '', '']) : ['', '', '', ''])
  const [correct, setCorrect] = useState(initialType === 'choice' && typeof ans === 'string' ? ans : '')
  const [placeholder, setPlaceholder] = useState(task?.payload.placeholder ?? '')
  const [accepted, setAccepted] = useState(initialType === 'input' && Array.isArray(ans) ? (ans as string[]).join('\n') : '')
  const [pairs, setPairs] = useState<[string, string][]>(
    initialType === 'match' && Array.isArray(ans) ? (ans as [string, string][]) : [['', ''], ['', ''], ['', '']],
  )
  const [word, setWord] = useState(initialType === 'letters' && typeof ans === 'string' ? ans : '')
  const { busy, error, setError, run } = useAsync()

  function pickType(next: TaskType) {
    setType(next)
    setError('')
    // свой заголовок не трогаем
    if (isDefaultPrompt(prompt)) setPrompt(TYPES[next].prompt)
  }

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
    const heading = prompt.trim() || TYPES[type].prompt
    // одного заголовка «Дұрыс жауапты таңда» мало: ученик не поймёт, о чём спрашивают
    if ((type === 'choice' || type === 'input') && isDefaultPrompt(prompt) && !question.trim() && !image.trim() && !audio.trim())
      return setError('Напишите вопрос')
    const saved = await run(async () => {
      await onSave({ id: task?.id, sort, type, prompt: heading, question: question.trim() || null, payload: built.payload }, built.answer)
      return true
    })
    if (saved) onSaved()
  }

  async function erase() {
    if (!window.confirm(`Удалить ${noun}?`)) return
    const done = await run(async () => {
      await onDelete!(task!.id)
      return true
    })
    if (done) onSaved()
  }

  return (
    <Modal
      wide
      title={task ? TYPE_LABEL[type] : `${noun === 'вопрос' ? 'Новый вопрос' : 'Новое задание'}: ${TYPE_LABEL[type].toLowerCase()}`}
      onClose={onClose}
      onDelete={task && onDelete ? erase : undefined}
      footer={
        <>
          {error && <span className="adm-error">{error}</span>}
          <button className="adm-btn" disabled={busy} onClick={submit}>
            Сохранить
          </button>
        </>
      }
    >
      <Field label={type === 'choice' || type === 'input' ? 'Вопрос' : type === 'match' ? 'Пояснение (необязательно)' : 'Подсказка или перевод (необязательно)'}>
        <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={TYPES[type].question} autoFocus={!task} />
      </Field>

      {type === 'choice' && (
        <Block title="Варианты ответа. Отметьте кружком правильный">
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
                <button className="adm-icon-btn" aria-label={`Убрать вариант ${i + 1}`} title="Убрать" onClick={() => setOptions(options.filter((_, j) => j !== i))}>
                  ✕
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
        <>
          <Field label="Правильный ответ" hint="Если верных ответов несколько, пишите каждый с новой строки. Большие и маленькие буквы не важны.">
            <textarea rows={2} value={accepted} onChange={(e) => setAccepted(e.target.value)} placeholder="45" />
          </Field>
        </>
      )}

      {type === 'match' && (
        <Block title="Пары. Правая колонка перемешается сама">
          {pairs.map(([l, r], i) => (
            <div key={i} className="adm-pair">
              <input value={l} onChange={(e) => setPairs(pairs.map((p, j) => (j === i ? [e.target.value, p[1]] : p)))} placeholder="apple" />
              <span>—</span>
              <input value={r} onChange={(e) => setPairs(pairs.map((p, j) => (j === i ? [p[0], e.target.value] : p)))} placeholder="алма" />
              {pairs.length > 2 && (
                <button className="adm-icon-btn" aria-label={`Убрать пару ${i + 1}`} title="Убрать" onClick={() => setPairs(pairs.filter((_, j) => j !== i))}>
                  ✕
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
        <Field label="Слово" hint="Буквы перемешаются сами">
          <input value={word} onChange={(e) => setWord(e.target.value)} placeholder="apple" />
        </Field>
      )}

      <div className="adm-media">
        {image ? (
          <figure>
            <img className="adm-preview" src={image} alt="" />
            <button className="adm-link adm-link--danger" onClick={() => setImage('')}>
              Убрать картинку
            </button>
          </figure>
        ) : (
          <UploadButton folder={folder} accept="image/*" label="+ Картинка" onUploaded={(url) => setImage(url)} />
        )}
        {audio ? (
          <figure>
            <audio className="adm-audio" src={audio} controls />
            <button className="adm-link adm-link--danger" onClick={() => setAudio('')}>
              Убрать аудио
            </button>
          </figure>
        ) : (
          <UploadButton folder={folder} accept="audio/*" label="+ Аудио" onUploaded={(url) => setAudio(url)} />
        )}
      </div>

      {/* вопрос целиком написан в заголовке — покажем его сразу */}
      <More open={!!task && !task.question && !isDefaultPrompt(task.prompt)}>
        <Field label="Заголовок на экране ученика">
          <input value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={TYPES[type].prompt} />
        </Field>
        {type === 'input' && (
          <Field label="Подсказка в поле ответа">
            <input value={placeholder} onChange={(e) => setPlaceholder(e.target.value)} placeholder="Жауабыңызды жазыңыз" />
          </Field>
        )}
        <div className="adm-grid2">
          <Field label="Тип">
            <select value={type} onChange={(e) => pickType(e.target.value as TaskType)}>
              {(Object.keys(TYPE_LABEL) as TaskType[]).map((k) => (
                <option key={k} value={k}>
                  {TYPE_LABEL[k]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Место по порядку">
            <input type="number" value={sort} onChange={(e) => setSort(Number(e.target.value))} />
          </Field>
          <Field label="Ссылка на картинку">
            <input value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://…" />
          </Field>
          <Field label="Ссылка на аудио">
            <input value={audio} onChange={(e) => setAudio(e.target.value)} placeholder="https://…" />
          </Field>
        </div>
      </More>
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
