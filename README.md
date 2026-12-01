# Mafia Online — стартовый комплект

Это первый подготовительный комплект на основе загруженного `index (5).html`.

## Что внутри

- `frontend/game-original.html` — исходная игра, сохранена без изменений.
- `frontend/index.html` — начальный экран Online-комнат.
- `frontend/lobby.js` и `config.js` — подключение к API и настройки адреса Worker.
- `worker/src/index.js` — Cloudflare Worker: проверка Telegram `initData`, создание комнаты и вход по коду.
- `database/schema.sql` — начальная схема Supabase.

**Важно:** это первый сетевой этап, а не готовая многопользовательская Mafia. Сейчас подготовлены комнаты и список игроков. Перенос раздачи ролей, ночных ходов, голосования, таймеров, чата и условий победы в серверный игровой движок — следующий этап. Пока не запускай партии с реальными игроками и не считай локальный `game-original.html` сетевой версией.

## Шаг 1. Создай GitHub-репозиторий

1. Открой https://github.com и войди в аккаунт.
2. Нажми **New repository**.
3. Назови репозиторий `mafia-online`.
4. Для GitHub Pages на бесплатном тарифе выбери **Public**.
5. Нажми **Create repository**.
6. Загрузи содержимое папки `frontend` в корень репозитория (именно файлы `index.html`, `config.js`, `lobby.js` и папку `game-original.html`).
7. В **Settings → Pages** выбери **Deploy from a branch**, ветку `main`, папку `/ (root)`, затем **Save**.

После публикации адрес будет примерно `https://ТВОЙ-ЛОГИН.github.io/mafia-online/`.

## Шаг 2. Создай базу Supabase

1. Открой https://supabase.com и создай проект.
2. Сохрани пароль базы в надёжном месте.
3. Открой **SQL Editor → New query**.
4. Открой файл `database/schema.sql`, скопируй весь текст и вставь в редактор.
5. Нажми **Run**.
6. В **Project Settings → API** найди Project URL и `service_role` key. Не публикуй service-role key и не вставляй его в HTML.

## Шаг 3. Создай Cloudflare Worker

1. Открой https://dash.cloudflare.com и войди в аккаунт.
2. Перейди в **Workers & Pages → Create → Worker**.
3. Назови Worker `mafia-online-api` и создай его.
4. Открой редактор кода Worker, замени пример кодом из `worker/src/index.js` и нажми Deploy.
5. В настройках Worker добавь переменные/секреты:
   - `SUPABASE_URL` — Project URL из Supabase (можно как variable).
   - `SUPABASE_SERVICE_ROLE_KEY` — service_role key (только Secret).
   - `BOT_TOKEN` — токен бота от BotFather (только Secret).
6. Скопируй адрес Worker, например `https://mafia-online-api.ТВОЙ-АККАУНТ.workers.dev`.

## Шаг 4. Соедини сайт с Worker

1. Открой `frontend/config.js`.
2. Замени `https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev` на настоящий адрес Worker.
3. Загрузи обновлённый `config.js` в GitHub, заменив старый.
4. Открой адрес GitHub Pages. Должно появиться сообщение о доступности сервера.

## Шаг 5. Подключи Mini App в Telegram

1. Открой `@BotFather`.
2. Выбери своего бота и настрой Mini App / Web App URL на адрес GitHub Pages.
3. Открой Mini App именно из Telegram.
4. Введи имя и создай тестовую комнату. Для второго участника понадобится другой Telegram-аккаунт.

## Важные замечания по безопасности

- Worker проверяет подпись Telegram `initData`. Не используй `initDataUnsafe` как подтверждение личности.
- `SUPABASE_SERVICE_ROLE_KEY` и `BOT_TOKEN` нельзя помещать в frontend, GitHub или сообщения.
- Публичный интерфейс не должен напрямую читать секретные роли или произвольное состояние комнаты.
- Для реальной игры серверный движок должен проверять каждое действие и отдавать каждому игроку только его разрешённые данные.

## Что пока не реализовано

- автоматическое назначение ролей на сервере;
- автоматическое управление фазами и таймерами;
- личные ночные действия;
- голосование и разрешение ночи;
- синхронизация игрового состояния в реальном времени;
- полноценный чат и переподключение к текущей партии.

Это будет следующий этап после того, как заработают создание комнаты и вход по коду.
