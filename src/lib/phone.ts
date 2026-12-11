/** Оставляет только цифры и приводит к формату 7XXXXXXXXXX (Казахстан). */
export function normalizePhone(input: string): string {
  let d = input.replace(/\D/g, '')
  if (d.startsWith('8') && d.length === 11) d = '7' + d.slice(1)
  if (d.length === 10) d = '7' + d
  return d
}

export function isValidPhone(input: string): boolean {
  return /^7\d{10}$/.test(normalizePhone(input))
}

/** Маска ввода: +7 (7XX) XXX-XX-XX */
export function formatPhone(input: string): string {
  // "+7" — фиксированный префикс; пользователь вводит 10 цифр номера (7XX XXX XX XX)
  let p = input.replace(/\D/g, '')
  if (input.trim().startsWith('+7')) p = p.slice(1)
  else if (p.length === 11 && /^[78]/.test(p)) p = p.slice(1)
  p = p.slice(0, 10)
  let out = p ? '+7' : ''
  if (p.length > 0) out += ' (' + p.slice(0, 3)
  if (p.length > 3) out += ') ' + p.slice(3, 6)
  if (p.length > 6) out += '-' + p.slice(6, 8)
  if (p.length > 8) out += '-' + p.slice(8, 10)
  return out
}

/** Аккаунт в Supabase Auth хранится как email на основе телефона. */
export function phoneToEmail(phone: string): string {
  return `${normalizePhone(phone)}@phone.restart.app`
}
