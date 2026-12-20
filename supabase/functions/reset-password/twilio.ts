// Twilio Verify: Twilio сам создаёт код, отправляет его и проверяет.
// Нужны секреты TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID.
// Язык сообщения Twilio выбирает сам по коду страны номера.
// Документация: https://www.twilio.com/docs/verify/api
import { type Channel, type Provider, ProviderError } from "./handler.ts";

export function twilioProvider(
  accountSid: string,
  authToken: string,
  serviceSid: string,
  fetchFn: typeof fetch = fetch,
): Provider {
  const base = `https://verify.twilio.com/v2/Services/${encodeURIComponent(serviceSid)}`;
  const auth = "Basic " + btoa(`${accountSid}:${authToken}`);

  async function post(path: string, params: Record<string, string>) {
    const res = await fetchFn(base + path, {
      method: "POST",
      headers: { Authorization: auth, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(params),
    });
    const data = await res.json().catch(() => ({}));
    return { res, data: data as { code?: number; status?: string; message?: string } };
  }

  // коды ошибок: https://www.twilio.com/docs/verify/api/error-codes
  function toError(status: number, code?: number) {
    if (status === 429 || code === 60203 || code === 60202 || code === 60212) return new ProviderError("too_many");
    if (code === 60200 || code === 60205 || code === 21211 || code === 21614) return new ProviderError("invalid_phone");
    if (code === 60223 || code === 60204) return new ProviderError("channel_unavailable");
    if (status === 404 || code === 20404) return new ProviderError("expired");
    return new ProviderError("failed");
  }

  return {
    async send(to: string, channel: Channel) {
      const { res, data } = await post("/Verifications", { To: to, Channel: channel });
      if (!res.ok) {
        console.error("twilio send failed", res.status, data.code, data.message);
        throw toError(res.status, data.code);
      }
    },
    async check(to: string, code: string) {
      const { res, data } = await post("/VerificationCheck", { To: to, Code: code });
      if (!res.ok) {
        console.error("twilio check failed", res.status, data.code, data.message);
        throw toError(res.status, data.code);
      }
      return data.status === "approved";
    },
  };
}
