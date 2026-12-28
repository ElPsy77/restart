// Запросы админки. Права проверяет база: писать могут только пользователи из таблицы admins
// (миграция supabase/migrations/0006_admin.sql).
import { supabase } from '../lib/supabase'
import type { AppNotification, Chapter, Material, NewsItem, Profile, Task, TaskType } from '../lib/types'

export function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data as T
}

export async function isAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_admin')
  return !error && data === true
}

// ---------- Главная ----------

async function headCount(query: PromiseLike<{ count: number | null; error: { message: string } | null }>) {
  const { count, error } = await query
  if (error) throw new Error(error.message)
  return count ?? 0
}

export async function getStats() {
  const head = { count: 'exact' as const, head: true }
  const [students, lessons, tasks] = await Promise.all([
    headCount(supabase.from('profiles').select('*', head)),
    headCount(supabase.from('lessons').select('*', head)),
    headCount(supabase.from('tasks').select('*', head)),
  ])
  return { students, lessons, tasks }
}

/** что ждёт решения администратора: числа в меню и на главной */
export async function getPending() {
  const head = { count: 'exact' as const, head: true }
  const [reports, withdrawals] = await Promise.all([
    headCount(supabase.from('task_reports').select('*', head).is('resolved_at', null)),
    headCount(supabase.from('withdraw_requests').select('*', head).eq('status', 'pending')),
  ])
  return { reports, withdrawals }
}

// ---------- Аналитика ----------

export interface Analytics {
  totals: {
    students: number
    new_7d: number
    active_7d: number
    started: number
    completed: number
    lessons_completed: number
  }
  signups: { day: string; count: number }[]
  lessons: { id: number; subject: string; chapter: string; number: number; title: string; started: number; completed: number }[]
}

// Считает база (функция admin_analytics, миграция 0007_analytics.sql); демо-одноклассники не учитываются
export const getAnalytics = async (days: number): Promise<Analytics> =>
  unwrap(await supabase.rpc('admin_analytics', { p_days: days }))

// ---------- Контент ----------

export interface AdminSubject {
  id?: number
  slug: string
  title: string
  icon: string
  sort: number
  premium?: boolean // открыт только с Premium
  teacher_id?: string | null // чей предмет; null — общий, его ведёт администратор
  published?: boolean // false — черновик преподавателя, ученики не видят
}

export interface AdminChapter {
  id?: number
  subject_id: number
  grade: number | null
  number: number
  topic_number: number
  title: string
  slogan: string
  character: Chapter['character']
  color: Chapter['color']
  sort: number
}

export interface AdminLesson {
  id?: number
  chapter_id: number
  number: number
  title: string
  video_url: string | null
  reward: number
  materials: Material[]
}

export interface AdminTask {
  id?: number
  lesson_id: number
  sort: number
  type: TaskType
  prompt: string
  question: string | null
  payload: Task['payload']
}

// вставка или обновление строки (по id) с возвратом сохранённой строки
export async function save<T extends { id?: number }>(table: string, row: T): Promise<T & { id: number }> {
  const { id, ...rest } = row as T & Record<string, unknown>
  const values = rest as Record<string, unknown>
  const res = id
    ? await supabase.from(table).update(values).eq('id', id).select().single()
    : await supabase.from(table).insert(values).select().single()
  return unwrap(res) as T & { id: number }
}

export async function remove(table: string, id: number) {
  unwrap(await supabase.from(table).delete().eq('id', id))
}

export const getSubjects = async (): Promise<Required<AdminSubject>[]> =>
  unwrap(await supabase.from('subjects').select('*').order('sort').order('id'))

