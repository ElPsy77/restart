# Restart — Білімді брендке айналдыр

![Restart](store/google-play/feature-graphic.png)

Учебное приложение для школьников по дизайну из Figma (Restart ReDesign).
Один код → **веб-приложение (PWA)**, **Android (Google Play)** и **iOS (App Store)**.

**Попробовать:** https://restart-delta-six.vercel.app

## Скриншоты

<p align="center">
  <img src="store/screenshots/iphone-6.9/01-home.png" width="190" alt="Главная: разделы и уроки">
  <img src="store/screenshots/iphone-6.9/03-audio-task.png" width="190" alt="Задание с аудио">
  <img src="store/screenshots/iphone-6.9/05-streak.png" width="190" alt="Поздравление со стриком">
  <img src="store/screenshots/iphone-6.9/06-result.png" width="190" alt="Результат урока">
</p>
<p align="center">
  <img src="store/screenshots/iphone-6.9/02-correct-answer.png" width="190" alt="Правильный ответ">
  <img src="store/screenshots/iphone-6.9/04-match.png" width="190" alt="Сопоставление">
  <img src="store/screenshots/iphone-6.9/07-leaderboard.png" width="190" alt="Рейтинг класса">
  <img src="store/screenshots/iphone-6.9/08-repeat.png" width="190" alt="Повторение и траектория">
</p>

Скриншоты сделаны на демо-данных; пересобрать: `npm run screenshots`.

| Слой | Технология |
|---|---|
| Интерфейс | React 19 + TypeScript + Vite |
| Веб/PWA | vite-plugin-pwa (устанавливается на телефон с сайта, работает офлайн) |
| Мобильные приложения | Capacitor 9 (`android/`, `ios/`) |
| Бэкенд | Supabase: Postgres + Auth + Edge Functions (проект `restart`) |

## Что готово

- Вход по телефону и паролю, регистрация: имя → роль (ұл/қыз) → сынып → құпиясөз
- Главная: статистика (стрик, тиын, x-еселік, баланс), значок непрочитанных уведомлений, выбор предмета, разделы-баннеры, уроки по порядку
- Видеосабақ перед уроком (YouTube или mp4 из `lessons.video_url`), материалы к уроку (PDF, картинки), отметка «Оқылды»
- Задания: таңдау (выбор), жазу (ввод), сәйкестендір (сопоставление), сөз құрастыр (собери слово); к любому можно добавить картинку или аудио
- Проверка ответов **на сервере** (ответы клиенту недоступны), «Дұрыс / Қате жауап», кнопка «Жауабы», «Қате таптыңыз ба?» — сообщение об ошибке в задании
- Подтверждение выхода из урока, поздравление со стриком, результат: процент, «деңгей ашылды», ұпай, тиын; при низком результате — «Қайталау»
- Қайталау: недельный тест (раз в неделю, ×2 очка, в Premium), траектория — прогресс по предметам, темы с результатом < 80%
- Үздіктер: рейтинг класса за неделю, месяц и всё время
- Жаңалықтар и Хабарламалар (из таблиц `news` и `notifications`)
- Профиль: статистика, бонус-баланс и заявка на вывод, смена класса и пароля, «Бізбен байланыс», выход и удаление аккаунта с подтверждением
- Политика конфиденциальности, условия и страница удаления аккаунта (казахский и русский)
- Версия для компьютера (по разделу WEB в Figma): шапка, боковое меню, контент колонкой по центру, панели действий внизу
- Админка для контента — `/admin` (см. ниже)
- Панель преподавателя — `/teacher`: свои задания и карточки для учеников, кто сдал (см. ниже)
- Восстановление пароля по коду из Telegram-бота (бесплатно), см. раздел «Восстановление пароля»
- Напоминание о стрике в 19:00 (push на сайте, уведомление в приложении), см. раздел «Напоминания о стрике»
- Premium 1 990 ₸ в месяц (см. ниже): предметы с пометкой Premium и недельный тест, пока с демо-оплатой
- APK для Android: скачать и поставить на телефон без Google Play, см. «Публикация» → «APK для Android»

**Пока нет:** код подтверждения при регистрации, настоящая оплата Premium (сейчас демо), недельный кэшбэк и бонусный урок (нужны правила начисления денег).

