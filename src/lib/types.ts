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
}

export interface Subject {
  id: number
  slug: string
  title: string
  icon: string
}

export interface Lesson {
  id: number
  chapter_id: number
  number: number
  title: string
  video_url: string | null
  reward: number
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
  lesson_id: number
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
}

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
