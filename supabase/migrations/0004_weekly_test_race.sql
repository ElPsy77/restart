-- start_weekly_test: два одновременных вызова (двойное нажатие) больше не падают на unique (user_id, week_start)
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
