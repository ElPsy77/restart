// Хелперы админки и панели преподавателя: состояние запроса, загрузка данных, форматирование.
import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { TaskType } from '../lib/types'

export const TYPE_LABEL: Record<TaskType, string> = {
  choice: 'Вопрос с вариантами',
  match: 'Соответствие',
  input: 'Просто вопрос',
  letters: 'Собери слово',
}

// что делает ученик — подпись под названием типа
export const TYPE_HINT: Record<TaskType, string> = {
  choice: 'Ученик выбирает один ответ из списка',
  match: 'Ученик соединяет пары слева и справа',
  input: 'Ученик сам пишет ответ',
  letters: 'Ученик собирает слово из букв',
}

/** «3 урока»: формы для 1, 2 и 5 */
export function plural(n: number, one: string, few: string, many: string) {
  const d = n % 100
  const word = d > 10 && d < 20 ? many : n % 10 === 1 ? one : n % 10 >= 2 && n % 10 <= 4 ? few : many
  return `${n} ${word}`
}
export const lessonsText = (n: number) => plural(n, 'урок', 'урока', 'уроков')
export const tasksText = (n: number) => plural(n, 'задание', 'задания', 'заданий')
export const gradeText = (grade: number | null) => (grade ? `${grade} класс` : 'Все классы')

/** адрес с ?new сразу открывает окно создания: на него ведут кнопки с главной */
export function useOpenNew(): boolean {
  const [params, setParams] = useSearchParams()
  const [asked] = useState(() => params.has('new'))
  useEffect(() => {
    if (params.has('new')) setParams({}, { replace: true })
  }, [params, setParams])
  return asked
}

export function useAsync() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    setBusy(true)
    setError('')
    try {
      return await fn()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка')
      return undefined
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, setError, run }
}

// данные экрана: загружаются при открытии, reload — после изменений
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const reload = useCallback(() => {
    load()
      .then(setData)
      .catch((e) => setError(e.message))
  }, [load])
  useEffect(reload, [reload])
  return { data, error, reload }
}

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export const money = (n: number) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(n)

// «+7 700 000 00 01» из «77000000001»
export const phone = (p: string) => (p.length === 11 ? `+${p[0]} ${p.slice(1, 4)} ${p.slice(4, 7)} ${p.slice(7, 9)} ${p.slice(9)}` : p)

// правильный ответ одной строкой — для таблицы вопросов
export function answerText(answer: unknown): string {
  if (Array.isArray(answer)) {
    if (Array.isArray(answer[0])) return (answer as string[][]).map(([l, r]) => `${l} — ${r}`).join(', ')
    return (answer as string[]).join(' / ')
  }
  return answer == null ? '—' : String(answer)
}
