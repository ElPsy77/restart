-- check_task: «Жауабы» (сдаться) отправляет пустой ответ. Сравнение с NULL давало NULL,
-- и запись попытки падала на NOT NULL. Теперь пустой ответ — просто неверный.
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

  if p_answer is null or p_answer = 'null'::jsonb then
    v_ok := false;
  elsif v_type = 'input' then
    v_ok := lower(trim(p_answer #>> '{}')) = any (
      select lower(trim(x)) from jsonb_array_elements_text(v_correct_answer) x);
  elsif v_type = 'match' then
    -- ответ: массив пар [[левый, правый], ...]; порядок пар не важен
    v_ok := jsonb_typeof(p_answer) = 'array'
      and (select coalesce(jsonb_agg(x order by x::text), '[]') from jsonb_array_elements(p_answer) x)
        = (select coalesce(jsonb_agg(x order by x::text), '[]') from jsonb_array_elements(v_correct_answer) x);
  else
    v_ok := p_answer = v_correct_answer;
  end if;
  v_ok := coalesce(v_ok, false);

  insert into public.task_attempts (user_id, task_id, correct) values (auth.uid(), p_task_id, v_ok);
  return jsonb_build_object('correct', v_ok, 'answer', v_correct_answer);
end;
$$;
