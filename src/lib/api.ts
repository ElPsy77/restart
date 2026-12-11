import { supabase } from './supabase'
import { normalizePhone, phoneToEmail } from './phone'
import type {
  Chapter,
  CheckResult,
  LeaderRow,
  LessonProgress,
  LessonResult,
  Profile,
  Role,
  Subject,
  Task,
  Transaction,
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

export async function signOut() {
  await supabase.auth.signOut()
}

export async function deleteAccount() {
  const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' })
  if (error) throw new Error('delete_failed')
  await supabase.auth.signOut({ scope: 'local' })
}

// ---------- Data ----------

export async function getProfile(userId: string): Promise<Profile> {
  return unwrap(await supabase.from('profiles').select('*').eq('id', userId).single())
}

export async function updateProfile(userId: string, patch: Partial<Pick<Profile, 'name' | 'surname' | 'grade' | 'role'>>) {
  unwrap(await supabase.from('profiles').update(patch).eq('id', userId))
}

export async function getSubjects(): Promise<Subject[]> {
  return unwrap(await supabase.from('subjects').select('id, slug, title, icon').order('sort'))
}

export async function getChapters(subjectId: number, grade: number): Promise<Chapter[]> {
  const rows = unwrap(
    await supabase
      .from('chapters')
      .select('id, subject_id, number, topic_number, title, slogan, character, color, lessons(id, chapter_id, number, title, video_url, reward)')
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

export async function getLeaderboard(grade: number): Promise<LeaderRow[]> {
  return unwrap(await supabase.rpc('leaderboard', { p_grade: grade }))
}
