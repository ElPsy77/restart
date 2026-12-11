import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { BottomSheet, Oyu } from '../components/ui'
import { IconClose, IconPlay, IconReload } from '../components/icons'
import { checkTask, completeLesson, getTasks } from '../lib/api'
import { useAuth } from '../lib/auth'
import { randomMascot } from '../lib/characters'
import type { CheckResult, Task } from '../lib/types'

type Answer = string | string[] | [string, string][] | null

function isComplete(task: Task, a: Answer): boolean {
  if (a == null) return false
  switch (task.type) {
    case 'choice':
      return typeof a === 'string'
    case 'input':
      return typeof a === 'string' && a.trim().length > 0
    case 'match':
      return Array.isArray(a) && a.length === (task.payload.left?.length ?? 0)
    case 'letters':
      return Array.isArray(a) && a.length === (task.payload.letters?.length ?? 0)
  }
}

function toPayload(task: Task, a: Answer) {
  // для букв храним индексы плиток -> собираем слово
  if (task.type === 'letters') return (a as string[]).map((i) => task.payload.letters![Number(i)]).join('')
  return a
}

function formatAnswer(answer: unknown): string {
  if (Array.isArray(answer)) {
    if (Array.isArray(answer[0])) return (answer as string[][]).map(([l, r]) => `${l} — ${r}`).join(', ')
    return String(answer[0])
  }
  return String(answer)
}

