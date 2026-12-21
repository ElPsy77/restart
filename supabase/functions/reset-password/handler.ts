// Восстановление пароля через Telegram-бота. Логика без Supabase и сети, чтобы проверять тестами.
//
// Приложение:
//   {action: "config"}                        → {enabled, bot}
//   {action: "send", phone}                   → {link: https://t.me/<bot>?start=<token>, retry_after}
//   {action: "reset", phone, code, password}  → проверка кода и новый пароль
// Бот (webhook Telegram):
//   /start <token>  → просит отправить свой номер кнопкой «📱 Нөмірімді жіберу»
//   контакт         → если это номер самого пользователя Telegram и он совпадает с номером
//                     из приложения, бот присылает 6-значный код
// Код получает только владелец Telegram-аккаунта с этим номером: Telegram сам проверяет номер.

export interface ResetRow {
  id: number;
  phone: string;
  token: string | null;
  chat_id: number | null;
  code_hash: string | null;
  code_sent_at: string | null;
  codes_sent: number;
  failed_checks: number;
  used_at: string | null;
  created_at: string;
}

export interface Store {
  findUserId(phone: string): Promise<string | null>;
  countSince(filter: { phone?: string; ip?: string }, since: Date): Promise<number>;
  latest(phone: string): Promise<ResetRow | null>;
  byToken(token: string): Promise<ResetRow | null>;
  latestByChat(chatId: number): Promise<ResetRow | null>;
  insert(row: { phone: string; ip: string | null; token: string }): Promise<void>;
  update(id: number, patch: Partial<Pick<ResetRow, "chat_id" | "code_hash" | "code_sent_at" | "codes_sent" | "failed_checks" | "used_at">>): Promise<void>;
  setPassword(userId: string, password: string): Promise<void>;
  cleanup(before: Date): Promise<void>;
}

export interface Bot {
  username(): Promise<string>;
  send(chatId: number, text: string, opts?: { keyboard?: Record<string, unknown>; html?: boolean }): Promise<void>;
}

export interface Deps {
  bot: Bot | null; // null — токен бота не задан
  store: Store;
  secret: string; // ключ для хэша кодов (токен бота), в базе коды не хранятся
  now?: () => Date;
  random?: (bytes: number) => Uint8Array;
}

export const LIMITS = {
  resendSeconds: 60,
  perPhoneHour: 5,
  perIpHour: 20,
  globalHour: 60,
  linkMinutes: 15, // сколько живёт ссылка на бота
  codeMinutes: 10, // сколько живёт код
  codesPerLink: 3,
  maxFailedChecks: 5,
};

type Result = { status: number; body: Record<string, unknown> };
const ok = (body: Record<string, unknown> = {}): Result => ({ status: 200, body: { ok: true, ...body } });
const fail = (error: string, status = 400, extra: Record<string, unknown> = {}): Result => ({
  status,
  body: { error, ...extra },
});

const isPhone = (p: string) => /^7\d{10}$/.test(p);

// Номер из Telegram приходит как «77001112233» или «+77001112233»; бывает «8…».
export function normalizePhone(v: unknown) {
  let d = String(v ?? "").replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("8")) d = "7" + d.slice(1);
  if (d.length === 10) d = "7" + d;
  return d;
}

const defaultRandom = (n: number) => crypto.getRandomValues(new Uint8Array(n));

function makeToken(random: (n: number) => Uint8Array) {
  // 24 символа base64url: в ссылке t.me разрешены A-Z a-z 0-9 _ -
  return btoa(String.fromCharCode(...random(18))).replace(/\+/g, "-").replace(/\//g, "_");
}

function makeCode(random: (n: number) => Uint8Array) {
  // равномерно 000000–999999
  for (;;) {
    const b = random(4);
    const n = ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0;
    if (n < 4_294_000_000) return String(n % 1_000_000).padStart(6, "0");
  }
}

export async function hashCode(secret: string, rowId: number, code: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${rowId}:${code}`));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

function sameText(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

/* ---------------- приложение ---------------- */

export async function handle(body: Record<string, unknown>, ip: string | null, deps: Deps): Promise<Result> {
  const now = deps.now?.() ?? new Date();
  const ago = (seconds: number) => new Date(now.getTime() - seconds * 1000);
  const { bot, store } = deps;
  const action = body.action;

  if (action === "config") {
    if (!bot) return ok({ enabled: false });
    try {
      return ok({ enabled: true, bot: await bot.username() });
    } catch {
      return ok({ enabled: false });
    }
  }
  if (action !== "send" && action !== "reset") return fail("bad_action");
  if (!bot) return fail("not_configured", 503);

  const phone = normalizePhone(body.phone);
  if (!isPhone(phone)) return fail("invalid_phone");
  const userId = await store.findUserId(phone);
  if (!userId) return fail("unknown_phone", 404);

  if (action === "send") {
    const last = await store.latest(phone);
    if (last && new Date(last.created_at) > ago(LIMITS.resendSeconds)) {
      const wait = Math.ceil((new Date(last.created_at).getTime() + LIMITS.resendSeconds * 1000 - now.getTime()) / 1000);
      return fail("wait", 429, { retry_after: wait });
    }
    const hour = ago(3600);
    if ((await store.countSince({ phone }, hour)) >= LIMITS.perPhoneHour) return fail("too_many", 429);
    if (ip && (await store.countSince({ ip }, hour)) >= LIMITS.perIpHour) return fail("too_many", 429);
    if ((await store.countSince({}, hour)) >= LIMITS.globalHour) return fail("too_many", 429);

    let username: string;
    try {
      username = await bot.username();
    } catch {
      return fail("send_failed", 502);
    }
    const token = makeToken(deps.random ?? defaultRandom);
    await store.insert({ phone, ip, token });
    // старые записи больше не нужны
    await store.cleanup(ago(30 * 24 * 3600)).catch(() => {});
    return ok({ link: `https://t.me/${username}?start=${token}`, bot: username, retry_after: LIMITS.resendSeconds });
  }

  // action === "reset"
  const code = String(body.code ?? "").replace(/\s/g, "");
  const password = String(body.password ?? "");
  if (!/^\d{6}$/.test(code)) return fail("wrong_code");
  if (password.length < 8) return fail("weak_password");

  const last = await store.latest(phone);
  if (!last || last.used_at || new Date(last.created_at) < ago(LIMITS.linkMinutes * 60)) return fail("code_expired");
  if (!last.code_hash || !last.code_sent_at) return fail("code_not_sent");
  if (new Date(last.code_sent_at) < ago(LIMITS.codeMinutes * 60)) return fail("code_expired");
  if (last.failed_checks >= LIMITS.maxFailedChecks) return fail("too_many_attempts", 429);

  if (!sameText(await hashCode(deps.secret, last.id, code), last.code_hash)) {
    const attemptsLeft = Math.max(LIMITS.maxFailedChecks - last.failed_checks - 1, 0);
    await store.update(last.id, { failed_checks: last.failed_checks + 1 });
    return fail("wrong_code", 400, { attempts_left: attemptsLeft });
  }

  await store.setPassword(userId, password);
  await store.update(last.id, { used_at: now.toISOString() });
  return ok();
}

