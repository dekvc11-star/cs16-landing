# CS 1.6 Public | Classic — лендинг сервера

Статическая страница сервера **CS 1.6 Public | Classic** (`5.230.179.242:27015`) с живым A2S-статусом, текущей картой, онлайном, кнопкой подключения `steam://connect/5.230.179.242:27015` для Steam-клиентов и кнопкой **Non-Steam** (копирует команду `connect 5.230.179.242:27015` для консоли игры).

## Публичный адрес

**GitHub Pages:** https://dekvc11-star.github.io/cs16-landing/

Страница обновляется автоматически: workflow `.github/workflows/pages.yml` запускается по расписанию каждые 5 минут, запрашивает A2S_INFO у `5.230.179.242:27015` через `scripts/query-a2s.mjs` и публикует свежий `status.json` вместе со статикой. Сам `script.js` опрашивает `status.json` каждые 15 секунд.

> GitHub Actions может задерживать cron-запуски в часы пиковой нагрузки, поэтому фактический интервал обновления статуса — около 5–10 минут.

## Структура

| Файл | Назначение |
| --- | --- |
| `index.html`, `style.css`, `script.js` | Статическая страница и клиентская логика статуса |
| `scripts/query-a2s.mjs` | UDP-запрос A2S_INFO без внешних зависимостей (Node.js 18+) |
| `.github/workflows/pages.yml` | Сборка и деплой на GitHub Pages + обновление статуса по cron |
| `api/a2s.js`, `api/package.json`, `vercel.json` | Альтернативный деплой на Vercel: serverless-функция `/api/a2s` |

## Как это работает

- В браузере на `github.io`, `localhost` или `127.0.0.1` страница читает `status.json`.
- На Vercel (и любом другом хосте) страница читает `/api/a2s`.
- Формат ответа: `{ online, host, port, map, players, maxplayers, ping, serverName, playersList, updatedAt }`.
- `players` — число живых игроков из динамического hostname (`[x/20]`, боты не учитываются); если метки нет, используется общее число из A2S.
- `ping` в ответе — задержка запроса мониторинга (GitHub Actions / Vercel), а не игровой пинг; на странице он не показывается.
- В списке карт подсвечивается только текущая карта из статуса сервера.
- При недоступности сервера скрипт возвращает `{ online: false, error, ... }`, и страница показывает статус «Сервер недоступен».

## Локальный предпросмотр

```bash
node scripts/query-a2s.mjs > status.json
python -m http.server 8080
# открыть http://localhost:8080/
```

Переменные окружения для запроса: `SERVER_IP`, `SERVER_PORT`, `A2S_TIMEOUT_MS`.

## Деплой на Vercel (опционально)

```bash
npm install -g vercel
cd api && npm install
cd .. && vercel --prod
```

## GitHub Pages

В настройках репозитория: **Settings → Pages → Build and deployment → Source: GitHub Actions**. Workflow `Deploy landing page` публикует сайт и обновляет статус по расписанию.
