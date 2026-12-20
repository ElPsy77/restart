// Логика напоминаний о стрике без сети и базы: так её можно проверить тестами.

export interface Target {
  subscription_id: number;
  endpoint: string;
  p256dh: string;
  auth: string;
  name: string;
  streak: number;
  last_active_date: string | null; // YYYY-MM-DD (UTC, как current_date в базе)
}

export interface Message {
  title: string;
  body: string;
  url: string;
  tag: string;
}

export type SendResult = "ok" | "gone" | "failed";

export interface Deps {
  targets(): Promise<Target[]>;
  send(target: Target, message: Message): Promise<SendResult>;
  markSent(ids: number[]): Promise<void>;
  remove(ids: number[]): Promise<void>;
  now(): Date;
}

export interface Summary {
  targets: number;
  sent: number;
  gone: number;
  failed: number;
  dry_run?: boolean;
  sample?: Message;
}

const BATCH = 20;

function utcDate(d: Date, shiftDays = 0) {
  return new Date(d.getTime() + shiftDays * 86_400_000).toISOString().slice(0, 10);
}

// Стрик ещё жив, если последний урок был вчера: сегодня его можно сохранить.
export function messageFor(t: Target, now: Date): Message {
  const atRisk = t.streak > 0 && t.last_active_date === utcDate(now, -1);
  if (atRisk) {
    return {
      title: "🔥 Стрикіңді сақта!",
      body: `Бүгін бір сабақ өтсең, ${t.streak} күндік стрик үзілмейді.`,
      url: "/",
      tag: "streak",
    };
  }
  return {
    title: "Restart 📚",
    body: "Бүгін бір сабақ өтіп, жаңа стрик баста!",
    url: "/",
    tag: "streak",
  };
}

export async function run(deps: Deps, opts: { dryRun?: boolean } = {}): Promise<Summary> {
  const targets = await deps.targets();
  const now = deps.now();
  if (opts.dryRun) {
    return {
      targets: targets.length,
      sent: 0,
      gone: 0,
      failed: 0,
      dry_run: true,
      sample: targets[0] ? messageFor(targets[0], now) : undefined,
    };
  }

  const sent: number[] = [];
  const gone: number[] = [];
  let failed = 0;
  for (let i = 0; i < targets.length; i += BATCH) {
    const batch = targets.slice(i, i + BATCH);
    const results = await Promise.all(
      batch.map((t) => deps.send(t, messageFor(t, now)).catch((): SendResult => "failed")),
    );
    results.forEach((r, j) => {
      const id = batch[j].subscription_id;
      if (r === "ok") sent.push(id);
      else if (r === "gone") gone.push(id);
      else failed++;
    });
  }
  if (sent.length) await deps.markSent(sent);
  if (gone.length) await deps.remove(gone);
  return { targets: targets.length, sent: sent.length, gone: gone.length, failed };
}

// Ключи VAPID создаются при первом запуске и хранятся в Vault (push_save_vapid_keys).
// Если два запуска создали ключи одновременно, сохраняются одни, и оба берут их.
export interface KeyStore {
  read(): Promise<string | null>;
  save(keys: string, publicKey: string): Promise<void>;
  generate(): Promise<{ keys: string; publicKey: string }>;
}

export async function ensureVapidKeys(store: KeyStore): Promise<string> {
  const existing = await store.read();
  if (existing) return existing;
  const fresh = await store.generate();
  await store.save(fresh.keys, fresh.publicKey);
  return (await store.read()) ?? fresh.keys;
}

// Сравнение секрета за одинаковое время, чтобы его нельзя было подобрать по задержке.
export function authorized(header: string | null, secret: string): boolean {
  if (!secret || !header?.startsWith("Bearer ")) return false;
  const a = new TextEncoder().encode(header.slice(7));
  const b = new TextEncoder().encode(secret);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}
