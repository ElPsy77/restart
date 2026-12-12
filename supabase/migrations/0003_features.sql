-- Restart: новости, уведомления, сообщения об ошибках, рейтинг за неделю и месяц,
-- недельный тест, траектория развития, материалы к урокам, задания с картинкой и аудио.

-- ---------- Новости ----------
create table public.news (
  id bigserial primary key,
  category text not null default 'ОҚИҒАЛАР',
  color text not null default 'yellow' check (color in ('blue', 'yellow', 'green', 'purple')),
  title text not null,
  body text not null default '',
  image_url text,
  published_at timestamptz not null default now()
);
alter table public.news enable row level security;
create policy "news read" on public.news for select to authenticated using (published_at <= now());

-- ---------- Уведомления: user_id = null — для всех ----------
create table public.notifications (
  id bigserial primary key,
  user_id uuid references auth.users(id) on delete cascade,
  kind text not null default 'info' check (kind in ('info', 'star')),
  title text not null,
  body text not null default '',
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id);

create table public.notification_reads (
  user_id uuid not null references auth.users(id) on delete cascade,
  notification_id bigint not null references public.notifications(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (user_id, notification_id)
);

alter table public.notifications enable row level security;
alter table public.notification_reads enable row level security;
create policy "notifications read" on public.notifications for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));
create policy "own reads" on public.notification_reads for select to authenticated
  using (user_id = (select auth.uid()));

-- Отметить все уведомления прочитанными
create or replace function public.mark_notifications_read()
returns void
language sql security definer set search_path = '' as $$
  insert into public.notification_reads (user_id, notification_id)
  select auth.uid(), n.id
  from public.notifications n
  where auth.uid() is not null and (n.user_id is null or n.user_id = auth.uid())
  on conflict do nothing;
$$;

-- ---------- Сообщения об ошибках в заданиях (читают админы в Supabase Dashboard) ----------
create table public.task_reports (
  id bigserial primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  task_id int references public.tasks(id) on delete set null,
  message text not null check (char_length(message) between 3 and 1000),
  created_at timestamptz not null default now()
);
alter table public.task_reports enable row level security;
create policy "own reports insert" on public.task_reports for insert to authenticated
  with check (user_id = (select auth.uid()));

-- ---------- История очков: нужна для рейтинга за неделю и месяц ----------
create table public.points_log (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount int not null,
  source text not null default 'lesson',
  created_at timestamptz not null default now()
);
create index on public.points_log (user_id, created_at);
alter table public.points_log enable row level security;
-- политик нет: таблица читается только функцией leaderboard()

-- уже пройденные уроки переносим в историю (приблизительно, по дате прохождения)
insert into public.points_log (user_id, amount, source, created_at)
select user_id, correct * 10, 'lesson', coalesce(completed_at, now())
from public.lesson_progress
where completed and correct > 0;

-- Завершение урока: как раньше + запись в историю очков, номер урока («деңгей») и последний ли он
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
  v_number int;
  v_chapter int;
  v_max int;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;

  select count(*) into v_total from public.tasks where lesson_id = p_lesson_id;
  select count(*) into v_correct from (
    select distinct on (a.task_id) a.correct
    from public.task_attempts a join public.tasks t on t.id = a.task_id
    where a.user_id = v_uid and t.lesson_id = p_lesson_id
    order by a.task_id, a.created_at
  ) first_attempts where correct;

  select reward, number, chapter_id into v_reward, v_number, v_chapter from public.lessons where id = p_lesson_id;
  select max(number) into v_max from public.lessons where chapter_id = v_chapter;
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

  if v_correct > 0 then
    insert into public.points_log (user_id, amount, source) values (v_uid, v_correct * 10, 'lesson');
  end if;

  return jsonb_build_object(
    'correct', v_correct, 'total', v_total, 'coins', v_coins, 'streak', v_streak,
    'points', v_correct * 10, 'level', v_number, 'last', v_number >= v_max);
end;
$$;

