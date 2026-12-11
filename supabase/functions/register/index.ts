// Регистрация по номеру телефона + пароль.
// Создаёт пользователя сразу подтверждённым (без SMS) и профиль ученика.
// Когда подключите WhatsApp/SMS-провайдер, проверку кода нужно добавить сюда.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

export function phoneToEmail(phone: string) {
  return `${phone}@phone.restart.app`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad_json" }, 400);
  }

  const phone = String(body.phone ?? "").replace(/\D/g, "");
  const password = String(body.password ?? "");
  const name = String(body.name ?? "").trim().slice(0, 60);
  const surname = String(body.surname ?? "").trim().slice(0, 60);
  const role = body.role === "girl" ? "girl" : body.role === "boy" ? "boy" : null;
  const grade = Number(body.grade);

  if (!/^7\d{10}$/.test(phone)) return json({ error: "invalid_phone" }, 400);
  if (password.length < 8) return json({ error: "weak_password" }, 400);
  if (!name) return json({ error: "invalid_name" }, 400);
  if (!role) return json({ error: "invalid_role" }, 400);
  if (!Number.isInteger(grade) || grade < 1 || grade > 11) return json({ error: "invalid_grade" }, 400);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  const { data, error } = await admin.auth.admin.createUser({
    email: phoneToEmail(phone),
    password,
    email_confirm: true,
    user_metadata: { phone },
  });
  if (error || !data.user) {
    const exists = error?.message?.toLowerCase().includes("already");
    return json({ error: exists ? "phone_taken" : "create_failed" }, exists ? 409 : 500);
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: data.user.id,
    phone,
    name,
    surname,
    role,
    grade,
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(data.user.id);
    return json({ error: "profile_failed" }, 500);
  }

  return json({ ok: true });
});