## Запуск локально

```powershell
npm install
Copy-Item .env.example .env   # один раз: публичные ключи Supabase
npm run dev                   # http://localhost:5173
```

`.env` не хранится в git; шаблон с публичными ключами — `.env.example` (данные защищены RLS). Демо-аккаунт для проверки: телефон `+7 (700) 000-00-01`, пароль не публикуется — он у владельца проекта. Для своих проверок можно зарегистрировать новый аккаунт.

## Восстановление пароля

«Құпиясөзді ұмыттыңыз ба?» → номер → кнопка «Telegram-ды ашу» → в боте «Бастау» и «📱 Нөмірімді жіберу» → бот присылает 6-значный код → новый пароль, после этого ученик сразу входит. Это бесплатно: SMS не нужны.

Код приходит, только если номер Telegram-аккаунта совпадает с номером в приложении (Telegram сам проверяет номер, а бот принимает только собственный контакт пользователя). Всё делает edge-функция `reset-password`, она же принимает webhook от Telegram. Таблица `password_resets` (миграции `0009`, `0011`) хранит одноразовую ссылку, чат и хэш кода. Ограничения: новая ссылка не чаще раза в минуту и не больше 5 в час на номер, 20 в час с одного IP и 60 в час на всё приложение; ссылка живёт 15 минут, код 10 минут, не больше 3 кодов на ссылку и 5 неверных попыток на код.

Пока токен бота не задан, экран показывает контакты поддержки, как раньше. Чтобы включить:

1. В Telegram открыть @BotFather → `/newbot` → имя (например «Restart») и username, который заканчивается на `bot` → скопировать токен.
2. Supabase Dashboard → Edge Functions → Secrets → добавить `TELEGRAM_BOT_TOKEN` = токен.
3. Открыть экран восстановления пароля: функция сама подключит webhook бота.

Необязательно: в @BotFather задать боту описание (`/setdescription`) и аватарку (`/setuserpic`).

Тесты логики: `deno test supabase/functions/reset-password/`.

## Админка

Адрес: https://restart-delta-six.vercel.app/admin (локально — `http://localhost:5173/admin`). Открывается только администраторам.

- **Уроки и задания:** предметы → разделы (тарау) → уроки → задания. В уроке — ссылка на видео (YouTube или mp4) и материалы (PDF, картинки), в задании — варианты, правильный ответ, картинка и аудио. Файлы загружаются в Supabase Storage (бакет `content`).
- **Новости** (можно запланировать на будущую дату) и **уведомления** (всем или одному ученику по телефону).
- **Ошибки в заданиях** — сообщения учеников «Қате таптыңыз ба?», отметка «Исправлено».
- **Заявки на вывод** — «Одобрить» списывает сумму с баланса ученика, «Отклонить» — нет. Сами деньги переводятся вне приложения.
- **Ученики** — поиск, «Начислить бонус» на баланс (₸), отметка Premium.
- **Premium-предметы:** Уроки и задания → «Изменить» у предмета → «Только с Premium».
- **Преподаватели** — назначить или убрать преподавателя по номеру телефона (см. «Панель преподавателя»).

Как сделать человека администратором: он регистрируется в приложении, затем в Supabase Dashboard → SQL Editor выполнить:

```sql
insert into public.admins (user_id)
select id from public.profiles where phone = '77001234567';  -- номер без «+», с 7 в начале
```

Права проверяет сама база (`supabase/migrations/0006_admin.sql`): ученик ничего не изменит, даже если откроет `/admin`.

## Панель преподавателя

Адрес: https://restart-delta-six.vercel.app/teacher, вход есть и в профиле преподавателя («Мұғалім панелі»).

Как открыть доступ: преподаватель регистрируется в приложении, администратор вписывает его номер в `/admin` → «Преподаватели». Администратор может пользоваться панелью и сам, он видит материалы всех преподавателей.