-- Рейтинг: 'week' и 'month' — очки за текущую неделю / месяц (время Алматы), 'all' — за всё время
drop function if exists public.leaderboard(int);
create or replace function public.leaderboard(p_grade int, p_period text default 'all')
returns table (id uuid, name text, surname text, points int, streak int, role text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.surname,
    case
      when p_period in ('week', 'month') then coalesce((
        select sum(l.amount) from public.points_log l
        where l.user_id = p.id
          and l.created_at >= date_trunc(case when p_period = 'week' then 'week' else 'month' end,
                                         now() at time zone 'Asia/Almaty') at time zone 'Asia/Almaty'
      ), 0)::int
      else p.points
    end,
    p.streak, p.role
  from public.profiles p
  where p.grade = p_grade
  order by 4 desc, p.created_at
  limit 50;
$$;

-- ---------- Недельный тест: до 10 случайных заданий из пройденных уроков, один раз в неделю ----------
create table public.weekly_tests (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  task_ids int[] not null,
  total int not null,
  correct int,
  points int,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (user_id, week_start)
);
alter table public.weekly_tests enable row level security;
create policy "own weekly tests" on public.weekly_tests for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.start_weekly_test()
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_week date := date_trunc('week', now() at time zone 'Asia/Almaty')::date;
  v_test public.weekly_tests;
  v_tasks int[];
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  select * into v_test from public.weekly_tests where user_id = v_uid and week_start = v_week;
  if not found then
    select array_agg(x.id) into v_tasks from (
      select t.id
      from public.tasks t
      join public.lesson_progress lp on lp.lesson_id = t.lesson_id and lp.user_id = v_uid and lp.completed
      order by random()
      limit 10
    ) x;
    if v_tasks is null then return null; end if;  -- ещё нет пройденных уроков
    insert into public.weekly_tests (user_id, week_start, task_ids, total)
    values (v_uid, v_week, v_tasks, cardinality(v_tasks))
    returning * into v_test;
  end if;
  return to_jsonb(v_test);
end;
$$;

-- За недельный тест — 20 очков за каждое верное задание (с первой попытки), начисляется один раз
create or replace function public.complete_weekly_test(p_test_id bigint)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_test public.weekly_tests;
  v_correct int;
  v_points int := 0;
begin
  select * into v_test from public.weekly_tests where id = p_test_id and user_id = v_uid;
  if not found then raise exception 'test not found'; end if;

  if v_test.completed_at is null then
    select count(*) into v_correct from (
      select distinct on (a.task_id) a.correct
      from public.task_attempts a
      where a.user_id = v_uid and a.task_id = any (v_test.task_ids) and a.created_at >= v_test.created_at
      order by a.task_id, a.created_at
    ) first_attempts where correct;
    v_points := v_correct * 20;
    update public.weekly_tests set correct = v_correct, points = v_points, completed_at = now() where id = p_test_id;
    if v_points > 0 then
      update public.profiles set points = points + v_points where id = v_uid;
      insert into public.points_log (user_id, amount, source) values (v_uid, v_points, 'weekly_test');
    end if;
  else
    v_correct := v_test.correct;
    v_points := v_test.points;
  end if;

  return jsonb_build_object('correct', v_correct, 'total', v_test.total, 'coins', 0, 'points', v_points,
    'streak', (select streak from public.profiles where id = v_uid));
end;
$$;

-- ---------- Траектория развития: прогресс по каждому предмету для класса пользователя ----------
create or replace function public.trajectory()
returns table (subject_id int, title text, chapter_number int, lessons_total int, lessons_done int, tasks_total int, tasks_correct int)
language sql stable security definer set search_path = '' as $$
  with me as (
    select pr.id as uid, pr.grade from public.profiles pr where pr.id = auth.uid()
  ), ls as (
    select s.id as sid, s.title as stitle, s.sort as ssort, c.number as cnum, l.id as lid,
           (select count(*) from public.tasks t where t.lesson_id = l.id) as ntasks,
           coalesce(lp.completed, false) as done, coalesce(lp.correct, 0) as ok
    from me
    join public.chapters c on c.grade is null or c.grade = me.grade
    join public.subjects s on s.id = c.subject_id
    join public.lessons l on l.chapter_id = c.id
    left join public.lesson_progress lp on lp.lesson_id = l.id and lp.user_id = me.uid
  )
  select sid, stitle,
         coalesce(min(cnum) filter (where not done), max(cnum))::int,
         count(*)::int,
         (count(*) filter (where done))::int,
         sum(ntasks)::int,
         (coalesce(sum(ok) filter (where done), 0))::int
  from ls
  group by sid, stitle, ssort
  order by ssort;
$$;

-- ---------- Материалы к урокам: [{"type": "pdf" | "image", "title": "...", "url": "...", "size": "2.4 MB"}] ----------
alter table public.lessons add column materials jsonb not null default '[]'::jsonb;

-- ---------- Права на функции ----------
revoke execute on function public.mark_notifications_read(), public.leaderboard(int, text),
  public.start_weekly_test(), public.complete_weekly_test(bigint), public.trajectory() from public, anon;
grant execute on function public.mark_notifications_read(), public.leaderboard(int, text),
  public.start_weekly_test(), public.complete_weekly_test(bigint), public.trajectory() to authenticated;

-- ---------- Демо-контент ----------
insert into public.news (category, color, title, body, image_url, published_at) values
  ('ЖЕТІСТІКТЕР', 'blue', 'Осы апта жеңімпаздары',
   'Апта бойы ең көп ұпай жинаған оқушыларды құттықтаймыз! Үздіктер тізімін «Үздіктер» бөлімінен көре аласыз. Күн сайын сабақ өтіп, стрикті үзбесеңіз, келесі аптада көшбасшылардың қатарында сіз де боласыз.',
   '/demo/news-winners.webp', '2026-12-08 14:30+05'),
  ('ОҚИҒАЛАР', 'yellow', 'Ағылшын тілі апталығы басталды',
   'Ағылшын тілінен жаңа сабақтар мен тапсырмалар қосылды: сөздерді тыңдап, аудармасын табыңыз. Күн сайын бір сабақ өтсеңіз, апта соңында апталық тестті оңай тапсырасыз.',
   null, '2026-12-10 10:00+05');

insert into public.notifications (kind, title, body, created_at) values
  ('star', 'Restart-қа қош келдіңіз!', 'Күн сайын бір сабақ өтіп, стрик жинаңыз. Сәттілік!', '2026-12-01 09:00+05'),
  ('info', 'Жаңа мүмкіндіктер', 'Қосымшада жаңалықтар, апталық тест, аудио және суретті тапсырмалар пайда болды.', '2026-12-12 09:00+05');

-- Задание с картинкой — первый урок «Теңдеулер»
with l as (
  select ls.id from public.lessons ls join public.chapters c on c.id = ls.chapter_id
  where c.title = 'Теңдеулер' and ls.number = 1
), t as (
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  select l.id, 5, 'choice', 'Периметрін тап', 'Тікбұрышты үшбұрыштың қабырғалары: 6 м, 8 м және 10 м',
         '{"options":["24 м","18 м","30 м","16 м"],"image":"/demo/triangle.svg"}'
  from l returning id
)
insert into public.task_answers (task_id, answer) select id, '"24 м"' from t;

-- Задание с аудио — первый урок «Fruits»
with l as (
  select ls.id from public.lessons ls join public.chapters c on c.id = ls.chapter_id
  where c.title = 'Fruits' and ls.number = 1
), t as (
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  select l.id, 5, 'choice', 'Тыңда да, аудармасын таңда', null,
         '{"options":["алма","жүзім","банан","шырын"],"audio":"/demo/grape.wav"}'
  from l returning id
)
insert into public.task_answers (task_id, answer) select id, '"жүзім"' from t;

-- Материал к первому уроку «Теңдеулер»
update public.lessons ls set materials = '[{"type":"image","title":"Сурет","url":"/demo/equations.svg","size":"4 KB"}]'
from public.chapters c
where c.id = ls.chapter_id and c.title = 'Теңдеулер' and ls.number = 1;
