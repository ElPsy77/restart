-- Restart: базовая схема (MVP)

-- Профиль ученика (1:1 с auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  surname text not null default '',
  phone text not null unique,
  role text not null check (role in ('boy', 'girl')),
  grade int not null check (grade between 1 and 11),
  streak int not null default 0,
  coins int not null default 0,
  points int not null default 0,
  multiplier int not null default 1,
  balance numeric(12,2) not null default 0,
  last_active_date date,
  created_at timestamptz not null default now()
);

create table public.subjects (
  id serial primary key,
  slug text not null unique,
  title text not null,
  icon text not null default 'math',
  sort int not null default 0
);

-- Тарау (раздел) внутри предмета и класса
create table public.chapters (
  id serial primary key,
  subject_id int not null references public.subjects(id) on delete cascade,
  grade int not null,
  number int not null,
  topic_number int not null default 1,
  title text not null,
  slogan text not null default 'Білім таппай мақтанба!',
  character text not null default 'abai',
  color text not null default 'blue' check (color in ('blue', 'yellow', 'green', 'purple')),
  sort int not null default 0
);

create table public.lessons (
  id serial primary key,
  chapter_id int not null references public.chapters(id) on delete cascade,
  number int not null,
  title text not null,
  video_url text,
  reward int not null default 10
);

-- Задания. Правильные ответы лежат отдельно и клиенту недоступны.
create table public.tasks (
  id serial primary key,
  lesson_id int not null references public.lessons(id) on delete cascade,
  sort int not null default 0,
  type text not null check (type in ('choice', 'input', 'match', 'letters')),
  prompt text not null,
  question text,
  payload jsonb not null default '{}'::jsonb
);

create table public.task_answers (
  task_id int primary key references public.tasks(id) on delete cascade,
  answer jsonb not null
);

create table public.task_attempts (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id int not null references public.tasks(id) on delete cascade,
  correct boolean not null,
  created_at timestamptz not null default now()
);
create index on public.task_attempts (user_id, task_id);

create table public.lesson_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id int not null references public.lessons(id) on delete cascade,
  video_watched boolean not null default false,
  completed boolean not null default false,
  correct int not null default 0,
  total int not null default 0,
  coins_earned int not null default 0,
  completed_at timestamptz,
  primary key (user_id, lesson_id)
);

create table public.balance_transactions (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  amount numeric(12,2) not null,
  kind text not null default 'cashback' check (kind in ('cashback', 'streak', 'withdraw', 'income')),
  created_at timestamptz not null default now()
);

