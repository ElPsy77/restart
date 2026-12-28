// Запросы панели преподавателя. Права проверяет база (supabase/migrations/0014_teachers.sql, 0015_teacher_subjects.sql):
// преподаватель читает и меняет только свои предметы, задания и карточки, администратор — все.
import { getStudentsByIds, remove, save, unwrap, type AdminSubject } from '../admin/adminApi'
import type { TaskDraft, TaskRow } from '../admin/TaskEditor'
import { supabase } from '../lib/supabase'

/** кто открыл панель */
export interface Me {
  id: string
  admin: boolean
}

interface Item {
  id: number
  teacher_id: string
  title: string
  description: string
  subject_id: number | null
  grade: number | null // null — для всех классов
  published: boolean
  created_at: string
}
export type Deck = Item
export type Assignment = Item & { due_on: string | null }

export const gradeText = (grade: number | null) => (grade ? `${grade} класс` : 'Все классы')

interface ListExtra {
  subject: string | null
  /** имя автора — только в списке администратора */
  author: string | null
}

type Count = { count: number }[]

// Свои материалы; администратору — материалы всех преподавателей с именами
async function list<T extends Item>(table: 'assignments' | 'card_decks', counts: string, me: Me) {
  let q = supabase.from(table).select(`*, subjects(title), ${counts}`).order('created_at', { ascending: false })
  if (!me.admin) q = q.eq('teacher_id', me.id)
  const rows = unwrap(await q) as unknown as (T & { subjects: { title: string } | null })[]
  const people = me.admin ? await getStudentsByIds(rows.map((r) => r.teacher_id)) : null
  return rows.map((r) => {
    const p = people?.get(r.teacher_id)
    return { ...r, subject: r.subjects?.title ?? null, author: p ? `${p.name} ${p.surname}`.trim() : null }
  })
}

// ---------- Предметы ----------

export interface SubjectRow {
  subject: Required<AdminSubject>
  chapters: number
  lessons: number
  /** имя автора — только в списке администратора */
  author: string | null
}

export async function listSubjects(me: Me): Promise<SubjectRow[]> {
  const q = supabase.from('subjects').select('*, chapters(lessons(id))').order('id', { ascending: false })
  const rows = unwrap(await (me.admin ? q.not('teacher_id', 'is', null) : q.eq('teacher_id', me.id))) as unknown as (Required<AdminSubject> & {
    chapters: { lessons: unknown[] }[]
  })[]
  const people = me.admin ? await getStudentsByIds(rows.map((r) => r.teacher_id!)) : null
  return rows.map(({ chapters, ...subject }) => {
    const p = people?.get(subject.teacher_id!)
    return {
      subject,
      chapters: chapters.length,
      lessons: chapters.reduce((n, c) => n + c.lessons.length, 0),
      author: p ? `${p.name} ${p.surname}`.trim() : null,
    }
  })
}

// ---------- Задания ----------

export type AssignmentRow = Assignment & ListExtra & { assignment_tasks: Count; assignment_results: Count }

export const listAssignments = (me: Me): Promise<AssignmentRow[]> =>
  list<AssignmentRow>('assignments', 'assignment_tasks(count), assignment_results(count)', me)
export const getAssignment = async (id: number): Promise<Assignment> =>
  unwrap(await supabase.from('assignments').select('*').eq('id', id).single())
export const saveAssignment = (a: Partial<Assignment>) => save('assignments', a) as Promise<Assignment>
export const deleteAssignment = (id: number) => remove('assignments', id)

export async function getQuestions(assignmentId: number): Promise<TaskRow[]> {
  const rows = unwrap(
    await supabase
      .from('assignment_tasks')
      .select('id, sort, type, prompt, question, payload, assignment_task_answers(answer)')
      .eq('assignment_id', assignmentId)
      .order('sort')
      .order('id'),
  ) as unknown as (Omit<TaskRow, 'answer'> & { assignment_task_answers: { answer: unknown } | null })[]
  return rows.map(({ assignment_task_answers: a, ...t }) => ({ ...t, answer: a?.answer ?? null }))
}

export async function saveQuestion(assignmentId: number, draft: TaskDraft, answer: unknown) {
  const saved = await save('assignment_tasks', { ...draft, assignment_id: assignmentId })
  const { error } = await supabase.from('assignment_task_answers').upsert({ task_id: saved.id, answer }, { onConflict: 'task_id' })
  if (error) {
    // вопрос без ответа ученик не смог бы пройти
    if (!draft.id) await remove('assignment_tasks', saved.id).catch(() => {})
    throw new Error(error.message)
  }
}
export const deleteQuestion = (id: number) => remove('assignment_tasks', id)

export interface AssignmentReportRow {
  name: string
  surname: string
  grade: number
  correct: number
  total: number
  completed_at: string
}
export const getAssignmentReport = async (id: number): Promise<AssignmentReportRow[]> =>
  unwrap(await supabase.rpc('assignment_report', { p_assignment_id: id }))

// ---------- Карточки ----------

export type DeckRow = Deck & ListExtra & { cards: Count }

export const listDecks = (me: Me): Promise<DeckRow[]> => list<DeckRow>('card_decks', 'cards(count)', me)
export const getDeck = async (id: number): Promise<Deck> => unwrap(await supabase.from('card_decks').select('*').eq('id', id).single())
export const saveDeck = (d: Partial<Deck>) => save('card_decks', d) as Promise<Deck>
export const deleteDeck = (id: number) => remove('card_decks', id)

/** карточка в редакторе; без id — ещё не сохранена */
export interface CardDraft {
  id?: number
  front: string
  back: string
}

export const getCards = async (deckId: number): Promise<CardDraft[]> =>
  unwrap(await supabase.from('cards').select('id, front, back').eq('deck_id', deckId).order('sort').order('id'))

// Сохраняет набор целиком в порядке списка. Новые карточки вставляются последними, одним запросом:
// если связь оборвётся раньше, повторное сохранение не создаст дублей.
export async function saveCards(deckId: number, cards: CardDraft[], removed: number[]) {
  const rows = cards.map((c, i) => ({ id: c.id, deck_id: deckId, sort: i + 1, front: c.front.trim(), back: c.back.trim() }))
  if (removed.length) unwrap(await supabase.from('cards').delete().in('id', removed))
  const old = rows.filter((r) => r.id)
  if (old.length) unwrap(await supabase.from('cards').upsert(old))
  const fresh = rows.filter((r) => !r.id).map(({ id: _id, ...r }) => r)
  if (fresh.length) unwrap(await supabase.from('cards').insert(fresh))
}

export interface DeckReportRow {
  name: string
  surname: string
  grade: number
  known: number
  seen: number
  last_at: string
}
export const getDeckReport = async (id: number): Promise<DeckReportRow[]> => unwrap(await supabase.rpc('deck_report', { p_deck_id: id }))