export interface SubjectRow {
  subject: Required<AdminSubject>
  chapters: number
  lessons: number
  /** имя преподавателя; у общих предметов пусто */
  author: string | null
}
/** список для панелей: преподавателю — его предметы, администратору — все */
export async function listSubjects(teacherId?: string): Promise<SubjectRow[]> {
  const q = supabase.from('subjects').select('*, chapters(lessons(id))').order('sort').order('id')
  const rows = unwrap(await (teacherId ? q.eq('teacher_id', teacherId) : q)) as (Required<AdminSubject> & { chapters: { lessons: unknown[] }[] })[]
  const people = teacherId ? null : await getStudentsByIds(rows.flatMap((r) => r.teacher_id ?? []))
  return rows.map(({ chapters, ...subject }) => {
    const p = subject.teacher_id ? people?.get(subject.teacher_id) : undefined
    return {
      subject,
      chapters: chapters.length,
      lessons: chapters.reduce((n, c) => n + c.lessons.length, 0),
      author: p ? `${p.name} ${p.surname}`.trim() : null,
    }
  })
}
export const saveSubject = (s: AdminSubject) => save('subjects', s)
export const deleteSubject = (id: number) => remove('subjects', id)

export const getSubject = async (id: number): Promise<Required<AdminSubject>> =>
  unwrap(await supabase.from('subjects').select('*').eq('id', id).single())

export const getChapter = async (id: number): Promise<Required<AdminChapter>> =>
  unwrap(await supabase.from('chapters').select('*').eq('id', id).single())
export const saveChapter = (c: AdminChapter) => save('chapters', c)
export const deleteChapter = (id: number) => remove('chapters', id)

/** предмет одной страницей: главы, в них уроки с числом заданий */
export type LessonRow = Pick<Required<AdminLesson>, 'id' | 'number' | 'title' | 'video_url'> & { tasks: number }
export type ChapterRow = Required<AdminChapter> & { lessons: LessonRow[] }
export async function getChapterTree(subjectId: number): Promise<ChapterRow[]> {
  const rows = unwrap(
    await supabase
      .from('chapters')
      .select('*, lessons(id, number, title, video_url, tasks(count))')
      .eq('subject_id', subjectId)
      .order('sort')
      .order('number')
      .order('number', { referencedTable: 'lessons' }),
  ) as (Required<AdminChapter> & { lessons: (Omit<LessonRow, 'tasks'> & { tasks: { count: number }[] })[] })[]
  return rows.map((c) => ({ ...c, lessons: c.lessons.map((l) => ({ ...l, tasks: l.tasks[0]?.count ?? 0 })) }))
}
export const getLesson = async (id: number): Promise<Required<AdminLesson>> =>
  unwrap(await supabase.from('lessons').select('*').eq('id', id).single())
export const saveLesson = (l: AdminLesson) => save('lessons', l)
export const deleteLesson = (id: number) => remove('lessons', id)

export async function getTasks(lessonId: number): Promise<(Required<AdminTask> & { answer: unknown })[]> {
  const tasks = unwrap(await supabase.from('tasks').select('*').eq('lesson_id', lessonId).order('sort').order('id')) as Required<AdminTask>[]
  if (tasks.length === 0) return []
  const answers = unwrap(
    await supabase.from('task_answers').select('task_id, answer').in('task_id', tasks.map((t) => t.id)),
  ) as { task_id: number; answer: unknown }[]
  return tasks.map((t) => ({ ...t, answer: answers.find((a) => a.task_id === t.id)?.answer ?? null }))
}

export async function saveTask(task: AdminTask, answer: unknown) {
  const saved = await save('tasks', task)
  unwrap(await supabase.from('task_answers').upsert({ task_id: saved.id, answer }, { onConflict: 'task_id' }))
  return saved
}
export const deleteTask = (id: number) => remove('tasks', id)

// ---------- Новости и уведомления ----------

export const getAllNews = async (): Promise<NewsItem[]> =>
  unwrap(await supabase.from('news').select('*').order('published_at', { ascending: false }))
export const saveNews = (n: Omit<NewsItem, 'id'> & { id?: number }) => save('news', n)
export const deleteNews = (id: number) => remove('news', id)

export type AdminNotification = Omit<AppNotification, 'read'> & { user_id: string | null }
export const getAllNotifications = async (): Promise<AdminNotification[]> =>
  unwrap(await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(200))
export const saveNotification = (n: Omit<AdminNotification, 'id' | 'created_at'> & { id?: number }) => save('notifications', n)
export const deleteNotification = (id: number) => remove('notifications', id)

// ---------- Ученики ----------

export type Student = Profile & { created_at: string }

