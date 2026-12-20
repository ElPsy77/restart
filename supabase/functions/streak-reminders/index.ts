// Напоминания о стрике (Web Push). Вызывается раз в день из pg_cron (миграция 0010),
// а не из приложения, поэтому JWT не проверяется (verify_jwt = false), а вместо него
// нужен заголовок Authorization: Bearer <streak_cron_secret из Vault>.
//
// Секреты вписывать не нужно: секрет вызова создаёт миграция, ключи VAPID функция
// создаёт сама при первом запуске и кладёт в Vault, публичный ключ приложение берёт
// из push_public_key(). Необязательная переменная PUSH_CONTACT — mailto: или https:
// для связи от push-сервисов.
// Тело {"dry_run": true} — посчитать, кому ушло бы напоминание, ничего не отправляя.
import { createClient } from "npm:@supabase/supabase-js@2";
import { authorized, ensureVapidKeys, run, type Target } from "./handler.ts";
import { generateVapidKeys, webPushSender } from "./webpush.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

// id уходят в адрес запроса, поэтому порциями
function chunks<T>(list: T[], size = 200): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const readConfig = async () => {
    const { data, error } = await admin.rpc("push_server_config");
    if (error) throw error;
    return (data ?? {}) as { cron_secret?: string | null; vapid_keys?: string | null };
  };

  try {
    const config = await readConfig();
    if (!config.cron_secret) return json({ error: "not_configured" }, 503);
    if (!authorized(req.headers.get("Authorization"), config.cron_secret)) return json({ error: "unauthorized" }, 401);

    let dryRun = false;
    try {
      const body = await req.json();
      dryRun = body?.dry_run === true;
    } catch {
      // пустое тело — обычный запуск
    }

    const vapidKeys = await ensureVapidKeys({
      read: async () => config.vapid_keys ?? (await readConfig()).vapid_keys ?? null,
      async save(keys, publicKey) {
        const { error } = await admin.rpc("push_save_vapid_keys", { p_keys: keys, p_public_key: publicKey });
        if (error) throw error;
        config.vapid_keys = null; // перечитать: могли сохраниться ключи параллельного запуска
      },
      generate: generateVapidKeys,
    });
    const send = await webPushSender(vapidKeys, Deno.env.get("PUSH_CONTACT") || "https://restart-delta-six.vercel.app");

    const summary = await run(
      {
        async targets() {
          const { data, error } = await admin.rpc("push_reminder_targets");
          if (error) throw error;
          return (data ?? []) as Target[];
        },
        send,
        async markSent(ids) {
          for (const part of chunks(ids)) {
            const { error } = await admin.from("push_subscriptions").update({ last_sent_at: new Date().toISOString() }).in("id", part);
            if (error) throw error;
          }
        },
        async remove(ids) {
          for (const part of chunks(ids)) {
            const { error } = await admin.from("push_subscriptions").delete().in("id", part);
            if (error) throw error;
          }
        },
        now: () => new Date(),
      },
      { dryRun },
    );
    console.log("streak-reminders", JSON.stringify(summary));
    return json(summary);
  } catch (e) {
    console.error("streak-reminders failed", e instanceof Error ? e.message : JSON.stringify(e));
    return json({ error: "failed" }, 500);
  }
});
