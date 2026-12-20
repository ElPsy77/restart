// Настоящая отправка в локальный «push-сервис»: проверяем заголовки VAPID и то,
// что браузер расшифрует ровно наше сообщение (RFC 8291 / RFC 8188).
// deno test --allow-net supabase/functions/streak-reminders/
import { assert, assertEquals } from "jsr:@std/assert@1";
import { decodeBase64Url, encodeBase64Url } from "jsr:@std/encoding@1/base64url";
import * as webpush from "jsr:@negrel/webpush@0.5.0";
import type { Message, Target } from "./handler.ts";
import { webPushSender } from "./webpush.ts";

const te = new TextEncoder();
const cat = (...parts: Uint8Array[]): Uint8Array<ArrayBuffer> => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) out.set(p, (o += p.length) - p.length);
  return out;
};
async function hmac(key: Uint8Array<ArrayBuffer>, data: Uint8Array<ArrayBuffer>) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}

// «Браузер»: ключи подписки
async function makeBrowser() {
  const keys = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const pub = new Uint8Array(await crypto.subtle.exportKey("raw", keys.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  return { keys, pub, auth };
}

async function decrypt(body: Uint8Array, b: Awaited<ReturnType<typeof makeBrowser>>) {
  const salt = body.slice(0, 16);
  const idlen = body[20];
  const asPub = body.slice(21, 21 + idlen);
  const ciphertext = body.slice(21 + idlen);
  const asKey = await crypto.subtle.importKey("raw", asPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: asKey }, b.keys.privateKey, 256));
  const prkKey = await hmac(b.auth, ecdh);
  const ikm = await hmac(prkKey, cat(te.encode("WebPush: info\0"), b.pub, asPub, new Uint8Array([1])));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, te.encode("Content-Encoding: aes128gcm\0\x01"))).slice(0, 16);
  const nonce = (await hmac(prk, te.encode("Content-Encoding: nonce\0\x01"))).slice(0, 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"]);
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce }, key, ciphertext));
  let end = plain.length - 1;
  while (end > 0 && plain[end] === 0) end--;
  assertEquals(plain[end], 2, "последняя запись должна заканчиваться разделителем 0x02");
  return new TextDecoder().decode(plain.slice(0, end));
}

Deno.test("Web Push: заголовки, расшифровка и коды ответа push-сервиса", async () => {
  const vapid = await webpush.generateVapidKeys({ extractable: true });
  const vapidJson = JSON.stringify(await webpush.exportVapidKeys(vapid));
  const appServerKey = await webpush.exportApplicationServerKey(vapid);

  const got: Array<{ path: string; headers: Headers; body: Uint8Array }> = [];
  const server = Deno.serve({ port: 0, hostname: "127.0.0.1", onListen() {} }, async (req) => {
    const path = new URL(req.url).pathname;
    got.push({ path, headers: req.headers, body: new Uint8Array(await req.arrayBuffer()) });
    const status = { "/ok": 201, "/gone": 410, "/expired": 404, "/broken": 500 }[path] ?? 400;
    return new Response(null, { status });
  });
  const base = `http://127.0.0.1:${server.addr.port}`;

  try {
    const browser = await makeBrowser();
    const t = (path: string): Target => ({
      subscription_id: 1,
      endpoint: base + path,
      p256dh: encodeBase64Url(browser.pub),
      auth: encodeBase64Url(browser.auth),
      name: "Айгерім",
      streak: 5,
      last_active_date: "2026-12-19",
    });
    const msg: Message = { title: "🔥 Стрикіңді сақта!", body: "Бүгін бір сабақ өтсең, 5 күндік стрик үзілмейді.", url: "/", tag: "streak" };
    const send = await webPushSender(vapidJson, "https://restart.example");

    assertEquals(await send(t("/ok"), msg), "ok");
    assertEquals(await send(t("/gone"), msg), "gone");
    assertEquals(await send(t("/expired"), msg), "gone");
    assertEquals(await send(t("/broken"), msg), "failed");

    const first = got[0];
    assertEquals(first.headers.get("content-encoding"), "aes128gcm");
    assertEquals(first.headers.get("ttl"), "21600");
    assertEquals(first.headers.get("topic"), "streak");
    const authz = first.headers.get("authorization") ?? "";
    assert(authz.startsWith("vapid t="), authz);
    // k= — тот же публичный ключ, что вписан в приложение (applicationServerKey)
    assertEquals(authz.split("k=")[1], appServerKey);
    const jwtPayload = JSON.parse(new TextDecoder().decode(decodeBase64Url(authz.slice(8).split(".")[1])));
    assertEquals(jwtPayload.aud, base);
    assertEquals(jwtPayload.sub, "https://restart.example");

    assertEquals(JSON.parse(await decrypt(first.body, browser)), msg);
  } finally {
    await server.shutdown();
  }
});