export default function Lesson() {
  const { id } = useParams()
  const lessonId = Number(id)
  const navigate = useNavigate()
  const { profile, refreshProfile } = useAuth()
  const [tasks, setTasks] = useState<Task[] | null>(null)
  const [index, setIndex] = useState(0)
  const [answer, setAnswer] = useState<Answer>(null)
  const [result, setResult] = useState<CheckResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // новый персонаж для каждого задания
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const mascot = useMemo(() => randomMascot(), [index])

  useEffect(() => {
    getTasks(lessonId)
      .then(setTasks)
      .catch(() => setError('Тапсырмаларды жүктеу мүмкін болмады'))
  }, [lessonId])

  if (error) return <div className="screen"><p className="error-text">{error}</p></div>
  if (!tasks) return <div className="screen"><div className="loader" /></div>
  if (tasks.length === 0) {
    return (
      <div className="screen">
        <p className="hint">Бұл сабақта тапсырма жоқ</p>
        <div className="spacer" />
        <button className="btn btn--primary" onClick={() => navigate('/')}>Басты бет</button>
      </div>
    )
  }

  const task = tasks[index]
  const ready = isComplete(task, answer)

  async function check(giveUp = false) {
    if (busy || (!ready && !giveUp)) return
    setBusy(true)
    try {
      setResult(await checkTask(task.id, giveUp ? null : toPayload(task, answer)))
    } catch {
      setError('Байланыс қатесі. Қайталап көріңіз.')
    } finally {
      setBusy(false)
    }
  }

  async function next() {
    if (index + 1 < tasks!.length) {
      setIndex(index + 1)
      setAnswer(null)
      setResult(null)
      return
    }
    setBusy(true)
    try {
      const res = await completeLesson(lessonId)
      await refreshProfile()
      navigate(`/lesson/${lessonId}/result`, { replace: true, state: res })
    } catch {
      setError('Нәтижені сақтау мүмкін болмады')
      setBusy(false)
    }
  }

  const progress = ((index + (result ? 1 : 0)) / tasks.length) * 100

  return (
    <div className="screen task">
      <div className="task-head">
        <button className="task-head__close" onClick={() => navigate('/')} aria-label="Жабу">
          <IconClose size={28} />
        </button>
        <div className="task-head__bar">
          <span style={{ width: `${Math.max(progress, 10)}%` }} />
        </div>
        <span className="task-head__x">x{profile?.multiplier ?? 1}</span>
      </div>

      <h1 className="task-prompt">{task.prompt}</h1>
      {task.question && <p className="task-question">{task.question}</p>}

      <div className="task-body" key={task.id}>
        {task.type === 'choice' && (
          <ChoiceTask task={task} value={answer as string | null} onChange={setAnswer} locked={!!result} result={result} />
        )}
        {task.type === 'input' && (
          <input
            className={`task-input ${result ? (result.correct ? 'ok' : 'bad') : ''}`}
            placeholder={task.payload.placeholder ?? 'Жауабыңыз'}
            value={(answer as string) ?? ''}
            disabled={!!result}
            onChange={(e) => setAnswer(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && check()}
            autoFocus
          />
        )}
        {task.type === 'match' && (
          <MatchTask task={task} value={(answer as [string, string][]) ?? []} onChange={setAnswer} locked={!!result} />
        )}
        {task.type === 'letters' && (
          <LettersTask task={task} value={(answer as string[]) ?? []} onChange={setAnswer} locked={!!result} result={result} />
        )}
      </div>

      <div className="spacer" />
      <button className="btn btn--primary btn--oyu" disabled={!ready || busy || !!result} onClick={() => check()}>
        <Oyu variant="faint" />
        <span>Тексеру</span>
      </button>
      <div className="task-extra">
        <button onClick={() => navigate(`/lesson/${lessonId}/video`)}>
          Видео
          <span className="task-extra__play">
            <IconPlay size={14} />
          </span>
        </button>
        <button onClick={() => check(true)} disabled={busy || !!result}>
          Жауабы
        </button>
      </div>

      {result && (
        <BottomSheet
          tone={result.correct ? 'green' : 'red'}
          title={result.correct ? 'Дұрыс Жауап!' : 'Қате Жауап!'}
          text={result.correct ? undefined : `Дұрыс жауабы: ${formatAnswer(result.answer)}`}
          avatar={mascot}
          actionLabel={index + 1 < tasks.length ? 'Жалғастыру' : 'Аяқтау'}
          onAction={next}
        />
      )}
    </div>
  )
}

/* ---------- Типы заданий ---------- */

function ChoiceTask({
  task,
  value,
  onChange,
  locked,
  result,
}: {
  task: Task
  value: string | null
  onChange: (v: string) => void
  locked: boolean
  result: CheckResult | null
}) {
  return (
    <div className="options">
      {task.payload.options?.map((opt) => {
        const selected = value === opt
        const state = result && selected ? (result.correct ? 'ok' : 'bad') : result && result.answer === opt ? 'ok' : ''
        return (
          <button key={opt} className={`option ${selected ? 'selected' : ''} ${state}`} disabled={locked} onClick={() => onChange(opt)}>
            {opt}
          </button>
        )
      })}
    </div>
  )
}

const PAIR_COLORS = ['blue', 'yellow', 'orange', 'pink']

function MatchTask({
  task,
  value,
  onChange,
  locked,
}: {
  task: Task
  value: [string, string][]
  onChange: (v: [string, string][]) => void
  locked: boolean
}) {
  const [pick, setPick] = useState<string | null>(null)
  const left = task.payload.left ?? []
  const right = task.payload.right ?? []
  const pairIndex = (side: 0 | 1, item: string) => value.findIndex((p) => p[side] === item)

  function tapLeft(item: string) {
    if (locked || pairIndex(0, item) >= 0) return
    setPick(pick === item ? null : item)
  }
  function tapRight(item: string) {
    if (locked || !pick || pairIndex(1, item) >= 0) return
    onChange([...value, [pick, item]])
    setPick(null)
  }

  return (
    <>
      <div className="match">
        <div className="match__col">
          {left.map((item) => {
            const i = pairIndex(0, item)
            return (
              <button
                key={item}
                className={`option option--tile ${i >= 0 ? `pair pair--${PAIR_COLORS[i % 4]}` : ''} ${pick === item ? 'selected' : ''}`}
                onClick={() => tapLeft(item)}
                disabled={locked}
              >
                {item}
              </button>
            )
          })}
        </div>
        <div className="match__col">
          {right.map((item) => {
            const i = pairIndex(1, item)
            return (
              <button
                key={item}
                className={`option option--tile ${i >= 0 ? `pair pair--${PAIR_COLORS[i % 4]}` : ''}`}
                onClick={() => tapRight(item)}
                disabled={locked}
              >
                {item}
              </button>
            )
          })}
        </div>
      </div>
      {!locked && value.length > 0 && (
        <button className="reset" onClick={() => { onChange([]); setPick(null) }}>
          Қайта таңдау <IconReload size={16} />
        </button>
      )}
    </>
  )
}

function LettersTask({
  task,
  value,
  onChange,
  locked,
  result,
}: {
  task: Task
  value: string[]
  onChange: (v: string[]) => void
  locked: boolean
  result: CheckResult | null
}) {
  // value хранит индексы выбранных букв (как строки), чтобы различать одинаковые буквы
  const letters = task.payload.letters ?? []
  const used = new Set(value)
  const word = value.map((i) => letters[Number(i)])
  const correct = typeof result?.answer === 'string' ? result.answer : ''

  return (
    <>
      <div className="letters__slots">
        {letters.map((_, i) => {
          const ch = word[i]
          const state = result && ch ? (correct[i] === ch ? 'ok' : 'bad') : ''
          return (
            <span key={i} className={`letter ${ch ? 'filled' : 'empty'} ${state}`}>
              {ch ?? ''}
            </span>
          )
        })}
      </div>
      <hr className="letters__line" />
      <div className="letters__bank">
        {letters.map((ch, i) => (
          <button
            key={i}
            className={`letter ${used.has(String(i)) ? 'used' : ''}`}
            disabled={locked || used.has(String(i))}
            onClick={() => onChange([...value, String(i)])}
          >
            {used.has(String(i)) ? '' : ch}
          </button>
        ))}
      </div>
      {!locked && value.length > 0 && (
        <button className="reset" onClick={() => onChange([])}>
          Қайта таңдау <IconReload size={16} />
        </button>
      )}
    </>
  )
}
