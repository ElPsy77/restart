// Тесты логики восстановления пароля: deno test supabase/functions/reset-password/
import { assertEquals } from "jsr:@std/assert@1";
import { type Channel, type Deps, handle, LIMITS, type Provider, ProviderError, type ResetRow } from "./handler.ts";
import { twilioProvider } from "./twilio.ts";

const PHONE = "77001112233";

function setup(opts: { provider?: Provider | null; channels?: Channel[] } = {}) {
  let clock = new Date("2026-12-20T10:00:00Z");
  const rows: (ResetRow & { phone: string; ip: string | null; channel: Channel })[] = [];
  const passwords: Record<string, string> = {};
  const sent: string[] = [];
  const codes: Record<string, string> = {};
  const provider: Provider = opts.provider === undefined
    ? {
      send(to, channel) {
        sent.push(`${channel}:${to}`);
        codes[to] = "123456";
        return Promise.resolve();
      },
      check(to, code) {
        return Promise.resolve(codes[to] === code);
      },
    }
    : opts.provider!;
  const deps: Deps = {
    provider: opts.provider === null ? null : provider,
    channels: opts.channels ?? ["sms"],
    now: () => clock,
    store: {
      findUserId: (p) => Promise.resolve(p === PHONE ? "user-1" : null),
      countSince: (f, since) =>
        Promise.resolve(
          rows.filter((r) =>
            new Date(r.created_at) >= since && (!f.phone || r.phone === f.phone) && (!f.ip || r.ip === f.ip)
          ).length,
        ),
      latest: (p) => {
        const r = rows.filter((r) => r.phone === p).at(-1);
        return Promise.resolve(r ? { ...r } : null); // копия, как из базы
      },
      insert: (r) => {
        rows.push({ ...r, id: rows.length + 1, failed_checks: 0, used_at: null, created_at: clock.toISOString() });
        return Promise.resolve();
      },
      addFailedCheck: (id) => {
        rows[id - 1].failed_checks++;
        return Promise.resolve();
      },
      markUsed: (id) => {
        rows[id - 1].used_at = clock.toISOString();
        return Promise.resolve();
      },
      setPassword: (u, p) => {
        passwords[u] = p;
        return Promise.resolve();
      },
      cleanup: () => Promise.resolve(),
    },
  };
  return {
    deps,
    rows,
    sent,
    passwords,
    tick: (s: number) => (clock = new Date(clock.getTime() + s * 1000)),
    call: (body: Record<string, unknown>, ip: string | null = "1.1.1.1") => handle(body, ip, deps),
  };
}

Deno.test("config: без секретов выключено, с секретами — список каналов", async () => {
  assertEquals((await setup({ provider: null }).call({ action: "config" })).body, { ok: true, enabled: false, channels: [] });
  assertEquals((await setup().call({ action: "config" })).body, { ok: true, enabled: true, channels: ["sms"] });
});

Deno.test("без провайдера send и reset отвечают not_configured", async () => {
  const t = setup({ provider: null });
  assertEquals((await t.call({ action: "send", phone: PHONE })).body.error, "not_configured");
  assertEquals((await t.call({ action: "reset", phone: PHONE, code: "1", password: "x" })).status, 503);
});

Deno.test("полный сценарий: код, неверный код, верный код, новый пароль", async () => {
  const t = setup();
  const sent = await t.call({ action: "send", phone: "+7 (700) 111-22-33", channel: "sms" });
  assertEquals(sent.body, { ok: true, channel: "sms", retry_after: 60 });
  assertEquals(t.sent, ["sms:+77001112233"]);

  const wrong = await t.call({ action: "reset", phone: PHONE, code: "000000", password: "newpass123" });
  assertEquals(wrong.body, { error: "wrong_code", attempts_left: 4 });

  const good = await t.call({ action: "reset", phone: PHONE, code: "123 456", password: "newpass123" });
  assertEquals(good.body, { ok: true });
  assertEquals(t.passwords["user-1"], "newpass123");

  // тот же код второй раз не работает
  const again = await t.call({ action: "reset", phone: PHONE, code: "123456", password: "other12345" });
  assertEquals(again.body.error, "code_expired");
});

Deno.test("незарегистрированный и неверный номер", async () => {
  const t = setup();
  assertEquals((await t.call({ action: "send", phone: "77009998877" })).body.error, "unknown_phone");
  assertEquals((await t.call({ action: "send", phone: "12345" })).body.error, "invalid_phone");
  assertEquals(t.sent.length, 0);
});

