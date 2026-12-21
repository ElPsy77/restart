-- Аналитика для админки (/admin/analytics): регистрации по дням, воронка
-- «зарегистрировался → начал урок → прошёл урок до конца» и то же по каждому уроку.
-- Новых таблиц нет: всё считается по profiles, task_attempts и lesson_progress,
-- поэтому цифры есть и за то время, когда аналитики ещё не было.
-- Демо-одноклассники (user_metadata.demo_classmate = true) в цифры не попадают.

create or replace function public.admin_analytics(p_days int default 30)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Almaty')::date;
  v_days int := least(greatest(coalesce(p_days, 30), 1), 365);
  v_demo uuid[];
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  v_demo := array(select id from auth.users where raw_user_meta_data ->> 'demo_classmate' = 'true');

  return jsonb_build_object(
    'totals', jsonb_build_object(
      'students', (select count(*) from public.profiles where id <> all (v_demo)),
      'new_7d', (select count(*) from public.profiles
                 where id <> all (v_demo) and created_at >= now() - interval '7 days'),
      -- начал урок: ответил хотя бы на одно задание или открыл видеосабақ
      'started', (select count(*) from (
          select user_id from public.task_attempts
          union
          select user_id from public.lesson_progress) s
        where user_id <> all (v_demo)),
      'completed', (select count(distinct user_id) from public.lesson_progress
                    where completed and user_id <> all (v_demo)),
      'active_7d', (select count(*) from public.profiles
                    where id <> all (v_demo) and last_active_date >= current_date - 6),
      'lessons_completed', (select count(*) from public.lesson_progress
                            where completed and user_id <> all (v_demo))
    ),
    -- регистрации по дням (время Алматы), включая дни без регистраций
    'signups', (
      select coalesce(jsonb_agg(jsonb_build_object('day', d.day, 'count', coalesce(c.n, 0)) order by d.day), '[]'::jsonb)
      from (select (v_today - g)::date as day from generate_series(0, v_days - 1) g) d
      left join (
        select (created_at at time zone 'Asia/Almaty')::date as day, count(*) as n
        from public.profiles
        where id <> all (v_demo)
        group by 1
      ) c on c.day = d.day
    ),
    -- по каждому уроку: сколько учеников начали и сколько прошли до конца
    'lessons', (
      select coalesce(jsonb_agg(to_jsonb(x) - 'subject_sort' - 'chapter_sort'
                                order by x.subject_sort, x.chapter_sort, x.number), '[]'::jsonb)
      from (
        select l.id, s.title as subject, c.title as chapter, l.number, l.title,
               s.sort as subject_sort, c.sort as chapter_sort,
               (select count(*) from (
                   select a.user_id from public.task_attempts a
                   join public.tasks t on t.id = a.task_id
                   where t.lesson_id = l.id
                   union
                   select lp.user_id from public.lesson_progress lp where lp.lesson_id = l.id) u
                 where u.user_id <> all (v_demo)) as started,
               (select count(*) from public.lesson_progress lp
                 where lp.lesson_id = l.id and lp.completed and lp.user_id <> all (v_demo)) as completed
        from public.lessons l
        join public.chapters c on c.id = l.chapter_id
        join public.subjects s on s.id = c.subject_id
      ) x
    )
  );
end;
$$;

revoke execute on function public.admin_analytics(int) from public, anon;
grant execute on function public.admin_analytics(int) to authenticated;
