-- Premium (1 990 ₸ в месяц): недельный тест и предметы с пометкой premium.
-- Проверка на сервере (complete_lesson, start_weekly_test) — в 0013: её включают после выкладки
-- нового приложения, иначе старая версия сайта не сможет сохранить урок по Әдебиет и Химии.
-- Пока оплата демонстрационная: buy_premium_demo() включает Premium на 30 дней без списания денег
-- и записывает платёж с provider = 'demo'. Настоящий провайдер (Kaspi Pay) добавится позже
-- своей функцией; демо-функции тогда нужно удалить.

-- ---------- Схема ----------
alter table public.profiles add column premium_until timestamptz;
alter table public.subjects add column premium boolean not null default false;

create table public.payments (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  plan text not null default 'premium_month',
  amount int not null,
  currency text not null default 'KZT',
  provider text not null check (provider in ('demo', 'kaspi')),
  status text not null default 'paid' check (status in ('pending', 'paid', 'failed', 'refunded')),
  period_start timestamptz,
  period_end timestamptz,
  created_at timestamptz not null default now()
);
create index payments_user_idx on public.payments (user_id, created_at desc);
alter table public.payments enable row level security;
create policy "own payments" on public.payments for select to authenticated
  using (user_id = (select auth.uid()));
create policy "admin read" on public.payments for select to authenticated
  using ((select public.is_admin()));
revoke insert, update, delete on public.payments from anon, authenticated;
-- premium_until меняют только функции ниже: прямое обновление профиля разрешено лишь для name, surname, grade, role (0001)

-- ---------- Проверки ----------
create or replace function public.is_premium(p_uid uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select premium_until > now() from public.profiles where id = p_uid), false);
$$;

create or replace function public.lesson_needs_premium(p_lesson_id int)
returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select s.premium
    from public.lessons l
    join public.chapters c on c.id = l.chapter_id
    join public.subjects s on s.id = c.subject_id
    where l.id = p_lesson_id
  ), false);
$$;

-- ---------- Демо-оплата ----------
create or replace function public.buy_premium_demo()
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_until timestamptz;
  v_start timestamptz := now();
  v_end timestamptz := now() + interval '30 days';
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  -- строка профиля блокируется: двойное нажатие не создаст два платежа
  select premium_until into v_until from public.profiles where id = v_uid for update;
  if not found then raise exception 'profile not found'; end if;
  if v_until > now() then raise exception 'already_premium'; end if;

  insert into public.payments (user_id, amount, provider, status, period_start, period_end)
  values (v_uid, 1990, 'demo', 'paid', v_start, v_end);
  update public.profiles set premium_until = v_end where id = v_uid;
  return jsonb_build_object('premium_until', v_end);
end;
$$;

-- Для репетиций: выключить демо-Premium и проверить сценарий покупки ещё раз
create or replace function public.cancel_premium_demo()
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  update public.payments set status = 'refunded'
    where user_id = v_uid and provider = 'demo' and status = 'paid' and period_end > now();
  update public.profiles set premium_until = null where id = v_uid;
end;
$$;

-- ---------- Права ----------
revoke execute on function public.is_premium(uuid), public.lesson_needs_premium(int),
  public.buy_premium_demo(), public.cancel_premium_demo() from public, anon;
grant execute on function public.lesson_needs_premium(int), public.buy_premium_demo(),
  public.cancel_premium_demo() to authenticated;
-- is_premium(uuid) принимает любой id: вызывать его могут только другие функции
-- (в Supabase новые функции по умолчанию доступны authenticated, поэтому отзываем явно)
revoke execute on function public.is_premium(uuid) from authenticated;

-- ---------- Новые предметы — по Premium ----------
-- Әдебиет и Химия (0008) открываются с Premium. Переключается в админке: Контент → предмет → «Premium».
update public.subjects set premium = true where slug in ('literature', 'chemistry');
