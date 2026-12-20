// Демо-данные для скриншотов магазинов. scripts/screenshots.mjs подменяет ими ответы Supabase,
// поэтому для съёмки не нужен ни вход в аккаунт, ни доступ к базе.
// Контент повторяет supabase/migrations/0002_seed.sql; имена и цифры вымышленные.

export const USER_ID = '00000000-0000-4000-8000-000000000001'

const profile = {
  id: USER_ID,
  name: 'Айару',
  surname: 'Серікқызы',
  phone: '77000000000',
  role: 'girl',
  grade: 7,
  streak: 12,
  coins: 340,
  points: 1280,
  multiplier: 2,
  balance: 2450,
}

const user = {
  id: USER_ID,
  aud: 'authenticated',
  role: 'authenticated',
  email: '77000000000@phone.restart.app',
  app_metadata: { provider: 'email', providers: ['email'] },
  user_metadata: {},
  created_at: '2026-09-01T08:00:00Z',
}

const subjects = [
  { id: 1, slug: 'math', title: 'Математика', icon: 'math' },
  { id: 2, slug: 'literature', title: 'Әдебиет', icon: 'book' },
  { id: 3, slug: 'chemistry', title: 'Химия', icon: 'chemistry' },
  { id: 4, slug: 'english', title: 'Ағылшын тілі', icon: 'book' },
]

const LESSON_TITLES = {
  1: ['Қосу және көбейту', 'Сызықтық теңдеулер', 'Жақшаны ашу', 'Қайталау'],
  2: ['Бөлшек деген не?', 'Бөлшектерді қосу', 'Бөлшектерді көбейту', 'Қайталау'],
  3: ['Fruits', 'Colors', 'Animals', 'Review'],
}

const chapters = [
  { id: 1, subject_id: 1, number: 7, topic_number: 1, title: 'Теңдеулер', slogan: 'Білім таппай мақтанба!', character: 'abai', color: 'blue' },
  { id: 2, subject_id: 1, number: 8, topic_number: 1, title: 'Бөлшектер', slogan: 'Аз аздан үздіксіз', character: 'ahmet', color: 'yellow' },
  { id: 3, subject_id: 4, number: 1, topic_number: 1, title: 'Fruits', slogan: 'Білім таппай мақтанба!', character: 'shoqan', color: 'blue' },
].map((c) => ({
  ...c,
  lessons: LESSON_TITLES[c.id].map((title, i) => ({
    id: (c.id - 1) * 4 + i + 1,
    chapter_id: c.id,
    number: i + 1,
    title,
    video_url: null,
    reward: 10,
  })),
}))

const lessons = chapters.flatMap((c) => c.lessons)

function mathTasks(lessonId, n) {
  const base = (lessonId - 1) * 4
  const k = 4 + n
  return [
    { id: base + 1, sort: 1, type: 'choice', prompt: 'Теңдеуді шеш', question: `${k}x + 10 = ${10 + 3 * k}`, payload: { options: ['x = 3', 'x = 5', 'x = 4', 'x = 2'] }, answer: 'x = 3' },
    { id: base + 2, sort: 2, type: 'input', prompt: 'Есепті шеш', question: `2x = ${2 * (6 + n)},  x = ?`, payload: { placeholder: 'Жауабыңызды жазыңыз' }, answer: [String(6 + n)] },
    { id: base + 3, sort: 3, type: 'match', prompt: 'Сәйкестендір', question: null, payload: { left: ['2 + 3', '4 × 2', '9 − 6', '12 : 3'], right: ['8', '5', '4', '3'] }, answer: [['2 + 3', '5'], ['4 × 2', '8'], ['9 − 6', '3'], ['12 : 3', '4']] },
    { id: base + 4, sort: 4, type: 'choice', prompt: 'Есептеп шығар', question: '15 − 4 × 2 = ?', payload: { options: ['22', '7', '11', '8'] }, answer: '7' },
  ].map((t) => ({ ...t, lesson_id: lessonId }))
}

