// Восстановление пароля по коду из SMS. Вызывается без входа в аккаунт, поэтому verify_jwt выключен.
// Пока секреты Twilio не заданы, функция отвечает enabled: false, и экран «Құпиясөзді ұмыттыңыз ба?»
// показывает контакты поддержки, как раньше.
// Секреты: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID;
// RESET_CHANNELS = "sms" (по умолчанию) или "sms,whatsapp", когда в Twilio появится свой WhatsApp-отправитель.
import { createClient } from "npm:@supabase/supabase-js@2";
import { type Channel, handle, type ResetRow, type Store } from "./handler.ts";
import { twilioProvider } from "./twilio.ts";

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
      await admin
        .from("password_resets")
        .select("id, failed_checks, used_at, created_at")
        .eq("phone", phone)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ) as ResetRow | null;
  },
  async insert(row) {
    check(await admin.from("password_resets").insert(row));
  },
  async addFailedCheck(id) {
    const row = check(await admin.from("password_resets").select("failed_checks").eq("id", id).single()) as {
      failed_checks: number;
    };
    check(await admin.from("password_resets").update({ failed_checks: row.failed_checks + 1 }).eq("id", id));
  },
  async markUsed(id) {
    check(await admin.from("password_resets").update({ used_at: new Date().toISOString() }).eq("id", id));
  },
  async setPassword(userId, password) {
    const { error } = await admin.auth.admin.updateUserById(userId, { password });
    if (error) throw new Error(error.message);
  },
  async cleanup(before) {
    check(await admin.from("password_resets").delete().lt("created_at", before.toISOString()));
  },
};

const sid = Deno.env.get("TWILIO_ACCOUNT_SID");
const token = Deno.env.get("TWILIO_AUTH_TOKEN");
const service = Deno.env.get("TWILIO_VERIFY_SERVICE_SID");
const provider = sid && token && service ? twilioProvider(sid, token, service) : null;
const channels = (Deno.env.get("RESET_CHANNELS") ?? "sms")
  .split(",")
  .map((c) => c.trim())
  .filter((c): c is Channel => c === "sms" || c === "whatsapp");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad_json" }, 400);
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;

  try {
    const { status, body: out } = await handle(body, ip, { provider, channels, store });
    return json(out, status);
  } catch (e) {
    console.error("reset-password", e);
    return json({ error: "server_error" }, 500);
  }
});
