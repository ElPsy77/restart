-- Напоминания о стрике.
-- Сайт/PWA: Web Push. Браузер даёт подписку (endpoint + ключи), мы храним её здесь,
-- а edge-функция streak-reminders раз в день (19:00 по Алматы) шлёт напоминание тем,
-- кто сегодня ещё не прошёл урок. В приложении Android/iOS напоминания локальные
-- (планируются на устройстве), эта таблица им не нужна.

create table if not exists public.push_subscriptions (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_sent_at timestamptz
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
-- Ученик видит только свои подписки; пишет через функции ниже.
drop policy if exists "push_subscriptions own select" on public.push_subscriptions;
create policy "push_subscriptions own select" on public.push_subscriptions
  for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.push_subscriptions from anon, authenticated;

-- Сохранить подписку этого устройства. Если тем же браузером раньше пользовался
-- другой ученик, подписка переходит к текущему (напоминания не уйдут чужому).
create or replace function public.save_push_subscription(
  p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if p_endpoint is null or p_endpoint !~ '^https://' or length(p_endpoint) > 1000
     or coalesce(p_p256dh, '') = '' or length(p_p256dh) > 200
     or coalesce(p_auth, '') = '' or length(p_auth) > 100 then
    raise exception 'invalid_subscription';
  end if;
  -- не больше 10 устройств на ученика: старые уходят
  delete from public.push_subscriptions
  where id in (
    select id from public.push_subscriptions
    where user_id = v_uid and endpoint <> p_endpoint
    order by created_at desc offset 9);
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (v_uid, p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
        user_agent = excluded.user_agent, created_at = now(), last_sent_at = null;
end $$;

create or replace function public.delete_push_subscription(p_endpoint text)
returns void
language sql security definer set search_path = '' as $$
  delete from public.push_subscriptions where user_id = auth.uid() and endpoint = p_endpoint;
$$;

-- Кому сегодня слать напоминание: подписан, сегодня урок не проходил,
-- сегодня ещё не напоминали, был активен за последние 30 дней (или ещё ни разу).
-- Даты в UTC, как в complete_lesson (current_date). 14:00 UTC = 19:00 в Алматы.
create or replace function public.push_reminder_targets()
returns table (
  subscription_id bigint, endpoint text, p256dh text, auth text,
  name text, streak int, last_active_date date)
language sql stable security definer set search_path = '' as $$
  select s.id, s.endpoint, s.p256dh, s.auth, p.name, p.streak, p.last_active_date
  from public.push_subscriptions s
  join public.profiles p on p.id = s.user_id
  where (p.last_active_date is null
         or (p.last_active_date < current_date and p.last_active_date >= current_date - 30))
    and (s.last_sent_at is null or s.last_sent_at < current_date::timestamptz)
  order by s.id;
$$;

-- Ключи и секрет хранятся в Vault и создаются сами, руками их никуда вписывать не нужно:
--   streak_cron_secret — случайная строка, создаётся этой миграцией; pg_cron шлёт её функции;
--   vapid_keys / vapid_public_key — ключи Web Push, их создаёт edge-функция при первом запуске.
-- Читать секреты может только service_role (edge-функция), публичный ключ — любой ученик.
do $$
begin
  if to_regclass('vault.secrets') is null then
    raise notice 'Vault недоступен: секрет для расписания не создан';
    return;
  end if;
  if not exists (select 1 from vault.secrets where name = 'streak_cron_secret') then
    perform vault.create_secret(
      replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
      'streak_cron_secret', 'Restart: секрет вызова edge-функции streak-reminders из pg_cron');
  end if;
end $$;

create or replace function public.push_server_config()
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'cron_secret', (select decrypted_secret from vault.decrypted_secrets where name = 'streak_cron_secret'),
    'vapid_keys', (select decrypted_secret from vault.decrypted_secrets where name = 'vapid_keys'));
$$;

-- Сохранить ключи VAPID один раз: от них зависят все подписки, поэтому не перезаписываем.
create or replace function public.push_save_vapid_keys(p_keys text, p_public_key text)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('restart.vapid_keys'));
  if exists (select 1 from vault.secrets where name = 'vapid_keys') then return false; end if;
  perform vault.create_secret(p_keys, 'vapid_keys', 'Restart: ключи VAPID для Web Push (JWK)');
  perform vault.create_secret(p_public_key, 'vapid_public_key', 'Restart: публичный ключ VAPID (applicationServerKey)');
  return true;
end $$;

create or replace function public.push_public_key()
returns text
language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'vapid_public_key';
$$;

revoke execute on function public.save_push_subscription(text, text, text, text),
  public.delete_push_subscription(text), public.push_public_key() from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text),
  public.delete_push_subscription(text), public.push_public_key() to authenticated;
revoke execute on function public.push_reminder_targets(), public.push_server_config(),
  public.push_save_vapid_keys(text, text) from public, anon, authenticated;
grant execute on function public.push_reminder_targets(), public.push_server_config(),
  public.push_save_vapid_keys(text, text) to service_role;

-- Расписание: каждый день в 14:00 UTC вызвать edge-функцию.
-- Адрес проекта лежит в Vault (кладут один раз, это не секрет):
--   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
-- Где pg_cron/pg_net нет (локальная база), этот шаг пропускается.
do $outer$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron')
     or not exists (select 1 from pg_available_extensions where name = 'pg_net') then
    raise notice 'pg_cron/pg_net недоступны: расписание напоминаний не создано';
    return;
  end if;
  create extension if not exists pg_net with schema extensions;
  create extension if not exists pg_cron;
  perform cron.schedule(
    'streak-reminders',
    '0 14 * * *',
    $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
             || '/functions/v1/streak-reminders',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'streak_cron_secret')),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000
    );
    $job$
  );
end
$outer$;