function englishTasks(lessonId) {
  const base = (lessonId - 1) * 4
  return [
    { id: base + 1, sort: 1, type: 'match', prompt: 'Сәйкестендір', question: null, payload: { left: ['apple', 'banana', 'grape', 'juice'], right: ['банан', 'алма', 'шырын', 'жүзім'] }, answer: [['apple', 'алма'], ['banana', 'банан'], ['grape', 'жүзім'], ['juice', 'шырын']] },
    { id: base + 2, sort: 2, type: 'letters', prompt: 'Сөзді құрастыр', question: 'алма', payload: { letters: ['p', 'a', 'l', 'e', 'p'] }, answer: 'apple' },
    { id: base + 3, sort: 3, type: 'choice', prompt: 'Дұрыс аударманы таңда', question: 'grape', payload: { options: ['алма', 'жүзім', 'банан', 'шырын'] }, answer: 'жүзім' },
    { id: base + 4, sort: 4, type: 'input', prompt: 'Сөйлемді толықтыр', question: 'I like ___ (банан)', payload: { placeholder: 'Жауабыңызды жазыңыз' }, answer: ['banana', 'bananas'] },
  ].map((t) => ({ ...t, lesson_id: lessonId }))
}

// Задания с картинкой и аудио — как в миграции 0003 (первые уроки «Теңдеулер» и «Fruits»)
const mediaTasks = [
  { id: 101, lesson_id: 1, sort: 5, type: 'choice', prompt: 'Периметрін тап', question: 'Тікбұрышты үшбұрыштың қабырғалары: 6 м, 8 м және 10 м', payload: { options: ['24 м', '18 м', '30 м', '16 м'], image: '/demo/triangle.svg' }, answer: '24 м' },
  { id: 102, lesson_id: 9, sort: 5, type: 'choice', prompt: 'Тыңда да, аудармасын таңда', question: null, payload: { options: ['алма', 'жүзім', 'банан', 'шырын'], audio: '/demo/grape.wav' }, answer: 'жүзім' },
]

const tasks = [...lessons.flatMap((l) => (l.chapter_id === 3 ? englishTasks(l.id) : mathTasks(l.id, l.number))), ...mediaTasks]

lessons[0].materials = [
  { type: 'pdf', title: 'Файл', url: '/demo/equations.pdf', size: '2.4 MB' },
  { type: 'image', title: 'Сурет', url: '/demo/equations.svg', size: '4 KB' },
]

const news = [
  { id: 2, category: 'ОҚИҒАЛАР', color: 'yellow', title: 'Ағылшын тілі апталығы басталды', body: 'Ағылшын тілінен жаңа сабақтар мен тапсырмалар қосылды: сөздерді тыңдап, аудармасын табыңыз.', image_url: null, published_at: '2026-12-10T05:00:00Z' },
  { id: 1, category: 'ЖЕТІСТІКТЕР', color: 'blue', title: 'Осы апта жеңімпаздары', body: 'Апта бойы ең көп ұпай жинаған оқушыларды құттықтаймыз! Үздіктер тізімін «Үздіктер» бөлімінен көре аласыз.', image_url: '/demo/news-winners.webp', published_at: '2026-12-08T09:30:00Z' },
]

const notifications = [
  { id: 2, kind: 'info', title: 'Жаңа мүмкіндіктер', body: 'Қосымшада жаңалықтар, апталық тест, аудио және суретті тапсырмалар пайда болды.', created_at: '2026-12-12T04:00:00Z' },
  { id: 1, kind: 'star', title: 'Restart-қа қош келдіңіз!', body: 'Күн сайын бір сабақ өтіп, стрик жинаңыз. Сәттілік!', created_at: '2026-12-01T04:00:00Z' },
]

