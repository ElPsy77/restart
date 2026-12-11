# Restart — Білімді брендке айналдыр

Учебное приложение для школьников по дизайну из Figma (Restart ReDesign).
Один код → **веб-приложение (PWA)**, **Android (Google Play)** и **iOS (App Store)**.

| Слой | Технология |
|---|---|
| Интерфейс | React 19 + TypeScript + Vite |
| Веб/PWA | vite-plugin-pwa (устанавливается на телефон с сайта, работает офлайн) |
| Мобильные приложения | Capacitor 9 (`android/`, `ios/`) |
| Бэкенд | Supabase: Postgres + Auth + Edge Functions (проект `restart`) |

## Что готово (MVP)

- Вход по телефону и паролю, регистрация: имя → роль (ұл/қыз) → сынып → құпиясөз
- Главная: статистика (стрик, тиын, x-еселік, баланс), выбор предмета, разделы-баннеры, уроки по порядку
- Видеосабақ перед уроком (YouTube или mp4 из `lessons.video_url`)
- 4 типа заданий: таңдау (выбор), жазу (ввод), сәйкестендір (сопоставление), сөз құрастыр (собери слово)
- Проверка ответов **на сервере** (ответы клиенту недоступны), «Дұрыс / Қате жауап», кнопка «Жауабы»
- Результат урока: процент, тиындар, стрик, ұпай
- Қайталау: темы с результатом < 80%
- Үздіктер (лидерборд по классу), Профиль, Баланс и заявка на вывод, удаление аккаунта
- Жаңалықтар, Хабарламалар, политика конфиденциальности — пока заглушки

**Пока нет:** код подтверждения из WhatsApp (нужен платный провайдер, напр. Twilio), восстановление пароля, подписка, разделы «Апталық тест» и «Жеке даму траекториясы», админка для контента.

## Запуск локально

```powershell
npm install
Copy-Item .env.example .env   # один раз: публичные ключи Supabase
npm run dev                   # http://localhost:5173
```

`.env` не хранится в git; шаблон с публичными ключами — `.env.example` (данные защищены RLS). Демо-аккаунт для проверки: телефон `+7 (700) 000-00-01`, пароль не публикуется.

## Контент

Предметы, разделы, уроки и задания — таблицы `subjects`, `chapters`, `lessons`, `tasks`, правильные ответы — `task_answers`.
Добавлять можно в Supabase Dashboard → Table Editor. Примеры — `supabase/migrations/0002_seed.sql`.

Формат `tasks.payload` / `task_answers.answer`:

| type | payload | answer |
|---|---|---|
| `choice` | `{"options":["x = 3","x = 5"]}` | `"x = 3"` |
| `input` | `{"placeholder":"..."}` | `["7"]` (все допустимые варианты) |
| `match` | `{"left":[...],"right":[...]}` | `[["apple","алма"], ...]` |
| `letters` | `{"letters":["p","a","l","e","p"]}` | `"apple"` |

## Публикация

### 1. Сайт (PWA)
`npm run build` → папку `dist/` залить на Vercel / Netlify / любой хостинг (нужна SPA-переадресация на `index.html`).
С сайта приложение можно «Установить на главный экран» на Android и iPhone.

### 2. Google Play (можно с Windows)
1. Аккаунт разработчика Google Play — $25 один раз.
2. Установите Android Studio → `npm run android` (соберёт и откроет проект).
3. Build → Generate Signed App Bundle → создайте keystore (**сохраните его и пароль навсегда**) → получите `.aab`.
4. Play Console → создать приложение → загрузить `.aab`, заполнить описание, скриншоты, политику конфиденциальности (URL), анкету «Безопасность данных».

### 3. App Store (без Mac — через Codemagic)
1. Apple Developer Program — $99/год.
2. Загрузите проект в GitHub.
3. В App Store Connect создайте приложение с Bundle ID `kz.restart.app`, создайте API-ключ (Users and Access → Integrations).
4. На codemagic.io подключите репозиторий, добавьте ключ App Store Connect как `restart_asc`, запустите workflow **iOS → TestFlight** (`codemagic.yaml`).
5. Проверьте сборку в TestFlight → отправьте на ревью.

> Перед отправкой в сторы: замените тексты в `src/screens/Simple.tsx` (условия и политика) на настоящие и опубликуйте политику по публичному URL.

## Структура

```
src/
  lib/          supabase-клиент, API, авторизация, типы
  components/   орнамент «ою», навбар, поля, bottom sheet, иконки
  screens/      экраны (Login, Register, Home, Lesson, Result, Profile, ...)
  assets/       картинки и иконки из Figma
supabase/
  migrations/   схема БД и демо-контент
  functions/    register, delete-account (Edge Functions)
assets/         исходники иконки и сплэша для `npm run icons`
android/ ios/   нативные проекты Capacitor
```