export async function getStudents(search = ''): Promise<Student[]> {
  let q = supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(200)
  const s = search.trim().replace(/[%,()]/g, '')
  if (s) {
    const digits = s.replace(/\D/g, '')
    q = q.or([`name.ilike.%${s}%`, `surname.ilike.%${s}%`, digits ? `phone.ilike.%${digits}%` : ''].filter(Boolean).join(','))
  }
  return unwrap(await q)
}

export async function getStudentsByIds(ids: string[]): Promise<Map<string, Student>> {
  if (ids.length === 0) return new Map()
  const rows = unwrap(await supabase.from('profiles').select('*').in('id', [...new Set(ids)])) as Student[]
  return new Map(rows.map((r) => [r.id, r]))
}

export async function findStudentByPhone(phone: string): Promise<Student | null> {
  const digits = phone.replace(/\D/g, '')
  const normalized = digits.length === 10 ? `7${digits}` : `7${digits.slice(-10)}`
  return unwrap(await supabase.from('profiles').select('*').eq('phone', normalized).maybeSingle())
}

export async function creditStudent(userId: string, amount: number, title: string) {
  unwrap(await supabase.rpc('admin_credit', { p_user: userId, p_amount: amount, p_title: title }))
}

// ---------- Преподаватели (панель /teacher, миграция 0014_teachers.sql) ----------

export interface Teacher {
  user_id: string
  created_at: string
  profile?: Student
}

export async function getTeachers(): Promise<Teacher[]> {
  const rows = unwrap(await supabase.from('teachers').select('*').order('created_at')) as Teacher[]
  const people = await getStudentsByIds(rows.map((r) => r.user_id))
  return rows.map((r) => ({ ...r, profile: people.get(r.user_id) }))
}

export async function addTeacher(userId: string) {
  unwrap(await supabase.from('teachers').upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true }))
}
export async function removeTeacher(userId: string) {
  unwrap(await supabase.from('teachers').delete().eq('user_id', userId))
}

// ---------- Сообщения об ошибках ----------

export interface Report {
  id: number
  user_id: string
  task_id: number | null
  message: string
  created_at: string
  resolved_at: string | null
  tasks: { id: number; prompt: string; question: string | null; lesson_id: number } | null
}

export async function getReports(onlyOpen: boolean): Promise<Report[]> {
  let q = supabase.from('task_reports').select('*, tasks(id, prompt, question, lesson_id)').order('created_at', { ascending: false }).limit(200)
  if (onlyOpen) q = q.is('resolved_at', null)
  return unwrap(await q)
}

export async function setReportResolved(id: number, resolved: boolean) {
  unwrap(await supabase.from('task_reports').update({ resolved_at: resolved ? new Date().toISOString() : null }).eq('id', id))
}
export const deleteReport = (id: number) => remove('task_reports', id)

// ---------- Заявки на вывод ----------

export interface Withdrawal {
  id: number
  user_id: string
  amount: number
  status: 'pending' | 'approved' | 'rejected'
  created_at: string
}

export async function getWithdrawals(onlyPending: boolean): Promise<Withdrawal[]> {
  let q = supabase.from('withdraw_requests').select('*').order('created_at', { ascending: false }).limit(200)
  if (onlyPending) q = q.eq('status', 'pending')
  return unwrap(await q)
}

export async function resolveWithdrawal(id: number, approve: boolean) {
  unwrap(await supabase.rpc('admin_resolve_withdraw', { p_id: id, p_approve: approve }))
}

// ---------- Файлы ----------

export function formatSize(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

const MAX_FILE_MB = 50 // ограничение бакета content

// загрузка в публичный бакет content; возвращает ссылку на файл
export async function uploadFile(file: File, folder: string): Promise<{ url: string; size: string }> {
  if (file.size > MAX_FILE_MB * 1024 * 1024)
    throw new Error(`Файл больше ${MAX_FILE_MB} МБ.${file.type.startsWith('video/') ? ' Загрузите видео на YouTube и вставьте ссылку.' : ''}`)
  const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : 'bin'
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await supabase.storage.from('content').upload(path, file, { contentType: file.type || undefined })
  if (error) throw new Error(error.message)
  const { data } = supabase.storage.from('content').getPublicUrl(path)
  return { url: data.publicUrl, size: formatSize(file.size) }
}
