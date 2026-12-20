// Логика восстановления пароля без привязки к Supabase и провайдеру — так её можно проверить тестами.
//   {action: "config"}                          → {enabled, channels}
//   {action: "send", phone, channel}            → код уходит по SMS (или WhatsApp)
//   {action: "reset", phone, code, password}    → проверка кода и новый пароль

export type Channel = "sms" | "whatsapp";

export class ProviderError extends Error {
  constructor(public code: "too_many" | "invalid_phone" | "expired" | "channel_unavailable" | "failed") {
    super(code);
  }
}

export interface Provider {
  send(to: string, channel: Channel): Promise<void>;
  check(to: string, code: string): Promise<boolean>;
}

export interface ResetRow {
  id: number;
  failed_checks: number;
  used_at: string | null;
  created_at: string;
}

export interface Store {
  findUserId(phone: string): Promise<string | null>;
  countSince(filter: { phone?: string; ip?: string }, since: Date): Promise<number>;
  latest(phone: string): Promise<ResetRow | null>;
  insert(row: { phone: string; channel: Channel; ip: string | null }): Promise<void>;
  addFailedCheck(id: number): Promise<void>;
  markUsed(id: number): Promise<void>;
  setPassword(userId: string, password: string): Promise<void>;
  cleanup(before: Date): Promise<void>;
}

export interface Deps {
  provider: Provider | null; // null — провайдер не настроен (нет секретов)
  channels: Channel[];
  store: Store;
  now?: () => Date;
}

export const LIMITS = {
  resendSeconds: 60,
  perPhoneHour: 5,
  perIpHour: 20,
  globalHour: 60,
  maxFailedChecks: 5,
  codeMinutes: 10, // Twilio Verify держит код 10 минут
};

type Result = { status: number; body: Record<string, unknown> };
const ok = (body: Record<string, unknown> = {}): Result => ({ status: 200, body: { ok: true, ...body } });
const fail = (error: string, status = 400, extra: Record<string, unknown> = {}): Result => ({
  status,
  body: { error, ...extra },
});

const normalizePhone = (v: unknown) => String(v ?? "").replace(/\D/g, "");
const isPhone = (p: string) => /^7\d{10}$/.test(p);

export async function handle(body: Record<string, unknown>, ip: string | null, deps: Deps): Promise<Result> {
  const now = deps.now?.() ?? new Date();
  const ago = (seconds: number) => new Date(now.getTime() - seconds * 1000);
  const { provider, store } = deps;
  const action = body.action;

  if (action === "config") return ok({ enabled: !!provider, channels: provider ? deps.channels : [] });
  if (action !== "send" && action !== "reset") return fail("bad_action");
  if (!provider) return fail("not_configured", 503);

  const phone = normalizePhone(body.phone);
  if (!isPhone(phone)) return fail("invalid_phone");
  const userId = await store.findUserId(phone);
  if (!userId) return fail("unknown_phone", 404);

  if (action === "send") {
    const channel = body.channel === "whatsapp" ? "whatsapp" : "sms";
    if (!deps.channels.includes(channel)) return fail("channel_unavailable");

    const last = await store.latest(phone);
    if (last && new Date(last.created_at) > ago(LIMITS.resendSeconds)) {
      const wait = Math.ceil((new Date(last.created_at).getTime() + LIMITS.resendSeconds * 1000 - now.getTime()) / 1000);
      return fail("wait", 429, { retry_after: wait });
    }
    const hour = ago(3600);
    if ((await store.countSince({ phone }, hour)) >= LIMITS.perPhoneHour) return fail("too_many", 429);
    if (ip && (await store.countSince({ ip }, hour)) >= LIMITS.perIpHour) return fail("too_many", 429);
    if ((await store.countSince({}, hour)) >= LIMITS.globalHour) return fail("too_many", 429);

    try {
      await provider.send(`+${phone}`, channel);
    } catch (e) {
      const code = e instanceof ProviderError ? e.code : "failed";
      if (code === "too_many") return fail("too_many", 429);
      if (code === "invalid_phone" || code === "channel_unavailable") return fail(code);
      return fail("send_failed", 502);
    }
    await store.insert({ phone, channel, ip });
    // старые записи больше не нужны
    await store.cleanup(ago(30 * 24 * 3600)).catch(() => {});
    return ok({ channel, retry_after: LIMITS.resendSeconds });
  }

  // action === "reset"
  const code = String(body.code ?? "").replace(/\s/g, "");
  const password = String(body.password ?? "");
  if (!/^\d{4,10}$/.test(code)) return fail("wrong_code");
  if (password.length < 8) return fail("weak_password");

  const last = await store.latest(phone);
  if (!last || last.used_at || new Date(last.created_at) < ago(LIMITS.codeMinutes * 60)) return fail("code_expired");
  if (last.failed_checks >= LIMITS.maxFailedChecks) return fail("too_many_attempts", 429);

  let approved: boolean;
  try {
    approved = await provider.check(`+${phone}`, code);
  } catch (e) {
    const c = e instanceof ProviderError ? e.code : "failed";
    if (c === "expired") return fail("code_expired");
    if (c === "too_many") return fail("too_many_attempts", 429);
    return fail("check_failed", 502);
  }
  if (!approved) {
    const attemptsLeft = Math.max(LIMITS.maxFailedChecks - last.failed_checks - 1, 0);
    await store.addFailedCheck(last.id);
    return fail("wrong_code", 400, { attempts_left: attemptsLeft });
  }

  await store.setPassword(userId, password);
  await store.markUsed(last.id);
  return ok();
}
