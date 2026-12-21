-- Premium: проверка на сервере. Применять ПОСЛЕ выкладки приложения с экраном Premium (0012):
-- старая версия сайта не знает про Premium и не смогла бы сохранить урок предмета для Premium.
-- Ученик без Premium не получит очки за урок такого предмета и не начнёт недельный тест.

-- complete_lesson: как в 0003, плюс проверка в начале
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
  if public.lesson_needs_premium(p_lesson_id) and not public.is_premium(v_uid) then
    raise exception 'premium_required';
  end if;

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

-- start_weekly_test: как в 0004, плюс проверка. Уже начатый тест этой недели отдаём и без Premium.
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
  if found then return to_jsonb(v_test); end if;
  if not public.is_premium(v_uid) then raise exception 'premium_required'; end if;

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
  on conflict (user_id, week_start) do nothing;

  select * into v_test from public.weekly_tests where user_id = v_uid and week_start = v_week;
  return to_jsonb(v_test);
end;
$$;
