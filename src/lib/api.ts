import { supabase } from './supabase'
import { normalizePhone, phoneToEmail } from './phone'
import { forgetDevice } from './push'
import type {
  AppNotification,
  Chapter,
  CheckResult,
  LeaderPeriod,
  LeaderRow,
  Lesson,
  LessonProgress,
  LessonResult,
  NewsItem,
  Profile,
  Role,
  Subject,
  Task,
  TrajectoryRow,
  Transaction,
  WeeklyTest,
} from './types'

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data as T
}

// ---------- Auth ----------

export async function signIn(phone: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email: phoneToEmail(phone), password })
  if (error) throw new Error('invalid_credentials')
}

export interface RegisterInput {
  name: string
  surname: string
  phone: string
  role: Role
  grade: number
  password: string
}

export async function register(input: RegisterInput) {
  const { data, error } = await supabase.functions.invoke('register', {
    body: { ...input, phone: normalizePhone(input.phone) },
  })
  if (error) {
    // FunctionsHttpError содержит тело ответа с кодом ошибки
    let code = 'create_failed'
    try {
      const body = await (error as { context?: Response }).context?.json()
      if (body?.error) code = body.error
    } catch {
      /* ignore */
    }
    throw new Error(code)
  }
  if (!data?.ok) throw new Error('create_failed')
  await signIn(input.phone, input.password)
}

// ---------- Восстановление пароля через Telegram-бота (edge-функция reset-password) ----------

// Ошибка edge-функции: message — код ошибки (wrong_code, wait…), data — остальные поля ответа
export class FnError extends Error {
  data: Record<string, unknown>
  constructor(code: string, data: Record<string, unknown> = {}) {
    super(code)
    this.data = data
  }
}

async function callResetFn<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('reset-password', { body })
  if (error) {
    let payload: Record<string, unknown> = {}
    try {
      payload = (await (error as { context?: Response }).context?.json()) ?? {}
    } catch {
      /* ignore */
    }
    throw new FnError(typeof payload.error === 'string' ? payload.error : 'network', payload)
  }
  return data as T
}

// Включено ли восстановление (задан ли токен бота). Любая ошибка = выключено.
export async function getResetConfig(): Promise<{ enabled: boolean }> {
  try {
    const res = await callResetFn<{ enabled?: boolean }>({ action: 'config' })
    return { enabled: !!res?.enabled }
  } catch {
    return { enabled: false }
  }
}

// Ссылка на бота: t.me/<бот>?start=<одноразовый токен>
export async function startTelegramReset(phone: string): Promise<{ link: string; retryAfter: number }> {
  const res = await callResetFn<{ link: string; retry_after?: number }>({ action: 'send', phone: normalizePhone(phone) })
  return { link: res.link, retryAfter: res?.retry_after ?? 60 }
}

export async function resetPassword(phone: string, code: string, password: string) {
  await callResetFn({ action: 'reset', phone: normalizePhone(phone), code, password })
}

export async function signOut() {
  await forgetDevice({ server: true })
  await supabase.auth.signOut()
}

export async function deleteAccount() {
  const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' })
  if (error) throw new Error('delete_failed')
  await forgetDevice({ server: false })
  await supabase.auth.signOut({ scope: 'local' })
}

// ---------- Data ----------

export async function getProfile(userId: string): Promise<Profile> {
  return unwrap(await supabase.from('profiles').select('*').eq('id', userId).single())
}

export async function updateProfile(userId: string, patch: Partial<Pick<Profile, 'name' | 'surname' | 'grade' | 'role'>>) {
  unwrap(await supabase.from('profiles').update(patch).eq('id', userId))
}

// Только предметы, в которых для этого класса есть хотя бы один урок:
// пустые предметы (например, только что созданные в админке) ученикам не показываем.
export async function getSubjects(grade: number): Promise<Subject[]> {
  type Row = Subject & { published?: boolean; chapters: { grade: number | null; lessons: { id: number }[] }[] }
  const rows = unwrap(await supabase.from('subjects').select('*, chapters(grade, lessons(id))').order('sort').order('id')) as Row[]
  return rows
    // черновик преподавателя база отдаёт только автору и администратору; в приложении не показываем и им
    .filter((s) => s.published !== false && s.chapters.some((c) => (c.grade == null || c.grade === grade) && c.lessons.length > 0))
    .map(({ id, slug, title, icon, premium }) => ({ id, slug, title, icon, premium }))
}

export async function getChapters(subjectId: number, grade: number): Promise<Chapter[]> {
  const rows = unwrap(
    await supabase
      .from('chapters')
      .select('id, subject_id, number, topic_number, title, slogan, character, color, lessons(id, chapter_id, number, title, video_url, reward, materials)')
      .eq('subject_id', subjectId)
      .or(`grade.is.null,grade.eq.${grade}`)
      .order('sort'),
  ) as Chapter[]
  rows.forEach((c) => c.lessons.sort((a, b) => a.number - b.number))
  return rows
}

export async function getProgress(): Promise<LessonProgress[]> {
  return unwrap(await supabase.from('lesson_progress').select('lesson_id, video_watched, completed, correct, total'))
}

