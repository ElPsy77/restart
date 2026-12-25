// Задания и карточки от преподавателя — сторона ученика (миграция 0014_teachers.sql).
import { supabase } from './supabase'
import type { CheckResult, LessonResult, Task } from './types'

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data as T
}

/** открыта ли панель /teacher: преподаватель или администратор */
export async function isTeacher(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_teacher')
  return !error && data === true
}

export interface FeedAssignment {
  id: number
  title: string
  description: string
  subject: string | null
  teacher: string | null
  due_on: string | null
  tasks: number
  /** итог, если задание уже сдано */
  correct: number | null
  total: number | null
  points: number | null
  completed_at: string | null
}

export interface FeedDeck {
  id: number
  title: string
  description: string
  subject: string | null
  teacher: string | null
  cards: number
  known: number
}

export interface TeacherFeed {
  assignments: FeedAssignment[]
  decks: FeedDeck[]
}

/** всё, что опубликовано для класса ученика */
export const getTeacherFeed = async (): Promise<TeacherFeed> => unwrap(await supabase.rpc('teacher_feed'))

// ---------- Задание ----------

export interface AssignmentRun {
  tasks: Task[]
  /** с какого вопроса продолжить: ответы уже сохранены на сервере */
  start: number
  /** задание сдано раньше */
  done: { correct: number; total: number } | null
}

export async function startAssignment(id: number, userId: string): Promise<AssignmentRun> {
  const [taskRows, results] = await Promise.all([
    supabase.from('assignment_tasks').select('id, sort, type, prompt, question, payload').eq('assignment_id', id).order('sort').order('id'),
    supabase.from('assignment_results').select('correct, total').eq('assignment_id', id).eq('user_id', userId).maybeSingle(),
  ])
  const tasks = (unwrap(taskRows) as Omit<Task, 'lesson_id'>[]).map((t) => ({ ...t, lesson_id: null }))
  const done = unwrap(results) as AssignmentRun['done']
  if (done || tasks.length === 0) return { tasks, start: 0, done }
  const attempts = unwrap(
    await supabase.from('assignment_attempts').select('task_id').eq('user_id', userId).in('task_id', tasks.map((t) => t.id)),
  ) as { task_id: number }[]
  const answered = new Set(attempts.map((a) => a.task_id))
  const next = tasks.findIndex((t) => !answered.has(t.id))
  // ответил на всё, но итог не сохранился (оборвалась связь) — показываем последний вопрос, дальше «Аяқтау»
  return { tasks, start: next < 0 ? tasks.length - 1 : next, done: null }
}

export const checkAssignmentTask = async (taskId: number, answer: unknown): Promise<CheckResult> =>
  unwrap(await supabase.rpc('check_assignment_task', { p_task_id: taskId, p_answer: answer }))

export const completeAssignment = async (id: number): Promise<LessonResult> =>
  unwrap(await supabase.rpc('complete_assignment', { p_assignment_id: id }))

// ---------- Карточки ----------

export interface StudyCard {
  id: number
  front: string
  back: string
  known: boolean
}

export async function getStudyDeck(id: number, userId: string): Promise<{ title: string; cards: StudyCard[] }> {
  const [deck, cardRows] = await Promise.all([
    supabase.from('card_decks').select('title').eq('id', id).single(),
    supabase.from('cards').select('id, front, back').eq('deck_id', id).order('sort').order('id'),
  ])
  const { title } = unwrap(deck) as { title: string }
  const cards = unwrap(cardRows) as Omit<StudyCard, 'known'>[]
  if (cards.length === 0) return { title, cards: [] }
  const marks = unwrap(
    await supabase.from('card_progress').select('card_id, known').eq('user_id', userId).in('card_id', cards.map((c) => c.id)),
  ) as { card_id: number; known: boolean }[]
  const known = new Set(marks.filter((m) => m.known).map((m) => m.card_id))
  return { title, cards: cards.map((c) => ({ ...c, known: known.has(c.id) })) }
}

export async function markCard(cardId: number, known: boolean) {
  unwrap(
    await supabase.from('card_progress').upsert({ card_id: cardId, known, updated_at: new Date().toISOString() }, { onConflict: 'user_id,card_id' }),
  )
}
