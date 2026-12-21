// Расписание и текст напоминаний о стрике. Без зависимостей, чтобы проверять тестами.
// Текст тот же, что в supabase/functions/streak-reminders/handler.ts.

export const REMIND_HOUR = 19

const utcDate = (d: Date, shiftDays = 0) => new Date(d.getTime() + shiftDays * 86_400_000).toISOString().slice(0, 10)

// Стрик ещё жив, если последний урок был накануне: в этот день его можно сохранить.
export function reminderText(streak: number, lastActive: string | null, at: Date) {
  if (streak > 0 && lastActive === utcDate(at, -1)) {
    return { title: '🔥 Стрикіңді сақта!', body: `Бүгін бір сабақ өтсең, ${streak} күндік стрик үзілмейді.` }
  }
  return { title: 'Restart 📚', body: 'Бүгін бір сабақ өтіп, жаңа стрик баста!' }
}

// Локальные напоминания на телефоне: в 19:00 по времени устройства на ближайшие дни
// (по одному id на день), кроме дней, когда урок уже пройден. Даты в UTC, как в базе.
export function localSchedule(profile: { streak: number; last_active_date: string | null }, now: Date, ids: number[]) {
  const list: { id: number; at: Date; title: string; body: string }[] = []
  ids.forEach((id, i) => {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, REMIND_HOUR, 0, 0)
    if (at <= now) return
    if (profile.last_active_date === utcDate(at)) return
    list.push({ id, at, ...reminderText(profile.streak, profile.last_active_date, at) })
  })
  return list
}
