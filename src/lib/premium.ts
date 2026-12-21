// Premium: 1 990 ₸ в месяц. Открывает недельный тест и предметы с пометкой premium (миграция 0012).
// Оплата пока демонстрационная: buy_premium_demo включает Premium на 30 дней без списания денег.
// Когда подключим Kaspi Pay, здесь появится настоящий платёж, а PAYMENT_DEMO станет false.
import { supabase } from './supabase'
import type { Profile } from './types'

export const PREMIUM_PRICE = 1990
export const PREMIUM_DAYS = 30
export const PAYMENT_DEMO = true

export const priceText = `${new Intl.NumberFormat('ru-RU').format(PREMIUM_PRICE)} ₸`

export function isPremium(profile: Pick<Profile, 'premium_until'> | null | undefined, now = Date.now()) {
  return !!profile?.premium_until && new Date(profile.premium_until).getTime() > now
}

export const premiumDate = (iso: string) =>
  new Date(iso).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' })

// ошибка сервера «нужен Premium» (complete_lesson, start_weekly_test)
export const needsPremium = (e: unknown) => e instanceof Error && e.message.includes('premium_required')

export async function buyPremiumDemo(): Promise<string> {
  const { data, error } = await supabase.rpc('buy_premium_demo')
  if (error) throw new Error(error.message.includes('already_premium') ? 'already_premium' : 'payment_failed')
  return (data as { premium_until: string }).premium_until
}

export async function cancelPremiumDemo() {
  const { error } = await supabase.rpc('cancel_premium_demo')
  if (error) throw new Error('cancel_failed')
}

export async function lessonNeedsPremium(lessonId: number): Promise<boolean> {
  const { data, error } = await supabase.rpc('lesson_needs_premium', { p_lesson_id: lessonId })
  if (error) throw new Error(error.message)
  return !!data
}
