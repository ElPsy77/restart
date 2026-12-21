// Тесты восстановления пароля через Telegram-бота: deno test supabase/functions/reset-password/
import { assert, assertEquals, assertMatch } from "jsr:@std/assert@1";
import { type Bot, type Deps, handle, handleUpdate, LIMITS, normalizePhone, type ResetRow, TEXT } from "./handler.ts";
import { telegramBot, webhookSecrets } from "./telegram.ts";

const PHONE = "77001112233";
const TG_USER = 5550001;

function setup(opts: { bot?: Bot | null } = {}) {
  let clock = new Date("2026-12-21T10:00:00Z");
  const rows: (ResetRow & { ip: string | null })[] = [];
  const passwords: Record<string, string> = {};
  const messages: { chatId: number; text: string; opts?: Record<string, unknown> }[] = [];
  const bot: Bot = {
    username: () => Promise.resolve("restart_test_bot"),
    send(chatId, text, o) {
      messages.push({ chatId, text, opts: o });
      return Promise.resolve();
    },
  };
  const copy = (r: ResetRow | undefined) => (r ? { ...r } : null); // копия, как из базы
  const deps: Deps = {
    bot: opts.bot === undefined ? bot : opts.bot,
    secret: "bot-token",
    now: () => clock,
    store: {
      findUserId: (p) => Promise.resolve(p === PHONE ? "user-1" : null),
      countSince: (f, since) =>
        Promise.resolve(
          rows.filter((r) => new Date(r.created_at) >= since && (!f.phone || r.phone === f.phone) && (!f.ip || r.ip === f.ip)).length,
        ),
      latest: (p) => Promise.resolve(copy(rows.filter((r) => r.phone === p).at(-1))),
      byToken: (t) => Promise.resolve(copy(rows.find((r) => r.token === t))),
      latestByChat: (c) => Promise.resolve(copy(rows.filter((r) => r.chat_id === c).at(-1))),
      insert: (r) => {
        rows.push({
          ...r,
          id: rows.length + 1,
          chat_id: null,
          code_hash: null,
          code_sent_at: null,
          codes_sent: 0,
          failed_checks: 0,
          used_at: null,
          created_at: clock.toISOString(),
        });
        return Promise.resolve();
      },
      update: (id, patch) => {
        Object.assign(rows[id - 1], patch);
        return Promise.resolve();
      },
      setPassword: (u, p) => {
        passwords[u] = p;
        return Promise.resolve();
      },
      cleanup: () => Promise.resolve(),
    },
  };
  const app = (body: Record<string, unknown>, ip: string | null = "1.1.1.1") => handle(body, ip, deps);
  const tg = (message: Record<string, unknown>) =>
    handleUpdate({ message: { chat: { id: TG_USER, type: "private" }, from: { id: TG_USER }, ...message } }, deps);
  const start = async () => {
    const r = await app({ action: "send", phone: "+7 (700) 111-22-33" });
    const link = String(r.body.link);
    const token = link.split("start=")[1];
    await tg({ text: `/start ${token}` });
    return { r, token };
  };
  const shareContact = (phone = "+77001112233", userId = TG_USER) => tg({ contact: { phone_number: phone, user_id: userId } });
  const lastCode = () => messages.at(-1)?.text.match(/<code>(\d{6})<\/code>/)?.[1] ?? null;
  return {
    deps,
    rows,
    passwords,
    messages,
    app,
    tg,
    start,
    shareContact,
    lastCode,
    tick: (s: number) => (clock = new Date(clock.getTime() + s * 1000)),
  };
}

Deno.test("config: без токена выключено, с токеном — имя бота", async () => {
  assertEquals((await setup({ bot: null }).app({ action: "config" })).body, { ok: true, enabled: false });
  assertEquals((await setup().app({ action: "config" })).body, { ok: true, enabled: true, bot: "restart_test_bot" });
  const broken: Bot = { username: () => Promise.reject(new Error("401")), send: () => Promise.resolve() };
  assertEquals((await setup({ bot: broken }).app({ action: "config" })).body, { ok: true, enabled: false });
});

