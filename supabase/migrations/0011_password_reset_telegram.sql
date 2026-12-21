-- Восстановление пароля через Telegram-бота вместо SMS (edge-функция reset-password).
-- Приложение получает ссылку t.me/<бот>?start=<token>; бот запоминает чат, просит номер
-- кнопкой «Нөмірімді жіберу» и, если номер совпадает, присылает код. Код хранится только
-- как хэш (HMAC с токеном бота). Ограничения из 0009 остаются.

alter table public.password_resets drop constraint if exists password_resets_channel_check;
alter table public.password_resets add constraint password_resets_channel_check
  check (channel in ('sms', 'whatsapp', 'telegram'));

alter table public.password_resets
  add column if not exists token text,
  add column if not exists chat_id bigint,
  add column if not exists code_hash text,
  add column if not exists code_sent_at timestamptz,
  add column if not exists codes_sent int not null default 0;

create unique index if not exists password_resets_token_idx on public.password_resets (token);
create index if not exists password_resets_chat_idx on public.password_resets (chat_id, created_at desc);
