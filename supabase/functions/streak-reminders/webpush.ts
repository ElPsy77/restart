// Отправка Web Push (VAPID + шифрование aes128gcm) через jsr:@negrel/webpush.
import * as webpush from "jsr:@negrel/webpush@0.5.0";
import type { Message, SendResult, Target } from "./handler.ts";

// Новая пара ключей: JSON для хранения и публичный ключ для браузера (applicationServerKey).
export async function generateVapidKeys() {
  const keys = await webpush.generateVapidKeys({ extractable: true });
  return {
    keys: JSON.stringify(await webpush.exportVapidKeys(keys)),
    publicKey: await webpush.exportApplicationServerKey(keys),
  };
}

export async function webPushSender(vapidKeysJson: string, contact: string) {
  const vapidKeys = await webpush.importVapidKeys(JSON.parse(vapidKeysJson), { extractable: false });
  const server = await webpush.ApplicationServer.new({ contactInformation: contact, vapidKeys });

  return async (t: Target, m: Message): Promise<SendResult> => {
    const subscriber = server.subscribe({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } });
    try {
      // TTL 6 часов: напоминание в 19:00 после полуночи уже бессмысленно
      await subscriber.pushTextMessage(JSON.stringify(m), {
        ttl: 6 * 3600,
        urgency: webpush.Urgency.Normal,
        topic: m.tag,
      });
      return "ok";
    } catch (e) {
      if (e instanceof webpush.PushMessageError) {
        const status = e.response.status;
        await e.response.body?.cancel();
        // 404/410: подписка больше не существует (браузер отписался или сменил ключи)
        if (status === 404 || status === 410) return "gone";
        console.error("push failed", status);
      } else {
        console.error("push failed", e instanceof Error ? e.message : e);
      }
      return "failed";
    }
  };
}