export async function getTasks(lessonId: number): Promise<Task[]> {
  return unwrap(await supabase.from('tasks').select('*').eq('lesson_id', lessonId).order('sort'))
}

export async function checkTask(taskId: number, answer: unknown): Promise<CheckResult> {
  return unwrap(await supabase.rpc('check_task', { p_task_id: taskId, p_answer: answer }))
}

export async function markVideoWatched(lessonId: number) {
  unwrap(await supabase.rpc('mark_video_watched', { p_lesson_id: lessonId }))
}

export async function completeLesson(lessonId: number): Promise<LessonResult> {
  return unwrap(await supabase.rpc('complete_lesson', { p_lesson_id: lessonId }))
}

export async function getTransactions(): Promise<Transaction[]> {
  return unwrap(
    await supabase.from('balance_transactions').select('id, title, amount, kind, created_at').order('created_at', { ascending: false }).limit(50),
  )
}

export async function requestWithdraw(amount: number) {
  unwrap(await supabase.rpc('request_withdraw', { p_amount: amount }))
}

export async function getLeaderboard(grade: number, period: LeaderPeriod = 'all'): Promise<LeaderRow[]> {
  return unwrap(await supabase.rpc('leaderboard', { p_grade: grade, p_period: period }))
}

export async function changePassword(phone: string, current: string, next: string) {
  // проверяем текущий пароль повторным входом
  const check = await supabase.auth.signInWithPassword({ email: phoneToEmail(phone), password: current })
  if (check.error) throw new Error('wrong_password')
  const { error } = await supabase.auth.updateUser({ password: next })
  if (error) throw new Error(error.message)
}

// ---------- Видеоурок ----------

export interface LessonWithChapter extends Lesson {
  chapters: { number: number; topic_number: number } | null
}

export async function getLesson(id: number): Promise<LessonWithChapter> {
  return unwrap(await supabase.from('lessons').select('*, chapters(number, topic_number)').eq('id', id).single())
}

// Есть ли у урока что показать до заданий: видео или материалы
export const hasIntro = (l: Pick<Lesson, 'video_url' | 'materials'>) => !!l.video_url || (l.materials?.length ?? 0) > 0

// id уроков с видео или материалами — для кнопки «Видео» на экране заданий
export async function getLessonsWithIntro(ids: number[]): Promise<Set<number>> {
  if (ids.length === 0) return new Set()
  const rows = unwrap(await supabase.from('lessons').select('id, video_url, materials').in('id', ids)) as Pick<Lesson, 'id' | 'video_url' | 'materials'>[]
  return new Set(rows.filter(hasIntro).map((l) => l.id))
}

export async function getLessonProgress(lessonId: number): Promise<LessonProgress | null> {
  return unwrap(
    await supabase.from('lesson_progress').select('lesson_id, video_watched, completed, correct, total').eq('lesson_id', lessonId).maybeSingle(),
  )
}

// ---------- Новости и уведомления ----------

export async function getNews(): Promise<NewsItem[]> {
  return unwrap(await supabase.from('news').select('*').order('published_at', { ascending: false }).limit(50))
}

export async function getNotifications(): Promise<AppNotification[]> {
  const [list, reads] = await Promise.all([
    supabase.from('notifications').select('id, kind, title, body, created_at').order('created_at', { ascending: false }).limit(50),
    supabase.from('notification_reads').select('notification_id'),
  ])
  const read = new Set(unwrap(reads).map((r: { notification_id: number }) => r.notification_id))
  return unwrap(list).map((n: Omit<AppNotification, 'read'>) => ({ ...n, read: read.has(n.id) }))
}

export async function markNotificationsRead() {
  unwrap(await supabase.rpc('mark_notifications_read'))
}

// ---------- Сообщение об ошибке в задании ----------

export async function reportTask(taskId: number | null, message: string) {
  unwrap(await supabase.from('task_reports').insert({ task_id: taskId, message }))
}

// ---------- Недельный тест и траектория ----------

// понедельник текущей недели (YYYY-MM-DD, по местному времени)
function weekStart() {
  const d = new Date()
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7))
  return `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`
}

export async function getThisWeekTest(): Promise<WeeklyTest | null> {
  return unwrap(await supabase.from('weekly_tests').select('*').eq('week_start', weekStart()).maybeSingle())
}

export async function startWeeklyTest(): Promise<WeeklyTest | null> {
  return unwrap(await supabase.rpc('start_weekly_test'))
}

export async function getTasksByIds(ids: number[]): Promise<Task[]> {
  const rows = unwrap(await supabase.from('tasks').select('*').in('id', ids)) as Task[]
  return ids.map((id) => rows.find((t) => t.id === id)).filter((t): t is Task => !!t)
}

export async function completeWeeklyTest(testId: number): Promise<LessonResult> {
  return unwrap(await supabase.rpc('complete_weekly_test', { p_test_id: testId }))
}

export async function getTrajectory(): Promise<TrajectoryRow[]> {
  return unwrap(await supabase.rpc('trajectory'))
}
