-- Уроки по Әдебиет и Химии: по одному разделу (тарау) с 4 уроками и 5 заданиями в каждом.
-- Разделы видны всем классам (grade = null), как и остальной демо-контент.
-- Повторный запуск ничего не дублирует: раздел пропускается, если он уже есть.
-- Проверить и поправить задания можно в админке: «Уроки и задания».

do $$
declare
  v_subject int;
  v_chapter int;
  v_lesson int;
  v_task int;
begin
  select id into v_subject from public.subjects where slug = 'literature';
  if v_subject is null then raise exception 'subject literature not found'; end if;
  if exists (select 1 from public.chapters where subject_id = v_subject and title = 'Ұлы тұлғалар') then return; end if;

  insert into public.chapters (subject_id, grade, number, topic_number, title, slogan, character, color, sort)
  values (v_subject, null, 1, 1, 'Ұлы тұлғалар', 'Кітап білім бұлағы', 'abai', 'purple', 1)
  returning id into v_chapter;

  -- 1. Абай Құнанбайұлы
  insert into public.lessons (chapter_id, number, title, reward) values (v_chapter, 1, 'Абай Құнанбайұлы', 10)
  returning id into v_lesson;
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 1, 'choice', 'Дұрыс жауапты таңда', 'Абай Құнанбайұлы қай жылы туған?', '{"options": ["1835", "1845", "1872", "1885"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"1845"'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 2, 'match', 'Сәйкестендір', null, '{"left": ["Шын аты", "Әкесі", "Туған жері", "Шығармасы"], "right": ["Құнанбай", "Қара сөздер", "Ибраһим", "Шыңғыстау"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '[["Шын аты", "Ибраһим"], ["Әкесі", "Құнанбай"], ["Туған жері", "Шыңғыстау"], ["Шығармасы", "Қара сөздер"]]'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 3, 'input', 'Жауабын жаз', 'Абайдың неше қара сөзі бар?', '{"placeholder": "Санмен жазыңыз"}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '["45", "қырық бес"]'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 4, 'letters', 'Сөзді құрастыр', '«Ғылым таппай ___» (Абай)', '{"letters": ["т", "а", "б", "м", "н", "а", "қ", "а"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"мақтанба"'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 5, 'choice', 'Дұрыс жауапты таңда', '«Абай жолы» роман-эпопеясын кім жазған?', '{"options": ["Мұхтар Әуезов", "Сәбит Мұқанов", "Ғабит Мүсірепов", "Ілияс Есенберлин"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"Мұхтар Әуезов"'::jsonb);

  -- 2. Ахмет Байтұрсынұлы
  insert into public.lessons (chapter_id, number, title, reward) values (v_chapter, 2, 'Ахмет Байтұрсынұлы', 10)
  returning id into v_lesson;
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 1, 'choice', 'Дұрыс жауапты таңда', 'Ахмет Байтұрсынұлының өлеңдер жинағы қалай аталады?', '{"options": ["Маса", "Оян, қазақ!", "Қара сөздер", "Абай жолы"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"Маса"'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 2, 'match', 'Сәйкестендір', null, '{"left": ["Маса", "Қырық мысал", "Әдебиет танытқыш", "Қазақ"], "right": ["газет", "өлеңдер жинағы", "әдебиет теориясы", "мысалдар"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '[["Маса", "өлеңдер жинағы"], ["Қырық мысал", "мысалдар"], ["Әдебиет танытқыш", "әдебиет теориясы"], ["Қазақ", "газет"]]'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 3, 'input', 'Жауабын жаз', '«Қырық мысал» кітабы қай жылы жарық көрді?', '{"placeholder": "Санмен жазыңыз"}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '["1909"]'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 4, 'letters', 'Сөзді құрастыр', 'Халық Ахмет Байтұрсынұлын «Ұлт ___» деп атаған', '{"letters": ["с", "ы", "ұ", "а", "з", "т"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"ұстазы"'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 5, 'choice', 'Дұрыс жауапты таңда', 'Ахмет Байтұрсынұлы басқарған «Қазақ» газеті қай жылдары шықты?', '{"options": ["1913–1918", "1905–1907", "1920–1925", "1991–1995"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"1913–1918"'::jsonb);

  -- 3. Шоқан Уәлиханов
  insert into public.lessons (chapter_id, number, title, reward) values (v_chapter, 3, 'Шоқан Уәлиханов', 10)
  returning id into v_lesson;
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 1, 'choice', 'Дұрыс жауапты таңда', 'Шоқан Уәлиханов қай жылы туған?', '{"options": ["1835", "1845", "1872", "1885"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"1835"'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 2, 'choice', 'Дұрыс жауапты таңда', 'Шоқан 1858 жылы қай қалаға сапар шекті?', '{"options": ["Қашқар", "Бұхара", "Мәскеу", "Стамбул"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"Қашқар"'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 3, 'match', 'Сәйкестендір', null, '{"left": ["Туған жері", "Әкесі", "Арғы атасы", "Досы"], "right": ["Достоевский", "Абылай хан", "Шыңғыс", "Құсмұрын"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '[["Туған жері", "Құсмұрын"], ["Әкесі", "Шыңғыс"], ["Арғы атасы", "Абылай хан"], ["Досы", "Достоевский"]]'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 4, 'choice', 'Дұрыс жауапты таңда', 'Шоқан алғаш рет қағазға түсірген қырғыз эпосы қалай аталады?', '{"options": ["Манас", "Қыз Жібек", "Алпамыс батыр", "Қобыланды батыр"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"Манас"'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 5, 'letters', 'Сөзді құрастыр', 'Шоқан — ғалым, этнограф және ___', '{"letters": ["х", "а", "с", "ы", "я", "т", "а", "ш"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"саяхатшы"'::jsonb);

  -- 4. Міржақып Дулатұлы
  insert into public.lessons (chapter_id, number, title, reward) values (v_chapter, 4, 'Міржақып Дулатұлы', 10)
  returning id into v_lesson;
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 1, 'choice', 'Дұрыс жауапты таңда', '«Оян, қазақ!» кітабының авторы кім?', '{"options": ["Міржақып Дулатұлы", "Абай Құнанбайұлы", "Ахмет Байтұрсынұлы", "Шоқан Уәлиханов"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"Міржақып Дулатұлы"'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 2, 'choice', 'Дұрыс жауапты таңда', 'Қазақ әдебиетіндегі тұңғыш роман қайсысы?', '{"options": ["Бақытсыз Жамал", "Абай жолы", "Қан мен тер", "Ақбілек"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"Бақытсыз Жамал"'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 3, 'input', 'Жауабын жаз', '«Оян, қазақ!» жинағы қай жылы шықты?', '{"placeholder": "Санмен жазыңыз"}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '["1909"]'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 4, 'letters', 'Сөзді құрастыр', '«Бақытсыз ___» — Міржақып Дулатұлының романы', '{"letters": ["м", "а", "ж", "л", "а"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"жамал"'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 5, 'match', 'Авторы мен шығармасын сәйкестендір', null, '{"left": ["Абай", "М. Әуезов", "А. Байтұрсынұлы", "М. Дулатұлы"], "right": ["Маса", "Оян, қазақ!", "Қара сөздер", "Абай жолы"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '[["Абай", "Қара сөздер"], ["М. Әуезов", "Абай жолы"], ["А. Байтұрсынұлы", "Маса"], ["М. Дулатұлы", "Оян, қазақ!"]]'::jsonb);
end $$;

do $$
declare
  v_subject int;
  v_chapter int;
  v_lesson int;
  v_task int;
begin
  select id into v_subject from public.subjects where slug = 'chemistry';
  if v_subject is null then raise exception 'subject chemistry not found'; end if;
  if exists (select 1 from public.chapters where subject_id = v_subject and title = 'Химияға кіріспе') then return; end if;

  insert into public.chapters (subject_id, grade, number, topic_number, title, slogan, character, color, sort)
  values (v_subject, null, 1, 1, 'Химияға кіріспе', 'Ізденген жетер мұратқа', 'shoqan', 'green', 1)
  returning id into v_chapter;

  -- 1. Заттар және құбылыстар
  insert into public.lessons (chapter_id, number, title, reward) values (v_chapter, 1, 'Заттар және құбылыстар', 10)
  returning id into v_lesson;
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 1, 'choice', 'Дұрыс жауапты таңда', 'Қайсысы химиялық құбылыс?', '{"options": ["Темірдің тот басуы", "Мұздың еруі", "Судың қайнауы", "Қанттың суда еруі"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"Темірдің тот басуы"'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 2, 'choice', 'Дұрыс жауапты таңда', 'Қайсысы қоспа?', '{"options": ["Ауа", "Оттек", "Темір", "Алтын"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"Ауа"'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 3, 'match', 'Заттың күйін сәйкестендір', null, '{"left": ["Мұз", "Су", "Су буы"], "right": ["газ", "қатты", "сұйық"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '[["Мұз", "қатты"], ["Су", "сұйық"], ["Су буы", "газ"]]'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 4, 'input', 'Жауабын жаз', 'Таза су неше градуста (°C) қайнайды?', '{"placeholder": "Санмен жазыңыз"}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '["100", "100°C", "100 °C"]'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 5, 'letters', 'Сөзді құрастыр', 'Химиялық элементтің ең кіші бөлшегі', '{"letters": ["т", "о", "м", "а"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"атом"'::jsonb);

  -- 2. Химиялық элементтер
  insert into public.lessons (chapter_id, number, title, reward) values (v_chapter, 2, 'Химиялық элементтер', 10)
  returning id into v_lesson;
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 1, 'match', 'Таңбасы мен атауын сәйкестендір', null, '{"left": ["H", "O", "C", "N"], "right": ["азот", "сутек", "көміртек", "оттек"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '[["H", "сутек"], ["O", "оттек"], ["C", "көміртек"], ["N", "азот"]]'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 2, 'choice', 'Дұрыс жауапты таңда', 'Fe — қай элементтің таңбасы?', '{"options": ["темір", "фтор", "фосфор", "мыс"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"темір"'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 3, 'input', 'Жауабын жаз', 'Алтынның химиялық таңбасын жаз', '{"placeholder": "Мысалы: Fe"}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '["Au"]'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 4, 'letters', 'Сөзді құрастыр', 'Cu — қай элемент?', '{"letters": ["с", "м", "ы"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"мыс"'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 5, 'choice', 'Дұрыс жауапты таңда', 'Химиялық элементтердің периодтық жүйесін кім ашты?', '{"options": ["Д. И. Менделеев", "И. Ньютон", "М. В. Ломоносов", "А. Эйнштейн"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"Д. И. Менделеев"'::jsonb);

  -- 3. Атом құрылысы
  insert into public.lessons (chapter_id, number, title, reward) values (v_chapter, 3, 'Атом құрылысы', 10)
  returning id into v_lesson;
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 1, 'choice', 'Дұрыс жауапты таңда', 'Атом ядросы неден тұрады?', '{"options": ["протондар мен нейтрондардан", "тек электрондардан", "электрондар мен протондардан", "молекулалардан"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"протондар мен нейтрондардан"'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 2, 'match', 'Бөлшек пен зарядын сәйкестендір', null, '{"left": ["протон", "электрон", "нейтрон"], "right": ["зарядсыз", "оң заряд", "теріс заряд"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '[["протон", "оң заряд"], ["электрон", "теріс заряд"], ["нейтрон", "зарядсыз"]]'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 3, 'input', 'Жауабын жаз', 'Оттек атомында неше протон бар?', '{"placeholder": "Санмен жазыңыз"}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '["8", "сегіз"]'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 4, 'choice', 'Дұрыс жауапты таңда', 'Атом ядросын айнала қозғалатын бөлшек қайсысы?', '{"options": ["электрон", "протон", "нейтрон", "молекула"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"электрон"'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 5, 'letters', 'Сөзді құрастыр', 'Атомның ортасындағы бөлігі', '{"letters": ["р", "я", "о", "д"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"ядро"'::jsonb);

  -- 4. Қайталау
  insert into public.lessons (chapter_id, number, title, reward) values (v_chapter, 4, 'Қайталау', 10)
  returning id into v_lesson;
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 1, 'choice', 'Дұрыс жауапты таңда', 'Судың формуласы қайсысы?', '{"options": ["H₂O", "CO₂", "O₂", "NaCl"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"H₂O"'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 2, 'match', 'Формуласы мен атауын сәйкестендір', null, '{"left": ["H₂O", "CO₂", "NaCl", "O₂"], "right": ["ас тұзы", "оттек", "су", "көмірқышқыл газы"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '[["H₂O", "су"], ["CO₂", "көмірқышқыл газы"], ["NaCl", "ас тұзы"], ["O₂", "оттек"]]'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 3, 'input', 'Жауабын жаз', 'Сутектің реттік нөмірі нешеу?', '{"placeholder": "Санмен жазыңыз"}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '["1", "бір"]'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 4, 'letters', 'Сөзді құрастыр', 'Fe — қай элемент?', '{"letters": ["м", "і", "т", "р", "е"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"темір"'::jsonb);
  insert into public.tasks (lesson_id, sort, type, prompt, question, payload)
  values (v_lesson, 5, 'choice', 'Дұрыс жауапты таңда', 'Қайсысы физикалық құбылыс?', '{"options": ["Судың булануы", "Қағаздың жануы", "Сүттің ашуы", "Темірдің тот басуы"]}'::jsonb) returning id into v_task;
  insert into public.task_answers (task_id, answer) values (v_task, '"Судың булануы"'::jsonb);
end $$;
