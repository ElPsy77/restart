export type Role = 'boy' | 'girl'

export interface Profile {
  id: string
  name: string
  surname: string
  phone: string
  role: Role
  grade: number
  streak: number
  coins: number
  points: number
  multiplier: number
  balance: number
  last_active_date: string | null
  premium_until?: string | null // Premium активен, пока эта дата в будущем
}

export interface Subject {
  id: number
  slug: string
  title: string
  icon: string
  premium?: boolean // открыт только с Premium
}

export interface Material {
  type: 'pdf' | 'image'
  title: string
  url: string
  size?: string
}

export interface Lesson {
  id: number
  chapter_id: number
  number: number
  title: string
  video_url: string | null
  reward: number
  materials?: Material[]
}

export interface Chapter {
  id: number
  subject_id: number
  number: number
  topic_number: number
  title: string
  slogan: string
  character: 'abai' | 'ahmet' | 'shoqan' | 'myrzhakyp'
  color: 'blue' | 'yellow' | 'green' | 'purple'
  lessons: Lesson[]
}

export interface LessonProgress {
  lesson_id: number
  video_watched: boolean
  completed: boolean
  correct: number
  total: number
}

export type TaskType = 'choice' | 'input' | 'match' | 'letters'

export interface Task {
  id: number
  /** null — вопрос из задания преподавателя */
  lesson_id: number | null
  sort: number
  type: TaskType
  prompt: string
  question: string | null
  payload: {
    options?: string[]
    left?: string[]
    right?: string[]
    letters?: string[]
    placeholder?: string
    /** картинка к заданию (URL) */
    image?: string
    /** аудио к заданию (URL) */
    audio?: string
  }
}

export interface CheckResult {
  correct: boolean
  answer: unknown
}

export interface LessonResult {
  correct: number
  total: number
  coins: number
  streak: number
  points?: number
  /** номер пройденного урока в разделе («деңгей») */
  level?: number
  /** это был последний урок раздела */
  last?: boolean
}

/** то, что экран результата получает через history.state */
export interface ResultState extends LessonResult {
  kind?: 'lesson' | 'weekly' | 'assignment'
  lessonId?: number
}

export interface NewsItem {
  id: number
  category: string
  color: 'blue' | 'yellow' | 'green' | 'purple'
  title: string
  body: string
  image_url: string | null
  published_at: string
}

export interface AppNotification {
  id: number
  kind: 'info' | 'star'
  title: string
  body: string
  created_at: string
  read: boolean
}

export interface WeeklyTest {
  id: number
  task_ids: number[]
  total: number
  correct: number | null
  points: number | null
  completed_at: string | null
}

export interface TrajectoryRow {
  subject_id: number
  title: string
  chapter_number: number
  lessons_total: number
  lessons_done: number
  tasks_total: number
  tasks_correct: number
}

export type LeaderPeriod = 'week' | 'month' | 'all'

export interface Transaction {
  id: number
  title: string
  amount: number
  kind: 'cashback' | 'streak' | 'withdraw' | 'income'
  created_at: string
}

export interface LeaderRow {
  id: string
  name: string
  surname: string
  points: number
  streak: number
  role: Role
}
