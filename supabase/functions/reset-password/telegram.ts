// Telegram Bot API: отправка сообщений и настройка webhook.
import type { Bot } from "./handler.ts";

type Fetch = typeof fetch;

export function telegramBot(token: string, fetchFn: Fetch = fetch) {
  const api = async <T>(method: string, params: Record<string, unknown> = {}): Promise<T> => {
    const res = await fetchFn(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) throw new Error(`telegram ${method}: ${res.status} ${data.description ?? ""}`.trim());
    return data.result as T;
  };

  let username: Promise<string> | null = null;
  const bot: Bot = {
    username() {
      // имя бота не меняется: спрашиваем один раз на запуск функции
      username ??= api<{ username: string }>("getMe").then((r) => r.username).catch((e) => {
        username = null;
        throw e;
      });
      return username;
    },
    async send(chatId, text, opts = {}) {
      await api("sendMessage", {
        chat_id: chatId,
        text,
        ...(opts.html ? { parse_mode: "HTML" } : {}),
        ...(opts.keyboard ? { reply_markup: opts.keyboard } : {}),
        link_preview_options: { is_disabled: true },
      });
    },
  };

  // Webhook ставится сам: при первом обращении функция сверяет адрес в Telegram и при
  // необходимости ставит свой. В адресе — отпечаток токена, поэтому новый токен
  // (или новый бот) тоже переставит webhook.
  async function ensureWebhook(url: string, secret: string) {
    const info = await api<{ url: string }>("getWebhookInfo");
    if (info.url === url) return false;
    await api("setWebhook", { url, secret_token: secret, allowed_updates: ["message"], drop_pending_updates: true });
    return true;
  }

  return { bot, ensureWebhook };
}

// Секрет webhook (заголовок X-Telegram-Bot-Api-Secret-Token) и отпечаток для адреса
// выводятся из токена бота: отдельный секрет хранить не нужно.
export async function webhookSecrets(token: string) {
  const hex = async (label: string) => {
    const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${label}:${token}`)));
    return Array.from(d, (b) => b.toString(16).padStart(2, "0")).join("");
  };
  return { secret: await hex("restart-webhook-secret"), tag: (await hex("restart-webhook-tag")).slice(0, 8) };
}
