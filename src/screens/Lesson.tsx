import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { BottomSheet, ConfirmSheet, Oyu } from '../components/ui'
import AudioPlayer from '../components/AudioPlayer'
import ReportSheet from '../components/ReportSheet'
import { PremiumLock } from '../components/PremiumLock'
import { IconClose, IconPlay, IconReload } from '../components/icons'
import streakFire from '../assets/icons/streak-fire.svg'
import { checkTask, completeLesson, completeWeeklyTest, getLessonsWithIntro, getTasks, getTasksByIds, startWeeklyTest } from '../lib/api'
import { useAuth } from '../lib/auth'
import { randomMascot } from '../lib/characters'
import { isPremium, lessonNeedsPremium, needsPremium } from '../lib/premium'
import { checkAssignmentTask, completeAssignment, startAssignment } from '../lib/teacherTasks'
import type { CheckResult, ResultState, Task } from '../lib/types'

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

// lesson — урок; weekly — недельный тест: задания из пройденных уроков, результат один раз в неделю;
// assignment — задание преподавателя: сдаётся один раз, начатое продолжается с того же вопроса.
// /lesson/:id?preview — преподаватель смотрит свой урок глазами ученика: итог, очки и стрик не сохраняются
export default function Lesson({ mode = 'lesson' }: { mode?: 'lesson' | 'weekly' | 'assignment' }) {
  const weekly = mode === 'weekly'
  const assignment = mode === 'assignment'
  const preview = useSearchParams()[0].has('preview') && mode === 'lesson'
  const { id } = useParams()
  const lessonId = Number(id) // в режиме assignment — id задания
  const navigate = useNavigate()
  const { profile, refreshProfile } = useAuth()
  const [tasks, setTasks] = useState<Task[] | null>(null)
  const [testId, setTestId] = useState<number | null>(null)
  const [index, setIndex] = useState(0)
  const [answer, setAnswer] = useState<Answer>(null)
  const [result, setResult] = useState<CheckResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // урок предмета для Premium или недельный тест без Premium (например, открыли по прямой ссылке)
  const [locked, setLocked] = useState(false)
  const [checkError, setCheckError] = useState(false)
  const [confirmExit, setConfirmExit] = useState(false)
  const [report, setReport] = useState(false)
  // поздравление со стриком перед экраном результата
  const [streakState, setStreakState] = useState<ResultState | null>(null)
  // уроки, у которых есть видео или материалы: только для них показываем кнопку «Видео»
  const [withIntro, setWithIntro] = useState<Set<number>>(new Set())
  // новый персонаж для каждого задания
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const mascot = useMemo(() => randomMascot(), [index])
  const home = weekly ? '/repeat' : assignment ? '/tasks' : preview ? `/teacher/subjects/l/${lessonId}` : '/'
  const premium = isPremium(profile)
  const userId = profile?.id

  useEffect(() => {
    if (!tasks) return
    getLessonsWithIntro([...new Set(tasks.map((t) => t.lesson_id).filter((l) => l !== null))])
      .then(setWithIntro)
      .catch(() => {})
  }, [tasks])

  useEffect(() => {
    let alive = true // ответ устаревшего запроса (повторный запуск эффекта) игнорируем
    if (mode === 'assignment') {
      if (!userId) return
      startAssignment(lessonId, userId)
        .then((run) => {
          if (!alive) return
          if (run.done) return setError(`Бұл тапсырманы орындадың. Нәтиже: ${run.done.correct}/${run.done.total}`)
          setIndex(run.start)
          setTasks(run.tasks)
        })
        .catch(() => alive && setError('Тапсырмаларды жүктеу мүмкін болмады'))
    } else if (mode === 'lesson') {
      Promise.all([getTasks(lessonId), premium ? false : lessonNeedsPremium(lessonId).catch(() => false)])
        .then(([t, needs]) => {
          if (!alive) return
          if (needs) setLocked(true)
          else setTasks(t)
        })
        .catch(() => alive && setError('Тапсырмаларды жүктеу мүмкін болмады'))
    } else {
      startWeeklyTest()
        .then(async (test) => {
          if (!alive) return
          if (!test) return setError('Апталық тест үшін алдымен кемінде бір сабақ өтіңіз')
          if (test.completed_at) return setError('Бұл аптаның тесті тапсырылды. Келесі аптада қайта келіңіз!')
          const list = await getTasksByIds(test.task_ids)
          if (!alive) return
          setTestId(test.id)
          setTasks(list)
        })
        .catch((e) => {
          if (!alive) return
          if (needsPremium(e)) setLocked(true)
          else setError('Тестті жүктеу мүмкін болмады')
        })
    }
    return () => {
      alive = false
    }
  }, [lessonId, mode, premium, userId])

  if (locked) {
    return (
      <div className="screen">
        <button className="close-top" onClick={() => navigate(home)} aria-label="Жабу">
          <IconClose size={24} />
        </button>
        <PremiumLock
          title={weekly ? 'Апталық тест — Premium-да' : 'Бұл сабақ — Premium-да'}
          text={weekly ? 'Апталық қорытынды тест Premium жазылымымен ашылады.' : 'Бұл пәннің сабақтары Premium жазылымымен ашылады.'}
          from={weekly ? '/weekly-test' : `/lesson/${lessonId}`}
        />
      </div>
    )
  }

  if (error) {
    return (
      <div className="screen">
        <p className="hint">{error}</p>
        <div className="spacer" />
        <button className="btn btn--primary" onClick={() => navigate(home)}>
          Артқа қайту
        </button>
      </div>
    )
  }
  if (!tasks) return <div className="screen"><div className="loader" /></div>
  if (tasks.length === 0) {
    return (
      <div className="screen">
        <p className="hint">{assignment ? 'Тапсырма табылмады' : 'Бұл сабақта тапсырма жоқ'}</p>
        <div className="spacer" />
        <button className="btn btn--primary" onClick={() => navigate(home)}>{assignment ? 'Артқа қайту' : 'Басты бет'}</button>
      </div>
    )
  }

  const task = tasks[index]
  const ready = isComplete(task, answer)

  async function check(giveUp = false) {
    if (busy || (!ready && !giveUp)) return
    setBusy(true)
    setCheckError(false)
    try {
      const given = giveUp ? null : toPayload(task, answer)
      setResult(await (assignment ? checkAssignmentTask : checkTask)(task.id, given))
    } catch {
      // сбой связи не должен сбрасывать урок: показываем сообщение, ответ можно отправить ещё раз
      setCheckError(true)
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
    if (preview) return navigate(home)
    setBusy(true)
    try {
      const streakBefore = profile?.streak ?? 0
      const res = await (weekly ? completeWeeklyTest(testId!) : assignment ? completeAssignment(lessonId) : completeLesson(lessonId))
      await refreshProfile()
      const state: ResultState = mode === 'lesson' ? { ...res, kind: 'lesson', lessonId } : { ...res, kind: mode }
      // первый урок за день продлевает стрик — сначала поздравляем
      if (mode === 'lesson' && res.streak > streakBefore) setStreakState(state)
      else showResult(state)
    } catch (e) {
      // Premium закончился посреди урока
      if (needsPremium(e)) setLocked(true)
      else setError('Нәтижені сақтау мүмкін болмады')
      setBusy(false)
    }
  }

  function showResult(state: ResultState) {
    navigate('/result', { replace: true, state })
  }

  // выход: если что-то уже сделано — спрашиваем, ведь прогресс урока пропадёт
  function exit() {
    if (!preview && (index > 0 || result)) setConfirmExit(true)
    else navigate(home)
  }

  const progress = ((index + (result ? 1 : 0)) / tasks.length) * 100

  return (
    <div className="screen task">
      <div className="task-head">
        <button className="task-head__close" onClick={exit} aria-label="Жабу">
          <IconClose size={28} />
        </button>
        <div className="task-head__bar">
          <span style={{ width: `${Math.max(progress, 10)}%` }} />
        </div>
        <span className="task-head__x">x{profile?.multiplier ?? 1}</span>
      </div>

      {(mode !== 'lesson' || preview) && (
        <p className="task-kicker">
          {weekly ? 'Апталық тест' : preview ? 'Алдын ала қарау' : 'Мұғалімнен'} · {index + 1}/{tasks.length}
        </p>
      )}
      <h1 className="task-prompt">{task.prompt}</h1>
      {task.payload.audio && <AudioPlayer key={`audio-${task.id}`} src={task.payload.audio} />}
      {task.payload.image && <img className="task-image" src={task.payload.image} alt="" />}
      {task.question && (
        <p className={`task-question ${task.question.length > 32 ? 'task-question--long' : ''}`}>{task.question}</p>
      )}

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
      {checkError && <p className="error-text">Байланыс қатесі. Қайталап көріңіз.</p>}
      {/* на компьютере — нижняя панель: «Видео / Жауабы» слева, «Тексеру» справа */}
      <div className="task-actions">
        <button className="btn btn--primary btn--oyu" disabled={!ready || busy || !!result} onClick={() => check()}>
          <Oyu variant="faint" />
          <span>Тексеру</span>
        </button>
        <div className="task-extra">
          {task.lesson_id !== null && withIntro.has(task.lesson_id) && (
            <button onClick={() => navigate(`/lesson/${task.lesson_id}/video${preview ? '?preview' : ''}`)}>
              Видео
              <span className="task-extra__play">
                <IconPlay size={14} />
              </span>
            </button>
          )}
          <button onClick={() => check(true)} disabled={busy || !!result}>
            Жауабы
          </button>
        </div>
      </div>

      {result && (
        <BottomSheet
          tone={result.correct ? 'green' : 'red'}
          title={result.correct ? 'Дұрыс Жауап!' : 'Қате Жауап!'}
          text={result.correct ? undefined : `Дұрыс жауабы: ${formatAnswer(result.answer)}`}
          avatar={mascot}
          actionLabel={index + 1 < tasks.length ? 'Жалғастыру' : 'Аяқтау'}
          onAction={next}
          footer={
            // сообщения об ошибках привязаны к заданиям уроков
            !assignment && !preview && (
              <button className="sheet__report" onClick={() => setReport(true)}>
                Қате таптыңыз ба?
              </button>
            )
          }
        />
      )}

      {report && <ReportSheet taskId={task.id} onClose={() => setReport(false)} />}

      {confirmExit && (
        <ConfirmSheet
          title="Сенімдісіз бе?"
          text={assignment ? 'Жауаптарың сақталды, кейін осы сұрақтан жалғастыра аласың' : 'Бұл сабақтағы барлық жетістіктер жойылады'}
          danger={!assignment}
          actionLabel="Жалғастыру"
          onAction={() => setConfirmExit(false)}
          linkLabel="Шығу"
          onLink={() => navigate(home)}
        />
      )}

      {streakState && <StreakPopup days={streakState.streak} onContinue={() => showResult(streakState)} />}
    </div>
  )
}

/* ---------- Поздравление со стриком ---------- */
function StreakPopup({ days, onContinue }: { days: number; onContinue: () => void }) {
  return (
    <>
      <div className="sheet-backdrop" />
      <div className="streak-pop" role="dialog" aria-modal="true">
        <p className="streak-pop__title">Құттықтаймыз!</p>
        <img className="streak-pop__fire" src={streakFire} alt="" />
        <p className="streak-pop__days">{days} күн</p>
        <p className="streak-pop__text">қатарынан оқып келесің</p>
        <button className="btn btn--primary btn--oyu" onClick={onContinue}>
          <Oyu variant="faint" />
          <span>Жалғастыру</span>
        </button>
      </div>
    </>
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
