// Напоминания о стрике: «Стрик туралы еске салу» в профиле.
// Сайт/PWA — Web Push: подписка браузера хранится в базе, edge-функция streak-reminders
// каждый день в 19:00 (Алматы) шлёт напоминание, если ученик сегодня не прошёл урок.
// Android/iOS — локальные уведомления: планируются прямо на телефоне на 7 дней вперёд
// и пересчитываются при каждом открытии приложения и после урока.
import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import { supabase } from './supabase'
import { localSchedule } from './reminderSchedule'
import type { Profile } from './types'

// Публичный ключ VAPID берём из базы: ключи создаёт edge-функция и хранит в Vault.
let publicKeyCache: Uint8Array<ArrayBuffer> | null = null
async function vapidPublicKey(): Promise<Uint8Array<ArrayBuffer>> {
  if (publicKeyCache) return publicKeyCache
  const { data, error } = await supabase.rpc('push_public_key')
  if (error || typeof data !== 'string' || !data) throw new ReminderError('failed')
  publicKeyCache = keyBytes(data)
  return publicKeyCache
}

const NATIVE_FLAG = 'restart.reminders'
const NATIVE_IDS = [7001, 7002, 7003, 7004, 7005, 7006, 7007]

export type ReminderSupport = 'native' | 'web' | 'ios-install' | 'unsupported'
export interface ReminderStatus {
  support: ReminderSupport
  on: boolean
}

export class ReminderError extends Error {
  code: 'denied' | 'unsupported' | 'failed'
  constructor(code: 'denied' | 'unsupported' | 'failed') {
    super(code)
    this.code = code
  }
}

/* ---------- что умеет это устройство ---------- */

function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

function isStandalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

export function reminderSupport(): ReminderSupport {
  if (Capacitor.isNativePlatform()) return 'native'
  const web = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
  // на iPhone Web Push работает только у сайта, добавленного на экран «Домой»
  if (isIos() && !isStandalone()) return 'ios-install'
  return web ? 'web' : 'unsupported'
}

async function swRegistration(): Promise<ServiceWorkerRegistration> {
  const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new ReminderError('unsupported')), 10_000))
  return Promise.race([navigator.serviceWorker.ready, timeout])
}

function keyBytes(base64url: string) {
  const b64 = base64url.replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

function sameKey(a: ArrayBuffer | null | undefined, b: Uint8Array) {
  if (!a) return false
  const x = new Uint8Array(a)
  return x.length === b.length && x.every((v, i) => v === b[i])
}

async function saveSubscription(sub: PushSubscription) {
  const json = sub.toJSON()
  const { error } = await supabase.rpc('save_push_subscription', {
    p_endpoint: sub.endpoint,
    p_p256dh: json.keys?.p256dh ?? '',
    p_auth: json.keys?.auth ?? '',
    p_user_agent: navigator.userAgent,
  })
  if (error) throw new ReminderError('failed')
}

/* ---------- состояние / включить / выключить ---------- */

export async function reminderStatus(): Promise<ReminderStatus> {
  const support = reminderSupport()
  try {
    if (support === 'native') {
      if (localStorage.getItem(NATIVE_FLAG) !== 'on') return { support, on: false }
      const perm = await LocalNotifications.checkPermissions()
      return { support, on: perm.display === 'granted' }
    }
    if (support === 'web') {
      if (Notification.permission !== 'granted') return { support, on: false }
      const reg = await navigator.serviceWorker.getRegistration()
      return { support, on: !!(await reg?.pushManager.getSubscription()) }
    }
  } catch {
    // ничего: считаем выключенным
  }
  return { support, on: false }
}

export async function enableReminders(profile: Profile) {
  const support = reminderSupport()
  if (support === 'native') {
    const perm = await LocalNotifications.requestPermissions()
    if (perm.display !== 'granted') throw new ReminderError('denied')
    localStorage.setItem(NATIVE_FLAG, 'on')
    await scheduleLocal(profile)
    return
  }
  if (support !== 'web') throw new ReminderError('unsupported')

  if (Notification.permission === 'denied') throw new ReminderError('denied')
  const [reg, key] = await Promise.all([swRegistration(), vapidPublicKey()])
  let sub = await reg.pushManager.getSubscription()
  // подписка со старым ключом не сработает: переподписываемся
  if (sub && !sameKey(sub.options.applicationServerKey, key)) {
    await sub.unsubscribe()
    sub = null
  }
  if (!sub) {
    // subscribe сам спрашивает разрешение (Safari разрешает это только по нажатию)
    try {
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
    } catch {
      throw new ReminderError(Notification.permission === 'granted' ? 'failed' : 'denied')
    }
  }
  await saveSubscription(sub)
}

export async function disableReminders() {
  if (reminderSupport() === 'native') {
    localStorage.removeItem(NATIVE_FLAG)
    await LocalNotifications.cancel({ notifications: NATIVE_IDS.map((id) => ({ id })) }).catch(() => {})
    return
  }
  const reg = await navigator.serviceWorker?.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  if (!sub) return
  await supabase.rpc('delete_push_subscription', { p_endpoint: sub.endpoint })
  await sub.unsubscribe()
}

// Выход из аккаунта: чтобы следующий ученик на этом устройстве не получал чужие напоминания.
export async function forgetDevice({ server }: { server: boolean }) {
  try {
    if (reminderSupport() === 'native') {
      localStorage.removeItem(NATIVE_FLAG)
      await LocalNotifications.cancel({ notifications: NATIVE_IDS.map((id) => ({ id })) })
      return
    }
    const reg = await navigator.serviceWorker?.getRegistration()
    const sub = await reg?.pushManager.getSubscription()
    if (!sub) return
    if (server) await supabase.rpc('delete_push_subscription', { p_endpoint: sub.endpoint })
    await sub.unsubscribe()
  } catch {
    // выход не должен ломаться из-за уведомлений
  }
}

// При открытии приложения и после урока: обновить расписание (телефон) или подписку (сайт).
export async function syncReminders(profile: Profile) {
  try {
    const support = reminderSupport()
    if (support === 'native') {
      if (localStorage.getItem(NATIVE_FLAG) === 'on') await scheduleLocal(profile)
      return
    }
    if (support === 'web' && Notification.permission === 'granted') {
      const reg = await navigator.serviceWorker.getRegistration()
      const sub = await reg?.pushManager.getSubscription()
      if (sub && sameKey(sub.options.applicationServerKey, await vapidPublicKey())) await saveSubscription(sub)
    }
  } catch {
    // не мешаем работе приложения
  }
}

/* ---------- локальные уведомления (Android/iOS) ---------- */

async function scheduleLocal(profile: Profile) {
  await LocalNotifications.cancel({ notifications: NATIVE_IDS.map((id) => ({ id })) })
  const list = localSchedule(profile, new Date(), NATIVE_IDS)
  if (!list.length) return
  await LocalNotifications.schedule({
    notifications: list.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      schedule: { at: n.at, allowWhileIdle: true },
    })),
  })
}
