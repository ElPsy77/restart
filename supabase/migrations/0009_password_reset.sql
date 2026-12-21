-- Восстановление пароля по коду из SMS (edge-функция reset-password).
-- Код создаёт и проверяет провайдер (Twilio Verify), а эта таблица нужна для ограничений:
-- новый код не чаще раза в минуту и не больше 5 в час на номер, не больше 20 в час с одного IP
-- и 60 в час на всё приложение (чтобы чужие запросы не съели баланс SMS);
-- после 5 неверных кодов нужно запросить новый.
-- Политик нет: таблицу читает и пишет только edge-функция с service role.

create table public.password_resets (
  id bigserial primary key,
  phone text not null,
  channel text not null check (channel in ('sms', 'whatsapp')),
  ip text,
  failed_checks int not null default 0,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.password_resets (phone, created_at desc);
create index on public.password_resets (ip, created_at desc);
create index on public.password_resets (created_at);

alter table public.password_resets enable row level security;
revoke all on public.password_resets from anon, authenticated;