Deno.test("весь путь: ссылка → /start → свой номер → код → новый пароль", async () => {
  const t = setup();
  const { r, token } = await t.start();
  assertEquals(r.status, 200);
  assertMatch(String(r.body.link), /^https:\/\/t\.me\/restart_test_bot\?start=[A-Za-z0-9_-]{24}$/);
  assertEquals(r.body.retry_after, LIMITS.resendSeconds);
  assertEquals(t.rows[0].token, token);
  // бот попросил номер кнопкой
  assertEquals(t.messages[0].text, TEXT.askContact);
  const kb = t.messages[0].opts?.keyboard as { keyboard: { request_contact: boolean }[][] };
  assertEquals(kb.keyboard[0][0].request_contact, true);
  assertEquals(t.rows[0].chat_id, TG_USER);

  // пока номер не подтверждён, код ввести нельзя
  assertEquals((await t.app({ action: "reset", phone: PHONE, code: "123456", password: "newpass123" })).body.error, "code_not_sent");

  await t.shareContact();
  const code = t.lastCode();
  assert(code, t.messages.at(-1)?.text);
  assertEquals(t.messages.at(-1)?.opts?.html, true);
  assert(!t.rows[0].code_hash?.includes(code!), "код хранится только как хэш");

  const res = await t.app({ action: "reset", phone: PHONE, code, password: "newpass123" });
  assertEquals(res.body, { ok: true });
  assertEquals(t.passwords["user-1"], "newpass123");
  // второй раз тот же код не работает
  assertEquals((await t.app({ action: "reset", phone: PHONE, code, password: "other1234" })).body.error, "code_expired");
});

Deno.test("чужой контакт или другой номер: код не приходит", async () => {
  const t = setup();
  await t.start();
  await t.shareContact("+77001112233", 999); // переслали чужой контакт
  assertEquals(t.messages.at(-1)?.text, TEXT.notOwn);
  await t.shareContact("+77009998877"); // свой, но другой номер
  assertEquals(t.messages.at(-1)?.text, TEXT.mismatch);
  assertEquals(t.lastCode(), null);
  assertEquals(t.rows[0].code_hash, null);
});

Deno.test("номер из Telegram в разных форматах", () => {
  assertEquals(normalizePhone("+77001112233"), PHONE);
  assertEquals(normalizePhone("77001112233"), PHONE);
  assertEquals(normalizePhone("87001112233"), PHONE);
  assertEquals(normalizePhone("7001112233"), PHONE);
});

Deno.test("неверный код: остаток попыток, затем блок", async () => {
  const t = setup();
  await t.start();
  await t.shareContact();
  const code = t.lastCode()!;
  const wrong = code === "000000" ? "111111" : "000000";
  for (let left = LIMITS.maxFailedChecks - 1; left >= 0; left--) {
    const r = await t.app({ action: "reset", phone: PHONE, code: wrong, password: "newpass123" });
    assertEquals(r.body, { error: "wrong_code", attempts_left: left });
  }
  assertEquals((await t.app({ action: "reset", phone: PHONE, code, password: "newpass123" })).body.error, "too_many_attempts");
  assertEquals(t.passwords["user-1"], undefined);
});

Deno.test("сроки: ссылка 15 минут, код 10 минут", async () => {
  const t = setup();
  await t.app({ action: "send", phone: PHONE });
  t.tick(LIMITS.linkMinutes * 60 + 1);
  await t.tg({ text: `/start ${t.rows[0].token}` });
  assertEquals(t.messages.at(-1)?.text, TEXT.expired);

  const t2 = setup();
  await t2.start();
  await t2.shareContact();
  const code = t2.lastCode()!;
  t2.tick(LIMITS.codeMinutes * 60 + 1);
  assertEquals((await t2.app({ action: "reset", phone: PHONE, code, password: "newpass123" })).body.error, "code_expired");
});

Deno.test("не больше 3 кодов по одной ссылке; новый код отменяет старый", async () => {
  const t = setup();
  await t.start();
  await t.shareContact();
  const first = t.lastCode()!;
  await t.shareContact();
  await t.shareContact();
  const third = t.lastCode()!;
  await t.shareContact();
  assertEquals(t.messages.at(-1)?.text, TEXT.tooMany);
  if (first !== third) {
    assertEquals((await t.app({ action: "reset", phone: PHONE, code: first, password: "newpass123" })).body.error, "wrong_code");
  }
  assertEquals((await t.app({ action: "reset", phone: PHONE, code: third, password: "newpass123" })).body, { ok: true });
});

