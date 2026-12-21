// deno test supabase/functions/streak-reminders/
import { assertEquals } from "jsr:@std/assert@1";
import { authorized, type Deps, ensureVapidKeys, type Message, messageFor, run, type SendResult, type Target } from "./handler.ts";

const NOW = new Date("2026-12-20T14:00:00Z");

function target(id: number, patch: Partial<Target> = {}): Target {
  return {
    subscription_id: id,
    endpoint: `https://push.example/${id}`,
    p256dh: "k",
    auth: "a",
    name: "Айгерім",
    streak: 5,
    last_active_date: "2026-12-19",
    ...patch,
  };
}

function fakeDeps(targets: Target[], results: Record<number, SendResult | "throw"> = {}) {
  const sent: Array<[number, Message]> = [];
  const calls = { markSent: [] as number[][], remove: [] as number[][] };
  const deps: Deps = {
    targets: () => Promise.resolve(targets),
    send(t, m) {
      sent.push([t.subscription_id, m]);
      const r = results[t.subscription_id] ?? "ok";
      return r === "throw" ? Promise.reject(new Error("boom")) : Promise.resolve(r);
    },
    markSent: (ids) => {
      calls.markSent.push(ids);
      return Promise.resolve();
    },
    remove: (ids) => {
      calls.remove.push(ids);
      return Promise.resolve();
    },
    now: () => NOW,
  };
  return { deps, sent, calls };
}

Deno.test("стрик вчера: напоминание сохранить стрик с числом дней", () => {
  const m = messageFor(target(1), NOW);
  assertEquals(m.title, "🔥 Стрикіңді сақта!");
  assertEquals(m.body, "Бүгін бір сабақ өтсең, 5 күндік стрик үзілмейді.");
  assertEquals(m.url, "/");
});

Deno.test("стрик уже прерван или его не было: общее напоминание", () => {
  const generic = "Бүгін бір сабақ өтіп, жаңа стрик баста!";
  assertEquals(messageFor(target(1, { last_active_date: "2026-12-17" }), NOW).body, generic);
  assertEquals(messageFor(target(1, { last_active_date: null, streak: 0 }), NOW).body, generic);
  assertEquals(messageFor(target(1, { streak: 0 }), NOW).body, generic);
});

Deno.test("рассылка: считает отправленные, удаляет исчезнувшие подписки, ошибки не ломают остальных", async () => {
  const targets = Array.from({ length: 45 }, (_, i) => target(i + 1));
  const { deps, sent, calls } = fakeDeps(targets, { 3: "gone", 7: "failed", 9: "throw", 44: "gone" });
  const summary = await run(deps);
  assertEquals(summary, { targets: 45, sent: 41, gone: 2, failed: 2 });
  assertEquals(sent.length, 45);
  assertEquals(calls.remove, [[3, 44]]);
  assertEquals(calls.markSent.length, 1);
  assertEquals(calls.markSent[0].length, 41);
  assertEquals(calls.markSent[0].includes(3) || calls.markSent[0].includes(7) || calls.markSent[0].includes(9), false);
});

Deno.test("пустой список: ничего не пишет в базу", async () => {
  const { deps, calls } = fakeDeps([]);
  assertEquals(await run(deps), { targets: 0, sent: 0, gone: 0, failed: 0 });
  assertEquals(calls, { markSent: [], remove: [] });
});

Deno.test("dry_run: ничего не отправляет, показывает пример", async () => {
  const { deps, sent, calls } = fakeDeps([target(1), target(2)]);
  const summary = await run(deps, { dryRun: true });
  assertEquals(summary.targets, 2);
  assertEquals(summary.dry_run, true);
  assertEquals(summary.sample?.title, "🔥 Стрикіңді сақта!");
  assertEquals(sent.length, 0);
  assertEquals(calls, { markSent: [], remove: [] });
});

Deno.test("доступ только с верным секретом", () => {
  assertEquals(authorized("Bearer s3cret-value", "s3cret-value"), true);
  assertEquals(authorized("Bearer s3cret-valuX", "s3cret-value"), false);
  assertEquals(authorized("Bearer s3cret", "s3cret-value"), false);
  assertEquals(authorized("s3cret-value", "s3cret-value"), false);
  assertEquals(authorized(null, "s3cret-value"), false);
  assertEquals(authorized("Bearer ", ""), false);
});

Deno.test("ключи VAPID: есть — берутся как есть, нет — создаются один раз", async () => {
  let stored: string | null = "existing";
  let generated = 0;
  const store = {
    read: () => Promise.resolve(stored),
    save: (k: string) => {
      stored ??= k;
      return Promise.resolve();
    },
    generate: () => {
      generated++;
      return Promise.resolve({ keys: `new${generated}`, publicKey: "pub" });
    },
  };
  assertEquals(await ensureVapidKeys(store), "existing");
  assertEquals(generated, 0);
  stored = null;
  assertEquals(await ensureVapidKeys(store), "new1");
  // параллельный запуск уже сохранил свои ключи: берём их, а не созданные сейчас
  stored = null;
  const racing = { ...store, save: () => ((stored = "winner"), Promise.resolve()) };
  assertEquals(await ensureVapidKeys(racing), "winner");
});