- **Задания:** название, предмет, класс (или все классы), срок и вопросы тех же четырёх типов, что в уроках, с картинками и аудио. Черновик ученики не видят, после «Опубликовать» он появляется на главной в полоске «Мұғалімнен». Срок — напоминание: сдать можно и позже, в отчёте будет пометка «после срока».
- **Карточки:** наборы «вопрос — ответ». Ученик переворачивает карточку и отмечает «Білемін» или «Қайталау керек»; в следующий раз сначала идут невыученные.
- **Кто сдал:** имя, класс, результат и время. Телефоны, балансы и уроки преподавателю недоступны.

Задание сдаётся один раз: считается первая попытка по каждому вопросу, за верный ответ 10 ұпай в рейтинг, тиын и стрик не меняются. Начатое задание продолжается с того же вопроса. Автор, который открыл своё задание «как ученик», в отчёт не попадает.

База: `supabase/migrations/0014_teachers.sql` — отдельные таблицы (`teachers`, `assignments`, `assignment_*`, `card_decks`, `cards`, `card_progress`), права проверяет сама база. Миграцию нужно применить до выкладки сайта; без неё приложение работает как раньше, просто без полоски «Мұғалімнен».

## Контент

Предметы, разделы, уроки и задания — таблицы `subjects`, `chapters`, `lessons`, `tasks`, правильные ответы — `task_answers`.
Удобнее всего править их в админке; можно и в Supabase Dashboard → Table Editor. Примеры — `supabase/migrations/0002_seed.sql` (математика, английский) и `0008_literature_chemistry.sql` (Әдебиет: «Ұлы тұлғалар» — Абай, Байтұрсынұлы, Уәлиханов, Дулатұлы; Химия: «Химияға кіріспе»).

Формат `tasks.payload` / `task_answers.answer`:

| type | payload | answer |
|---|---|---|
| `choice` | `{"options":["x = 3","x = 5"]}` | `"x = 3"` |
| `input` | `{"placeholder":"..."}` | `["7"]` (все допустимые варианты) |
| `match` | `{"left":[...],"right":[...]}` | `[["apple","алма"], ...]` |
| `letters` | `{"letters":["p","a","l","e","p"]}` | `"apple"` |

В `payload` любого задания можно добавить `"image": "https://..."` (картинка над вариантами) и `"audio": "https://..."` (плеер «тыңда»).

Ещё таблицы для контента:

| Таблица | Что | Поля |
|---|---|---|
| `lessons.materials` | материалы к видеоуроку | `[{"type":"pdf"\|"image","title":"Файл","url":"https://...","size":"2.4 MB"}]` |
| `news` | новости | `category` (ЖЕТІСТІКТЕР, ОҚИҒАЛАР…), `color` (blue/yellow/green/purple), `title`, `body`, `image_url`, `published_at` |
| `notifications` | уведомления | `kind` (info/star), `title`, `body`; `user_id` пустой — для всех, иначе — одному ученику |
| `task_reports` | сообщения об ошибках от учеников | только чтение в Dashboard |

Файлы (PDF, картинки, аудио) удобно хранить в Supabase Storage в публичном бакете и вставлять полные ссылки. Демо-файлы лежат в `public/demo/`.

## Напоминания о стрике

Профиль → «Стрик туралы еске салу». Если ученик в этот день не прошёл урок, в 19:00 приходит напоминание: «🔥 Стрикіңді сақта!» (стрик ещё можно спасти) или «Бүгін бір сабақ өтіп, жаңа стрик баста!».

- **Android/iOS-приложение** — локальные уведомления (`@capacitor/local-notifications`): телефон сам планирует их на 7 дней вперёд и пересчитывает при каждом открытии и после урока. Сервер, Firebase и ключи не нужны.
- **Сайт/PWA** — Web Push: подписка браузера хранится в `push_subscriptions` (`0010_streak_push.sql`), pg_cron каждый день в 14:00 UTC (19:00 Алматы) вызывает edge-функцию `streak-reminders`. На iPhone Web Push работает только у сайта, добавленного на экран «Домой» (iOS 16.4+).

Ключи вписывать никуда не нужно: секрет вызова функции создаёт миграция (Vault, `streak_cron_secret`), ключи VAPID функция создаёт сама при первом запуске и тоже кладёт в Vault, приложение берёт публичный ключ через `push_public_key()`. Один раз на проект нужен только адрес для расписания (это не секрет):

```sql
select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
```