const trajectory = [
  { subject_id: 1, title: 'Математика', chapter_number: 7, lessons_total: 8, lessons_done: 3, tasks_total: 33, tasks_correct: 9 },
  { subject_id: 4, title: 'Ағылшын тілі', chapter_number: 1, lessons_total: 4, lessons_done: 0, tasks_total: 17, tasks_correct: 0 },
]

const weeklyTest = { id: 1, task_ids: [1, 2, 3, 101, 33], total: 5, correct: null, points: null, completed_at: null, week_start: '2026-12-07' }

const progress = [
  { lesson_id: 1, video_watched: true, completed: true, correct: 4, total: 4 },
  { lesson_id: 2, video_watched: true, completed: true, correct: 3, total: 4 },
  { lesson_id: 5, video_watched: true, completed: true, correct: 2, total: 4 },
  { lesson_id: 9, video_watched: true, completed: false, correct: 0, total: 0 },
]

// Экран «Қайталау»: пройденные уроки с вложенными названиями (клиент сам отберёт слабые, < 80%)
const repeatRows = progress
  .filter((p) => p.completed)
  .map((p) => {
    const lesson = lessons.find((l) => l.id === p.lesson_id)
    const chapter = chapters.find((c) => c.id === lesson.chapter_id)
    const subject = subjects.find((s) => s.id === chapter.subject_id)
    return {
      lesson_id: p.lesson_id,
      correct: p.correct,
      total: p.total,
      lessons: { title: lesson.title, chapters: { number: chapter.number, title: chapter.title, subjects: { title: subject.title } } },
    }
  })

const leaderboard = [
  ['Нұрсұлтан', 'Әбенов', 1840, 21, 'boy'],
  ['Аружан', 'Қасымова', 1715, 9, 'girl'],
  ['Данияр', 'Сейтқали', 1590, 15, 'boy'],
  [profile.name, profile.surname, profile.points, profile.streak, profile.role, USER_ID],
  ['Әлихан', 'Тоқтаров', 1150, 6, 'boy'],
  ['Томирис', 'Бекова', 1020, 4, 'girl'],
  ['Ерасыл', 'Мұратұлы', 940, 3, 'boy'],
  ['Іңкәр', 'Сапарова', 870, 8, 'girl'],
  ['Мирас', 'Жақсылықов', 760, 2, 'boy'],
  ['Дильназ', 'Оспанова', 640, 5, 'girl'],
].map(([name, surname, points, streak, role, id], i) => ({
  id: id ?? `00000000-0000-4000-8000-0000000001${String(i).padStart(2, '0')}`,
  name,
  surname,
  points,
  streak,
  role,
}))

const transactions = [
  { id: 4, title: 'Апталық кэшбек', amount: 500, kind: 'cashback', created_at: '2026-12-08T10:00:00Z' },
  { id: 3, title: 'Стрик бонусы: 7 күн', amount: 200, kind: 'streak', created_at: '2026-12-05T10:00:00Z' },
  { id: 2, title: 'Ақша шығару', amount: -1000, kind: 'withdraw', created_at: '2026-11-28T10:00:00Z' },
  { id: 1, title: 'Олимпиада сыйлығы', amount: 2750, kind: 'income', created_at: '2026-11-20T10:00:00Z' },
]

// ---------- для проверки админки ----------
const students = leaderboard.map((r, i) => ({
  ...r,
  phone: `7700000${String(i).padStart(4, '0')}`,
  grade: 7,
  coins: 300 - i * 20,
  multiplier: 1,
  balance: i === 3 ? profile.balance : 500 * (i % 3),
  created_at: `2026-11-${String(10 + i).padStart(2, '0')}T08:00:00Z`,
}))

const reports = [
  {
    id: 2, user_id: students[1].id, task_id: 3, message: 'Екінші жұпта жауап дұрыс емес сияқты', created_at: '2026-12-14T09:12:00Z', resolved_at: null,
    tasks: { id: 3, prompt: 'Сәйкестендір', question: null, lesson_id: 1 },
  },
  {
    id: 1, user_id: students[4].id, task_id: null, message: 'Видео ашылмайды', created_at: '2026-12-13T17:40:00Z', resolved_at: null,
    tasks: null,
  },
]

