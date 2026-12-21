// Восстановление пароля через Telegram-бота. Вызывается без входа в аккаунт, поэтому verify_jwt выключен.
// Эта же функция принимает webhook от Telegram (заголовок X-Telegram-Bot-Api-Secret-Token).
//
// Нужен один секрет: TELEGRAM_BOT_TOKEN (токен от @BotFather). Webhook функция ставит сама
// при первом открытии экрана «Құпиясөзді ұмыттыңыз ба?». Пока токена нет, функция отвечает
// enabled: false, и экран показывает контакты поддержки, как раньше.
import { createClient } from "npm:@supabase/supabase-js@2";
import { handle, handleUpdate, type ResetRow, type Store } from "./handler.ts";
import { telegramBot, webhookSecrets } from "./telegram.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

const COLUMNS = "id, phone, token, chat_id, code_hash, code_sent_at, codes_sent, failed_checks, used_at, created_at";

const store: Store = {
  async findUserId(phone) {
    const row = check(await admin.from("profiles").select("id").eq("phone", phone).maybeSingle());
    return (row as { id: string } | null)?.id ?? null;
  },
  async countSince(filter, since) {
    let q = admin.from("password_resets").select("id", { count: "exact", head: true }).gte("created_at", since.toISOString());
    if (filter.phone) q = q.eq("phone", filter.phone);
    if (filter.ip) q = q.eq("ip", filter.ip);
    const { count, error } = await q;
    if (error) throw new Error(error.message);
    return count ?? 0;
  },
  async latest(phone) {
    return check(
      await admin.from("password_resets").select(COLUMNS).eq("phone", phone).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ) as ResetRow | null;
  },
  async byToken(token) {
    return check(await admin.from("password_resets").select(COLUMNS).eq("token", token).maybeSingle()) as ResetRow | null;
  },
  async latestByChat(chatId) {
    return check(
      await admin.from("password_resets").select(COLUMNS).eq("chat_id", chatId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ) as ResetRow | null;
  },
  async insert(row) {
    check(await admin.from("password_resets").insert({ ...row, channel: "telegram" }));
  },
  async update(id, patch) {
    check(await admin.from("password_resets").update(patch).eq("id", id));
  },
  async setPassword(userId, password) {
    const { error } = await admin.auth.admin.updateUserById(userId, { password });
    if (error) throw new Error(error.message);
  },
  async cleanup(before) {
    check(await admin.from("password_resets").delete().lt("created_at", before.toISOString()));
  },
};

const token = Deno.env.get("TELEGRAM_BOT_TOKEN")?.trim() || "";
const telegram = token ? telegramBot(token) : null;
const hooks = token ? await webhookSecrets(token) : null;
const deps = { bot: telegram?.bot ?? null, store, secret: token };

// Ставим webhook один раз на запуск функции (при открытии экрана восстановления).
let webhookReady: Promise<unknown> | null = null;
function ensureWebhook() {
  if (!telegram || !hooks) return;
  const url = `${Deno.env.get("SUPABASE_URL")}/functions/v1/reset-password?tg=${hooks.tag}`;
  webhookReady ??= telegram.ensureWebhook(url, hooks.secret).then(
    (changed) => changed && console.log("telegram webhook set"),
    (e) => {
      webhookReady = null;
      console.error("telegram webhook", e instanceof Error ? e.message : e);
    },
  );
  return webhookReady;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  // Webhook от Telegram
  const tgSecret = req.headers.get("x-telegram-bot-api-secret-token");
  if (tgSecret !== null) {
    if (!hooks || tgSecret !== hooks.secret) return json({ error: "unauthorized" }, 401);
    try {
      await handleUpdate(await req.json(), deps);
    } catch (e) {
      // Telegram повторяет запрос при ошибке: отвечаем 200, чтобы не слать код дважды
      console.error("telegram update", e instanceof Error ? e.message : e);
    }
    return json({ ok: true });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad_json" }, 400);
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;

  try {
    if (body.action === "config" || body.action === "send") await ensureWebhook();
    const { status, body: out } = await handle(body, ip, deps);
    return json(out, status);
  } catch (e) {
    console.error("reset-password", e instanceof Error ? e.message : e);
    return json({ error: "server_error" }, 500);
  }
});