Проверка без отправки (заодно создаёт ключи, если их ещё нет) — в SQL Editor:

```sql
select net.http_post(
  url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/streak-reminders',
  headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization',
    'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'streak_cron_secret')),
  body := '{"dry_run": true}'::jsonb);
-- ответ: select status_code, content from net._http_response order by id desc limit 1;
```

Тесты функции: `deno test --allow-net supabase/functions/streak-reminders/` (в том числе настоящая отправка в локальный «push-сервис» с расшифровкой).

## Premium

Premium стоит 1 990 ₸ в месяц и открывает недельный тест и предметы с отметкой «Только с Premium» (сейчас Әдебиет и Химия, меняется в админке).
Без Premium такой предмет показан с замком и кнопкой «Premium», на вкладке «Қайталау» у недельного теста — «Premium-мен ашу».
Купить можно в Профиль → Premium.

**Оплата пока демонстрационная:** кнопка «Premium алу · тест төлемі» включает Premium на 30 дней без списания денег, на экране написано «Тест режимі: ақша алынбайды».
Платёж записывается в таблицу `payments` с `provider = 'demo'`. Для репетиций есть «Premium-ды өшіру (тест режимі)».
Чтобы принимать настоящие деньги, нужен ИП и договор с Kaspi Pay (или другим казахстанским эквайрингом): тогда добавляется функция оплаты с `provider = 'kaspi'`, а `buy_premium_demo` и `PAYMENT_DEMO` в `src/lib/premium.ts` убираются.

База: `supabase/migrations/0012_premium.sql` (поля, таблица платежей, демо-оплата) и `0013_premium_gate.sql` (проверка Premium на сервере в `complete_lesson` и `start_weekly_test`). `0013` применяется после выкладки сайта с экраном Premium.

## Публикация

### 1. Сайт (PWA)
Уже работает: https://restart-delta-six.vercel.app — Vercel сам пересобирает сайт при каждом push в `main` (переменные `VITE_SUPABASE_*` заданы в настройках проекта Vercel).
Вручную: `npm run build` → папку `dist/` на любой хостинг (нужна SPA-переадресация на `index.html`, см. `vercel.json`).
С сайта приложение можно «Установить на главный экран» на Android и iPhone.

### 2. APK для Android — без Google Play
Готовый APK можно поставить на телефон напрямую, без аккаунтов и магазина:
**https://github.com/ElPsy77/restart/releases/latest/download/Restart.apk**

1. Откройте ссылку на телефоне и скачайте `Restart.apk`.
2. Откройте файл. Если Android попросит, разрешите установку из этого источника (браузер или «Файлы» → «Разрешить из этого источника»).
3. Нажмите «Установить». Если Play Защита предупредит о неизвестном приложении: «Подробнее» → «Всё равно установить».

Нужен Android 8.0 или новее. Новая версия ставится поверх старой, вход сохраняется.

