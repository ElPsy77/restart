-- Предметы преподавателя: свой предмет, главы с баннером, уроки с видео и заданиями — без администратора.
-- Предмет сначала черновик (published = false): ученики его не видят, пока преподаватель не опубликует.
-- Общие предметы (teacher_id is null) меняет только администратор, как раньше. Все существующие предметы — общие
-- и опубликованы, поэтому для учеников ничего не меняется.
-- Прохождение урока, очки, тиын, недельный тест и рейтинг не тронуты.

alter table public.subjects
  add column teacher_id uuid references auth.users(id) on delete set null,  -- null — общий предмет
  add column published boolean not null default true;
create index on public.subjects (teacher_id);

-- ---------- Черновики видят только автор и администратор ----------
-- restrictive — дополнительное условие к политикам «content read»: общие предметы проходят его сразу (published).
-- Подзапросы сами проходят через политики родителя: виден предмет — видны его главы, уроки и задания.
create policy "hide drafts" on public.subjects as restrictive for select to authenticated
  using (published or public.owns_teacher_item(teacher_id));
create policy "hide drafts" on public.chapters as restrictive for select to authenticated
  using (exists (select 1 from public.subjects s where s.id = subject_id));
create policy "hide drafts" on public.lessons as restrictive for select to authenticated
  using (exists (select 1 from public.chapters c where c.id = chapter_id));
create policy "hide drafts" on public.tasks as restrictive for select to authenticated
  using (exists (select 1 from public.lessons l where l.id = lesson_id));

-- ---------- Преподаватель меняет только свои предметы и то, что внутри них ----------
create policy "teacher write" on public.subjects for all to authenticated
  using (public.owns_teacher_item(teacher_id)) with check (public.owns_teacher_item(teacher_id));
create policy "teacher write" on public.chapters for all to authenticated
  using (exists (select 1 from public.subjects s where s.id = subject_id and public.owns_teacher_item(s.teacher_id)))
  with check (exists (select 1 from public.subjects s where s.id = subject_id and public.owns_teacher_item(s.teacher_id)));
create policy "teacher write" on public.lessons for all to authenticated
  using (exists (select 1 from public.chapters c join public.subjects s on s.id = c.subject_id
                 where c.id = chapter_id and public.owns_teacher_item(s.teacher_id)))
  with check (exists (select 1 from public.chapters c join public.subjects s on s.id = c.subject_id
                      where c.id = chapter_id and public.owns_teacher_item(s.teacher_id)));
create policy "teacher write" on public.tasks for all to authenticated
  using (exists (select 1 from public.lessons l join public.chapters c on c.id = l.chapter_id join public.subjects s on s.id = c.subject_id
                 where l.id = lesson_id and public.owns_teacher_item(s.teacher_id)))
  with check (exists (select 1 from public.lessons l join public.chapters c on c.id = l.chapter_id join public.subjects s on s.id = c.subject_id
                      where l.id = lesson_id and public.owns_teacher_item(s.teacher_id)));
create policy "teacher all" on public.task_answers for all to authenticated
  using (exists (select 1 from public.tasks t join public.lessons l on l.id = t.lesson_id
                 join public.chapters c on c.id = l.chapter_id join public.subjects s on s.id = c.subject_id
                 where t.id = task_id and public.owns_teacher_item(s.teacher_id)))
  with check (exists (select 1 from public.tasks t join public.lessons l on l.id = t.lesson_id
                      join public.chapters c on c.id = l.chapter_id join public.subjects s on s.id = c.subject_id
                      where t.id = task_id and public.owns_teacher_item(s.teacher_id)));

-- ---------- Что преподаватель не решает сам ----------
-- Место в списке (свои предметы — после общих, иначе новый ученик открыл бы приложение сразу на них), Premium и автор.
-- auth.uid() is null — миграции и SQL Editor.
create or replace function public.guard_teacher_subject()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    new.teacher_id := auth.uid();
    new.sort := 100;
    new.premium := false;
  else
    -- null ставит только внешний ключ при удалении аккаунта: самому преподавателю это запретит политика
    if new.teacher_id is not null then new.teacher_id := old.teacher_id; end if;
    new.sort := old.sort;
    new.premium := old.premium;
  end if;
  return new;
end;
$$;
create trigger guard_teacher_subject before insert or update on public.subjects
  for each row execute function public.guard_teacher_subject();

-- Награда за урок в тиынах: у преподавателя всегда 10, другую ставит администратор
create or replace function public.guard_teacher_lesson()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  new.reward := case when tg_op = 'INSERT' then 10 else old.reward end;
  return new;
end;
$$;
create trigger guard_teacher_lesson before insert or update on public.lessons
  for each row execute function public.guard_teacher_lesson();

revoke execute on function public.guard_teacher_subject(), public.guard_teacher_lesson() from public, anon, authenticated;

-- ---------- Траектория развития: как в 0003, но без черновиков ----------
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
    join public.subjects s on s.id = c.subject_id and s.published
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
  order by ssort, sid;
$$;