Deno.test("ограничения отправки ссылки", async () => {
  const t = setup();
  assertEquals((await t.app({ action: "send", phone: "77009998877" })).status, 404);
  assertEquals((await t.app({ action: "send", phone: "123" })).body.error, "invalid_phone");
  assertEquals((await t.app({ action: "send", phone: PHONE })).status, 200);
  const again = await t.app({ action: "send", phone: PHONE });
  assertEquals(again.body.error, "wait");
  assertEquals(again.status, 429);
  for (let i = 0; i < LIMITS.perPhoneHour - 1; i++) {
    t.tick(LIMITS.resendSeconds + 1);
    assertEquals((await t.app({ action: "send", phone: PHONE })).status, 200);
  }
  t.tick(LIMITS.resendSeconds + 1);
  assertEquals((await t.app({ action: "send", phone: PHONE })).body.error, "too_many");
  assertEquals((await setup({ bot: null }).app({ action: "send", phone: PHONE })).status, 503);
});

Deno.test("бот: приветствие, группы игнорируются, чужая ссылка", async () => {
  const t = setup();
  await t.tg({ text: "/start" });
  assertEquals(t.messages.at(-1)?.text, TEXT.hello);
  await t.tg({ text: "/start abcdefghijklmnopqrstuvwx" });
  assertEquals(t.messages.at(-1)?.text, TEXT.expired);
  await t.tg({ contact: { phone_number: PHONE, user_id: TG_USER } }); // контакт без запроса
  assertEquals(t.messages.at(-1)?.text, TEXT.expired);
  const n = t.messages.length;
  await handleUpdate({ message: { chat: { id: -100, type: "group" }, from: { id: TG_USER }, text: "/start" } }, t.deps);
  assertEquals(t.messages.length, n);
});

Deno.test("Telegram API: sendMessage, getMe один раз, webhook ставится только при смене адреса", async () => {
  const calls: { method: string; body: Record<string, unknown> }[] = [];
  let hookUrl = "";
  const fakeFetch = ((url: string, init: RequestInit) => {
    const method = url.split("/").pop()!;
    const body = JSON.parse(String(init.body));
    calls.push({ method, body });
    const result = method === "getMe" ? { username: "restart_kz_bot" } : method === "getWebhookInfo" ? { url: hookUrl } : true;
    if (method === "setWebhook") hookUrl = body.url;
    assert(url.startsWith("https://api.telegram.org/botTOKEN/"), url);
    return Promise.resolve(new Response(JSON.stringify({ ok: true, result })));
  }) as typeof fetch;
  const { bot, ensureWebhook } = telegramBot("TOKEN", fakeFetch);
  assertEquals(await bot.username(), "restart_kz_bot");
  assertEquals(await bot.username(), "restart_kz_bot");
  assertEquals(calls.filter((c) => c.method === "getMe").length, 1);

  await bot.send(42, "<code>1</code>", { html: true, keyboard: { remove_keyboard: true } });
  const sent = calls.at(-1)!;
  assertEquals(sent.method, "sendMessage");
  assertEquals(sent.body.chat_id, 42);
  assertEquals(sent.body.parse_mode, "HTML");
  assertEquals(sent.body.reply_markup, { remove_keyboard: true });

  const { secret, tag } = await webhookSecrets("TOKEN");
  assertMatch(secret, /^[0-9a-f]{64}$/); // Telegram разрешает A-Z a-z 0-9 _ -
  assertMatch(tag, /^[0-9a-f]{8}$/);
  assert(!secret.startsWith(tag), "отпечаток в адресе не раскрывает секрет");
  const url = `https://x.supabase.co/functions/v1/reset-password?tg=${tag}`;
  assertEquals(await ensureWebhook(url, secret), true);
  const set = calls.find((c) => c.method === "setWebhook")!;
  assertEquals(set.body, { url, secret_token: secret, allowed_updates: ["message"], drop_pending_updates: true });
  assertEquals(await ensureWebhook(url, secret), false);
  assertEquals(calls.filter((c) => c.method === "setWebhook").length, 1);
});