const withdrawals = [
  { id: 2, user_id: USER_ID, amount: 1000, status: 'pending', created_at: '2026-12-14T11:00:00Z' },
  { id: 1, user_id: students[1].id, amount: 500, status: 'approved', created_at: '2026-12-02T10:00:00Z' },
]

const ADMIN_COUNTS = {
  '/rest/v1/profiles': 248,
  '/rest/v1/lessons': 12,
  '/rest/v1/tasks': 50,
  '/rest/v1/task_reports': 2,
  '/rest/v1/withdraw_requests': 1,
}

// после урока: 5 из 5, стрик вырос 12 → 13 (поэтому появится поздравление), открылся второй «деңгей»
export const LESSON_RESULT = { correct: 5, total: 5, coins: 10, streak: 13, points: 50, level: 1, last: false }

// Сессия для localStorage: supabase-js читает её при старте и не ходит в сеть, пока не истёк срок
export function demoSession() {
  const exp = Math.floor(Date.now() / 1000) + 365 * 24 * 3600
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  return {
    access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: USER_ID, role: 'authenticated', aud: 'authenticated', exp })}.demo`,
    token_type: 'bearer',
    expires_in: 365 * 24 * 3600,
    expires_at: exp,
    refresh_token: 'demo',
    user,
  }
}

const pairsKey = (pairs) => JSON.stringify(pairs.map((p) => JSON.stringify(p)).sort())

function check(task, given) {
  let correct = false
  if (given != null) {
    if (task.type === 'input') correct = task.answer.some((a) => a.toLowerCase() === String(given).trim().toLowerCase())
    else if (task.type === 'match') correct = pairsKey(given) === pairsKey(task.answer)
    else correct = JSON.stringify(given) === JSON.stringify(task.answer)
  }
  return { correct, answer: task.answer }
}

// Ответ на запрос к Supabase: { status, data }
export function respond({ method = 'GET', url, headers = {}, body }) {
  const u = new URL(url)
  const path = u.pathname
  const q = u.searchParams
  const eq = (key) => q.get(key)?.replace(/^eq\./, '')
  const accept = headers.Accept ?? headers.accept ?? ''
  const single = accept.includes('vnd.pgrst.object')
  const one = (row) => (single ? row : [row])
  const ok = (data) => ({ status: 200, data })

  if (path === '/auth/v1/user') return ok(user)
  if (path.startsWith('/auth/v1/')) return ok({})

  // ---------- админка ----------
  if (method === 'HEAD') return { status: 200, data: null, headers: { 'Content-Range': `*/${ADMIN_COUNTS[path] ?? 0}` } }
  if (path === '/rest/v1/rpc/is_admin') return ok(true)
  if (path === '/rest/v1/profiles' && !single) {
    const ids = q.get('id')?.match(/^in\.\((.*)\)$/)?.[1]?.split(',')
    return ok(ids ? students.filter((s) => ids.includes(s.id)) : students)
  }
  if (path === '/rest/v1/subjects' && q.get('select') === '*') {
    const rows = subjects.map((s, i) => ({ ...s, sort: i + 1 }))
    return ok(eq('id') ? one(rows.find((s) => String(s.id) === eq('id'))) : rows)
  }
  if (path === '/rest/v1/chapters' && q.get('select') === '*') {
    const rows = chapters.map(({ lessons: _l, ...c }, i) => ({ ...c, grade: null, sort: i + 1 }))
    return ok(eq('id') ? one(rows.find((c) => String(c.id) === eq('id'))) : rows.filter((c) => String(c.subject_id) === eq('subject_id')))
  }
  if (path === '/rest/v1/lessons' && eq('chapter_id')) {
    return ok(lessons.filter((l) => String(l.chapter_id) === eq('chapter_id')).map((l) => ({ ...l, materials: l.materials ?? [] })))
  }
  if (path === '/rest/v1/task_answers') {
    const ids = q.get('task_id')?.match(/^in\.\((.*)\)$/)?.[1]?.split(',').map(Number) ?? []
    return ok(tasks.filter((t) => ids.includes(t.id)).map((t) => ({ task_id: t.id, answer: t.answer })))
  }
  if (path === '/rest/v1/task_reports') return ok(reports)
  if (path === '/rest/v1/withdraw_requests') return ok(withdrawals)

  const withoutAnswer = ({ answer: _answer, ...t }) => t

  switch (path) {
    case '/rest/v1/profiles':
      return ok(one(profile))
    case '/rest/v1/subjects':
      // приложение запрашивает предметы вместе с уроками, чтобы скрыть пустые
      if (q.get('select')?.includes('chapters(')) {
        return ok(subjects.map((s) => ({ ...s, chapters: chapters.filter((c) => c.subject_id === s.id).map((c) => ({ grade: null, lessons: c.lessons.map((l) => ({ id: l.id })) })) })))
      }
      return ok(subjects)
    case '/rest/v1/chapters':
      return ok(chapters.filter((c) => String(c.subject_id) === eq('subject_id')))
    case '/rest/v1/lessons': {
      const ids = q.get('id')?.match(/^in\.\((.*)\)$/)?.[1]?.split(',').map(Number)
      if (ids) return ok(lessons.filter((l) => ids.includes(l.id)).map((l) => ({ id: l.id, video_url: l.video_url, materials: l.materials ?? [] })))
      const lesson = lessons.find((l) => String(l.id) === eq('id'))
      const chapter = lesson && chapters.find((c) => c.id === lesson.chapter_id)
      const row = lesson && { ...lesson, materials: lesson.materials ?? [], chapters: { number: chapter.number, topic_number: chapter.topic_number } }
      return ok(one(row ?? null))
    }
    case '/rest/v1/lesson_progress':
      if (q.get('select')?.includes('lessons(')) return ok(repeatRows)
      if (eq('lesson_id')) return ok(one(progress.find((p) => String(p.lesson_id) === eq('lesson_id')) ?? null))
      return ok(progress)
    case '/rest/v1/tasks': {
      const ids = q.get('id')?.match(/^in\.\((.*)\)$/)?.[1]?.split(',').map(Number)
      const list = ids ? tasks.filter((t) => ids.includes(t.id)) : tasks.filter((t) => String(t.lesson_id) === eq('lesson_id'))
      return ok(list.sort((a, b) => a.sort - b.sort).map(withoutAnswer))
    }
    case '/rest/v1/balance_transactions':
      return ok(transactions)
    case '/rest/v1/news':
      return ok(news)
    case '/rest/v1/notifications':
      return ok(notifications)
    case '/rest/v1/notification_reads':
      return ok([])
    case '/rest/v1/weekly_tests':
      return ok(accept.includes('vnd.pgrst.object') ? null : [])
    case '/rest/v1/task_reports':
      return { status: 201, data: null }
    case '/rest/v1/rpc/check_task':
      return ok(check(tasks.find((t) => t.id === body?.p_task_id), body?.p_answer))
    case '/rest/v1/rpc/complete_lesson':
      return ok(LESSON_RESULT)
    case '/rest/v1/rpc/leaderboard':
      return ok(leaderboard)
    case '/rest/v1/rpc/trajectory':
      return ok(trajectory)
    case '/rest/v1/rpc/start_weekly_test':
      return ok(weeklyTest)
    case '/rest/v1/rpc/complete_weekly_test':
      return ok({ correct: 4, total: 5, coins: 0, points: 80, streak: profile.streak })
  }
  if (path.startsWith('/rest/v1/rpc/')) return { status: 204, data: null }
  return ok([])
}