/* ---------------- бот ---------------- */

export const TEXT = {
  hello:
    "Сәлем! Бұл Restart боты. Ол құпиясөзді қалпына келтіруге арналған растау кодын жібереді.\n\n" +
    "Қосымшада «Құпиясөзді ұмыттыңыз ба?» батырмасын басып, телефон нөміріңізді енгізіңіз.",
  askContact:
    "Нөміріңізді растау үшін төмендегі «📱 Нөмірімді жіберу» батырмасын басыңыз.\n\n" +
    "Нөмір қосымшада енгізілген нөмірмен сәйкес келсе, растау кодын осында жібереміз.",
  button: "📱 Нөмірімді жіберу",
  expired:
    "Сілтеменің мерзімі өтті немесе ол жарамсыз. Restart қосымшасында «Құпиясөзді ұмыттыңыз ба?» бетінен қайта бастаңыз.",
  notOwn: "Тек өз нөміріңізді жіберіңіз: төмендегі «📱 Нөмірімді жіберу» батырмасын басыңыз.",
  mismatch:
    "Бұл Telegram аккаунтының нөмірі қосымшада енгізілген нөмірге сәйкес келмейді. " +
    "Код тек сол нөмір тіркелген Telegram аккаунтына жіберіледі.",
  tooMany: "Бұл сілтеме бойынша тым көп код сұралды. Қосымшада қайта бастаңыз.",
  code: (code: string) =>
    `Растау коды: <code>${code}</code>\n\nОны Restart қосымшасына енгізіңіз. Код ${LIMITS.codeMinutes} минут жарамды. Кодты ешкімге айтпаңыз.`,
};

const contactKeyboard = {
  keyboard: [[{ text: TEXT.button, request_contact: true }]],
  resize_keyboard: true,
  one_time_keyboard: true,
};
const removeKeyboard = { remove_keyboard: true };

interface TgMessage {
  chat?: { id: number; type?: string };
  from?: { id: number };
  text?: string;
  contact?: { phone_number?: string; user_id?: number };
}

export async function handleUpdate(update: { message?: TgMessage }, deps: Deps): Promise<void> {
  const { bot, store } = deps;
  const m = update.message;
  if (!bot || !m?.chat || !m.from || m.chat.type !== "private") return;
  const now = deps.now?.() ?? new Date();
  const fresh = (r: ResetRow | null): r is ResetRow =>
    !!r && !r.used_at && new Date(r.created_at).getTime() > now.getTime() - LIMITS.linkMinutes * 60_000;
  const chatId = m.chat.id;

  if (m.contact) {
    if (!m.contact.user_id || m.contact.user_id !== m.from.id) return bot.send(chatId, TEXT.notOwn, { keyboard: contactKeyboard });
    const row = await store.latestByChat(m.from.id);
    if (!fresh(row)) return bot.send(chatId, TEXT.expired, { keyboard: removeKeyboard });
    if (normalizePhone(m.contact.phone_number) !== row.phone) return bot.send(chatId, TEXT.mismatch, { keyboard: removeKeyboard });
    if (row.codes_sent >= LIMITS.codesPerLink) return bot.send(chatId, TEXT.tooMany, { keyboard: removeKeyboard });

    const code = makeCode(deps.random ?? defaultRandom);
    await store.update(row.id, {
      code_hash: await hashCode(deps.secret, row.id, code),
      code_sent_at: now.toISOString(),
      codes_sent: row.codes_sent + 1,
      failed_checks: 0,
    });
    return bot.send(chatId, TEXT.code(code), { keyboard: removeKeyboard, html: true });
  }

  const start = m.text?.match(/^\/start(?:@\w+)?(?:\s+([A-Za-z0-9_-]{1,64}))?\s*$/);
  if (start?.[1]) {
    const row = await store.byToken(start[1]);
    if (!fresh(row)) return bot.send(chatId, TEXT.expired, { keyboard: removeKeyboard });
    await store.update(row.id, { chat_id: m.from.id });
    return bot.send(chatId, TEXT.askContact, { keyboard: contactKeyboard });
  }
  return bot.send(chatId, TEXT.hello, { keyboard: removeKeyboard });
}
