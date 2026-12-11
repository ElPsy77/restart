-- Демо-контент. grade = null => раздел виден всем классам.
alter table public.chapters alter column grade drop not null;

insert into public.subjects (slug, title, icon, sort) values
  ('math', 'Математика', 'math', 1),
  ('literature', 'Әдебиет', 'book', 2),
  ('chemistry', 'Химия', 'chemistry', 3),
  ('english', 'Ағылшын тілі', 'book', 4);

with m as (select id from public.subjects where slug = 'math'),
     e as (select id from public.subjects where slug = 'english')
insert into public.chapters (subject_id, grade, number, topic_number, title, slogan, character, color, sort)
select m.id, null::int, 7, 1, 'Теңдеулер', 'Білім таппай мақтанба!', 'abai', 'blue', 1 from m union all
select m.id, null, 8, 1, 'Бөлшектер', 'Аз аздан үздіксіз', 'ahmet', 'yellow', 2 from m union all
select e.id, null, 1, 1, 'Fruits', 'Білім таппай мақтанба!', 'shoqan', 'blue', 1 from e;

-- Уроки: по 4 на раздел
insert into public.lessons (chapter_id, number, title, reward)
select c.id, n, case c.title
    when 'Теңдеулер' then (array['Қосу және көбейту','Сызықтық теңдеулер','Жақшаны ашу','Қайталау'])[n]
    when 'Бөлшектер' then (array['Бөлшек деген не?','Бөлшектерді қосу','Бөлшектерді көбейту','Қайталау'])[n]
    else (array['Fruits','Colors','Animals','Review'])[n] end,
  10
from public.chapters c cross join generate_series(1, 4) n;

-- Задания для каждого урока (одинаковый набор типов, разный контент по предмету)
do $$
declare
  l record;
  t int;
begin
  for l in
    select ls.id, ls.number, c.title as chapter
    from public.lessons ls join public.chapters c on c.id = ls.chapter_id
  loop
    if l.chapter = 'Fruits' then
      insert into public.tasks (lesson_id, sort, type, prompt, payload) values
        (l.id, 1, 'match', 'Сәйкестендір', '{"left":["apple","banana","grape","juice"],"right":["банан","алма","шырын","жүзім"]}')
        returning id into t;
      insert into public.task_answers values (t, '[["apple","алма"],["banana","банан"],["grape","жүзім"],["juice","шырын"]]');

      insert into public.tasks (lesson_id, sort, type, prompt, question, payload) values
        (l.id, 2, 'letters', 'Сөзді құрастыр', 'алма', '{"letters":["p","a","l","e","p"]}')
        returning id into t;
      insert into public.task_answers values (t, '"apple"');

      insert into public.tasks (lesson_id, sort, type, prompt, question, payload) values
        (l.id, 3, 'choice', 'Дұрыс аударманы таңда', 'grape', '{"options":["алма","жүзім","банан","шырын"]}')
        returning id into t;
      insert into public.task_answers values (t, '"жүзім"');

      insert into public.tasks (lesson_id, sort, type, prompt, question, payload) values
        (l.id, 4, 'input', 'Сөйлемді толықтыр', 'I like ___ (банан)', '{"placeholder":"Жауабыңызды жазыңыз"}')
        returning id into t;
      insert into public.task_answers values (t, '["banana","bananas"]');
    else
      insert into public.tasks (lesson_id, sort, type, prompt, question, payload) values
        (l.id, 1, 'choice', 'Теңдеуді шеш', (4 + l.number) || 'x + 10 = ' || (10 + 3 * (4 + l.number)),
         '{"options":["x = 3","x = 5","x = 4","x = 2"]}')
        returning id into t;
      insert into public.task_answers values (t, '"x = 3"');

      insert into public.tasks (lesson_id, sort, type, prompt, question, payload) values
        (l.id, 2, 'input', 'Есепті шеш', '2x = ' || (2 * (6 + l.number)) || ',  x = ?', '{"placeholder":"Жауабыңызды жазыңыз"}')
        returning id into t;
      insert into public.task_answers values (t, to_jsonb(array[(6 + l.number)::text]));

      insert into public.tasks (lesson_id, sort, type, prompt, payload) values
        (l.id, 3, 'match', 'Сәйкестендір', '{"left":["2 + 3","4 × 2","9 − 6","12 : 3"],"right":["8","5","4","3"]}')
        returning id into t;
      insert into public.task_answers values (t, '[["2 + 3","5"],["4 × 2","8"],["9 − 6","3"],["12 : 3","4"]]');

      insert into public.tasks (lesson_id, sort, type, prompt, question, payload) values
        (l.id, 4, 'choice', 'Есептеп шығар', '15 − 4 × 2 = ?', '{"options":["22","7","11","8"]}')
        returning id into t;
      insert into public.task_answers values (t, '"7"');
    end if;
  end loop;
end $$;