Deno.test("WhatsApp только если включён", async () => {
  assertEquals((await setup().call({ action: "send", phone: PHONE, channel: "whatsapp" })).body.error, "channel_unavailable");
  const t = setup({ channels: ["sms", "whatsapp"] });
  assertEquals((await t.call({ action: "send", phone: PHONE, channel: "whatsapp" })).body.channel, "whatsapp");
});

Deno.test("повторная отправка не раньше чем через минуту, не больше 5 в час", async () => {
  const t = setup();
  await t.call({ action: "send", phone: PHONE });
  t.tick(20);
  assertEquals((await t.call({ action: "send", phone: PHONE })).body, { error: "wait", retry_after: 40 });
  for (let i = 0; i < LIMITS.perPhoneHour - 1; i++) {
    t.tick(61);
    assertEquals((await t.call({ action: "send", phone: PHONE })).status, 200);
  }
  t.tick(61);
  assertEquals((await t.call({ action: "send", phone: PHONE })).body.error, "too_many");
  t.tick(3600);
  assertEquals((await t.call({ action: "send", phone: PHONE })).status, 200);
});

Deno.test("после 5 неверных кодов нужен новый код; код живёт 10 минут", async () => {
  const t = setup();
  await t.call({ action: "send", phone: PHONE });
  for (let i = 0; i < LIMITS.maxFailedChecks; i++) {
    await t.call({ action: "reset", phone: PHONE, code: "999999", password: "newpass123" });
  }
  assertEquals((await t.call({ action: "reset", phone: PHONE, code: "123456", password: "newpass123" })).body.error, "too_many_attempts");
  assertEquals(t.passwords["user-1"], undefined);

  t.tick(61);
  await t.call({ action: "send", phone: PHONE });
  t.tick(LIMITS.codeMinutes * 60 + 1);
  assertEquals((await t.call({ action: "reset", phone: PHONE, code: "123456", password: "newpass123" })).body.error, "code_expired");
});

Deno.test("короткий пароль не принимается", async () => {
  const t = setup();
  await t.call({ action: "send", phone: PHONE });
  assertEquals((await t.call({ action: "reset", phone: PHONE, code: "123456", password: "1234567" })).body.error, "weak_password");
});

Deno.test("ошибки провайдера", async () => {
  const failing = (code: ProviderError["code"]): Provider => ({
    send: () => Promise.reject(new ProviderError(code)),
    check: () => Promise.reject(new ProviderError(code)),
  });
  assertEquals((await setup({ provider: failing("too_many") }).call({ action: "send", phone: PHONE })).status, 429);
  assertEquals((await setup({ provider: failing("failed") }).call({ action: "send", phone: PHONE })).body.error, "send_failed");
  // неудачная отправка не считается попыткой
  const t = setup({ provider: failing("failed") });
  await t.call({ action: "send", phone: PHONE });
  assertEquals(t.rows.length, 0);
});

Deno.test("twilio: запросы и разбор ответов", async () => {
  const calls: { url: string; body: string; auth: string | null }[] = [];
  const responses: Response[] = [
    new Response(JSON.stringify({ sid: "VE1", status: "pending" }), { status: 201 }),
    new Response(JSON.stringify({ status: "approved" }), { status: 200 }),
    new Response(JSON.stringify({ status: "pending" }), { status: 200 }),
    new Response(JSON.stringify({ code: 20404, message: "not found" }), { status: 404 }),
    new Response(JSON.stringify({ code: 60203, message: "Max send attempts reached" }), { status: 429 }),
  ];
  const fakeFetch = ((url: string, init: RequestInit) => {
    calls.push({ url, body: String(init.body), auth: new Headers(init.headers).get("Authorization") });
    return Promise.resolve(responses.shift()!);
  }) as typeof fetch;
  const p = twilioProvider("AC1", "secret", "VA1", fakeFetch);

  await p.send("+77001112233", "sms");
  assertEquals(calls[0].url, "https://verify.twilio.com/v2/Services/VA1/Verifications");
  assertEquals(calls[0].body, "To=%2B77001112233&Channel=sms");
  assertEquals(calls[0].auth, "Basic " + btoa("AC1:secret"));

  assertEquals(await p.check("+77001112233", "123456"), true);
  assertEquals(calls[1].url, "https://verify.twilio.com/v2/Services/VA1/VerificationCheck");
  assertEquals(calls[1].body, "To=%2B77001112233&Code=123456");
  assertEquals(await p.check("+77001112233", "000000"), false);

  const code = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      return "none";
    } catch (e) {
      return (e as ProviderError).code;
    }
  };
  assertEquals(await code(() => p.check("+77001112233", "1")), "expired");
  assertEquals(await code(() => p.send("+77001112233", "sms")), "too_many");
});