create table public.withdraw_requests (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

-- RLS
alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.chapters enable row level security;
alter table public.lessons enable row level security;
alter table public.tasks enable row level security;
alter table public.task_answers enable row level security;
alter table public.task_attempts enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.balance_transactions enable row level security;
alter table public.withdraw_requests enable row level security;

create policy "own profile read" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own profile update" on public.profiles for update to authenticated using (id = (select auth.uid()));

create policy "content read" on public.subjects for select to authenticated using (true);
create policy "content read" on public.chapters for select to authenticated using (true);
create policy "content read" on public.lessons for select to authenticated using (true);
create policy "content read" on public.tasks for select to authenticated using (true);
-- task_answers: политик нет => клиент не видит ответы

create policy "own attempts" on public.task_attempts for select to authenticated using (user_id = (select auth.uid()));
create policy "own progress" on public.lesson_progress for select to authenticated using (user_id = (select auth.uid()));
create policy "own tx" on public.balance_transactions for select to authenticated using (user_id = (select auth.uid()));
create policy "own withdraw read" on public.withdraw_requests for select to authenticated using (user_id = (select auth.uid()));

-- Пользователь может менять только безопасные поля профиля
revoke update on public.profiles from authenticated;
grant update (name, surname, grade, role) on public.profiles to authenticated;

-- Лидерборд по классу (без телефонов)
create or replace function public.leaderboard(p_grade int)
returns table (id uuid, name text, surname text, points int, streak int, role text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.surname, p.points, p.streak, p.role
  from public.profiles p
  where p.grade = p_grade
  order by p.points desc, p.created_at
  limit 50;
$$;

-- Проверка одного задания
create or replace function public.check_task(p_task_id int, p_answer jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_correct_answer jsonb;
  v_type text;
  v_ok boolean;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select a.answer, t.type into v_correct_answer, v_type
  from public.task_answers a join public.tasks t on t.id = a.task_id
  where a.task_id = p_task_id;
  if v_correct_answer is null then raise exception 'task not found'; end if;

  if v_type = 'input' then
    v_ok := lower(trim(p_answer #>> '{}')) = any (
      select lower(trim(x)) from jsonb_array_elements_text(v_correct_answer) x);
  elsif v_type = 'match' then
    -- ответ: массив пар [[левый, правый], ...]; порядок пар не важен
    v_ok := (select coalesce(jsonb_agg(x order by x::text), '[]') from jsonb_array_elements(p_answer) x)
          = (select coalesce(jsonb_agg(x order by x::text), '[]') from jsonb_array_elements(v_correct_answer) x);
  else
    v_ok := p_answer = v_correct_answer;
  end if;

  insert into public.task_attempts (user_id, task_id, correct) values (auth.uid(), p_task_id, v_ok);
  return jsonb_build_object('correct', v_ok, 'answer', v_correct_answer);
end;
$$;

-- Отметить просмотр видео
create or replace function public.mark_video_watched(p_lesson_id int)
returns void
language sql security definer set search_path = '' as $$
  insert into public.lesson_progress (user_id, lesson_id, video_watched)
  values (auth.uid(), p_lesson_id, true)
  on conflict (user_id, lesson_id) do update set video_watched = true;
$$;

-- Завершение урока: считает первые попытки, начисляет монеты/очки, обновляет стрик
create or replace function public.complete_lesson(p_lesson_id int)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_total int;
  v_correct int;
  v_reward int;
  v_coins int;
  v_already boolean;
  v_last date;
  v_streak int;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;

  select count(*) into v_total from public.tasks where lesson_id = p_lesson_id;
  select count(*) into v_correct from (
    select distinct on (a.task_id) a.correct
    from public.task_attempts a join public.tasks t on t.id = a.task_id
    where a.user_id = v_uid and t.lesson_id = p_lesson_id
    order by a.task_id, a.created_at
  ) first_attempts where correct;

  select reward into v_reward from public.lessons where id = p_lesson_id;
  select coalesce(completed, false) into v_already from public.lesson_progress
    where user_id = v_uid and lesson_id = p_lesson_id;
  v_already := coalesce(v_already, false);

  v_coins := case when v_already or v_total = 0 then 0
                  else round(v_reward * v_correct::numeric / v_total)::int end;

  insert into public.lesson_progress (user_id, lesson_id, completed, correct, total, coins_earned, completed_at)
  values (v_uid, p_lesson_id, true, v_correct, v_total, v_coins, now())
  on conflict (user_id, lesson_id) do update
    set completed = true,
        correct = greatest(public.lesson_progress.correct, excluded.correct),
        total = excluded.total,
        coins_earned = public.lesson_progress.coins_earned + excluded.coins_earned,
        completed_at = coalesce(public.lesson_progress.completed_at, now());

  select last_active_date, streak into v_last, v_streak from public.profiles where id = v_uid;
  v_streak := case
    when v_last = current_date then v_streak
    when v_last = current_date - 1 then v_streak + 1
    else 1 end;

  update public.profiles
    set coins = coins + v_coins,
        points = points + v_correct * 10,
        streak = v_streak,
        last_active_date = current_date
    where id = v_uid;

  return jsonb_build_object('correct', v_correct, 'total', v_total, 'coins', v_coins, 'streak', v_streak);
end;
$$;

-- Заявка на вывод средств
create or replace function public.request_withdraw(p_amount numeric)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_balance numeric;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select balance into v_balance from public.profiles where id = auth.uid();
  if p_amount <= 0 or p_amount > v_balance then raise exception 'invalid amount'; end if;
  insert into public.withdraw_requests (user_id, amount) values (auth.uid(), p_amount);
end;
$$;

revoke execute on function public.leaderboard(int), public.check_task(int, jsonb),
  public.mark_video_watched(int), public.complete_lesson(int), public.request_withdraw(numeric) from public, anon;
grant execute on function public.leaderboard(int), public.check_task(int, jsonb),
  public.mark_video_watched(int), public.complete_lesson(int), public.request_withdraw(numeric) to authenticated;