APK собирает GitHub Actions (`.github/workflows/android-apk.yml`) при каждом push в `main`: сборка → проверка на эмуляторе Android (приложение запускается и открывает экран входа) → новый релиз на странице [Releases](https://github.com/ElPsy77/restart/releases) (хранятся последние 5). В pull request APK тоже собирается и проверяется, его можно скачать из артефактов запуска.
Подпись — публичный тестовый ключ `android/app/apk-test.keystore` (пароль `restart-apk-test` открыт намеренно). Это не ключ для Google Play: тот хранится только в Codemagic. Чтобы подписывать APK своим закрытым ключом, добавьте секреты `APK_KEYSTORE_BASE64`, `APK_KEYSTORE_PASSWORD`, `APK_KEY_ALIAS`, `APK_KEY_PASSWORD` в Settings → Secrets and variables → Actions; после смены ключа старую версию на телефоне нужно один раз удалить.
Версия Google Play и APK подписаны разными ключами, поэтому перед установкой из Play версию из APK нужно удалить.

### 3. Google Play (через Codemagic, без Android Studio)
1. Аккаунт разработчика Google Play Console — $25 один раз.
2. Один раз создайте **upload-ключ** (keytool спросит пароль и данные — придумайте сами):
   ```powershell
   keytool -genkeypair -v -storetype PKCS12 -keystore restart-upload.jks -alias restart -keyalg RSA -keysize 2048 -validity 10000
   ```
   Файл `restart-upload.jks` и пароль **сохраните навсегда** (без них нельзя выпускать обновления). В git его не кладите — `*.jks` уже в `.gitignore`.
3. codemagic.io → войти через GitHub → Add application → репозиторий `ElPsy77/restart` → тип конфигурации **codemagic.yaml**. Работайте в личном аккаунте и не создавайте Team: 500 бесплатных минут в месяц на macOS M2 даются только личным аккаунтам. Обе сборки настроены на эту машину; на Linux бесплатных минут нет.
4. Codemagic → codemagic.yaml settings → Code signing identities → **Android keystores** → загрузить `restart-upload.jks`, указать пароль, alias `restart`, **Reference name: `restart_keystore`**.
5. Запустить workflow **Android → AAB** → скачать `.aab` из артефактов (шаг «Check signature» проверяет, что файл подписан).
6. Play Console → создать приложение → Тестирование → **Закрытое тестирование** → загрузить `.aab`. Для новых личных аккаунтов Google требует закрытый тест (минимум 12 тестировщиков 14 дней подряд), только после этого открывается публикация для всех. Ещё нужны: описание, скриншоты, ссылка на политику конфиденциальности, анкета «Безопасность данных».

Альтернатива: Android Studio → `npm run android` → Build → Generate Signed App Bundle.

### 4. App Store (без Mac — через Codemagic)
1. Apple Developer Program — $99/год.
2. developer.apple.com → Certificates, IDs & Profiles → **Identifiers** → «+» → App IDs → Bundle ID `kz.restart.app`.
3. App Store Connect → Приложения → «+» → новое приложение с Bundle ID `kz.restart.app`. Имя в App Store должно быть уникальным — «Restart», скорее всего, занято (например: «Restart — Bilimdi brandke»).
4. App Store Connect → Users and Access → Integrations → **App Store Connect API** → создать ключ с ролью App Manager → скачать `.p8` (дают только один раз), записать Issuer ID и Key ID.
5. codemagic.io → войти через GitHub → Add application → репозиторий `ElPsy77/restart` → **codemagic.yaml** (если уже сделали для Android — пропустите).
6. Codemagic → Settings → Integrations → **Developer Portal** → Manage keys → Add key: имя **`restart_asc`**, Issuer ID, Key ID, файл `.p8`.
7. Codemagic → codemagic.yaml settings → Code signing identities:
   - **iOS certificates** → Generate certificate → Apple Distribution;
   - на developer.apple.com → **Profiles** → «+» → App Store Connect → App ID `kz.restart.app` → выбрать сертификат, созданный Codemagic;
   - Codemagic → **iOS provisioning profiles** → Fetch profiles → выбрать этот профиль.
8. Запустить workflow **iOS → TestFlight**. Сборка сама загрузится в TestFlight → проверить на iPhone → отправить на ревью.

Номер сборки (CFBundleVersion / versionCode) берётся из номера сборки Codemagic автоматически.

### 5. Материалы для магазинов
Тексты описаний, ответы на анкеты, скриншоты, баннер и чек-лист перед отправкой — в [`store/README.md`](store/README.md).
Политика конфиденциальности, условия и страница удаления аккаунта (`/privacy`, `/terms`, `/delete-account`, на казахском и русском) — в `src/lib/legal.ts`, email для связи — в `src/lib/contacts.ts`.
Скриншоты пересобираются командой `npm run screenshots` (нужен Edge или Chrome; вход в аккаунт не нужен — используются демо-данные).

## Структура

```
src/
  lib/          supabase-клиент, API, авторизация, типы
  components/   орнамент «ою», навбар, поля, bottom sheet, иконки
  screens/      экраны (Login, Register, Home, Lesson, Result, Profile, ...)
  admin/        админка /admin
  teacher/      панель преподавателя /teacher
  assets/       картинки и иконки из Figma
supabase/
  migrations/   схема БД и демо-контент
  functions/    register, delete-account, reset-password, streak-reminders (Edge Functions)
assets/         исходники иконки и сплэша для `npm run icons`
android/ ios/   нативные проекты Capacitor
```
