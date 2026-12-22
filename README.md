# CS 1.6 Landing Page — Deploy to Vercel + GitHub Pages

Готовый лендинг для сервера **CS 1.6 Public | Classic** с живым A2S-статусом.

## 🚀 Быстрый деплой (5 минут)

### 1. Создайте репозиторий на GitHub
```bash
# На GitHub: New repository → cs16-landing (Public)
# НЕ инициализируйте README, .gitignore, license
```

### 2. Залейте файлы
```bash
cd deploy/extras/ready/landing
git init
git add .
git commit -m "Initial landing page"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/cs16-landing.git
git push -u origin main
```

### 3. Подключите к Vercel
1. Зайдите на [vercel.com](https://vercel.com) → **Add New Project**
2. Import Git Repository → выберите `cs16-landing`
3. **Framework Preset**: Other
4. **Root Directory**: `./` (корень репо)
5. **Build Command**: `echo 'static site'` (или оставьте пустым)
6. **Output Directory**: `.` (текущая папка)
7. **Install Command**: `cd api && npm install`

### 4. Переменные окружения (Vercel → Settings → Environment Variables)
| Name | Value |
|------|-------|
| `SERVER_IP` | `5.230.179.242` |
| `SERVER_PORT` | `27015` |

### 4. Деплой
Нажмите **Deploy**. Через ~30 секунд получите URL: `https://cs16-landing.vercel.app`

---

## 📝 Настройка после деплоя

### 1. Telegram-чат
В `index.html` замените ссылку на ваш чат:
```html
<a href="https://t.me/+YOUR_CHAT_INVITE" class="btn btn-secondary" target="_blank" rel="noopener">
```
И в футере:
```html
<a href="https://t.me/+YOUR_CHAT_INVITE" target="_blank" rel="noopener">Telegram</a>
```

### 2. Свой домен (опционально)
Vercel → Project → Settings → Domains → Add `cs16.yourdomain.com`

### 3. Проверка A2S
Откройте `https://your-domain.vercel.app/api/a2s` — должен вернуть JSON:
```json
{
  "online": true,
  "map": "de_mirage",
  "players": 6,
  "maxplayers": 20,
  "ping": 42,
  "playersList": [...]
}
```

---

## 📁 Структура проекта
```
cs16-landing/
├── index.html          # Лендинг
├── style.css           # Тёмная CS-тема
├── script.js           # A2S fetch + UI
├── vercel.json         # Конфиг Vercel
└── api/
    ├── a2s.js          # Serverless A2S query
    └── package.json    # Зависимости (a2s-query)
```

---

## 🔧 Локальная разработка

```bash
# Установка зависимостей API
cd api && npm install

# Запуск Vercel Dev (эмулирует serverless локально)
npx vercel dev
# Откроется на http://localhost:3000
```

---

## 📋 Особенности

- **Живой статус**: A2S запрос каждые 15 сек через Vercel Serverless Function
- **Никакого CORS**: API на том же домене
- **Тёмная CS-тема**: Orbitron + Roboto, акценты #00d4ff / #ffd700
- **Адаптив**: mobile-first, работает на телефоне
- **PWA-ready**: можно добавить manifest.json для установки
- **SEO**: meta теги, Open Graph, semantic HTML

---

## 🛠 Troubleshooting

| Проблема | Решение |
|----------|---------|
| `a2s-query` не ставится | `npm install --legacy-peer-deps` или проверьте Node ≥18 |
| API возвращает 500 | Проверьте Vercel Logs: Functions → a2s → Logs |
| Статус всегда «офлайн» | Проверьте `SERVER_IP`/`SERVER_PORT` в Env Variables |
| Нет доступа к порту 27015 | Убедитесь, что сервер доступен из интернета (UDP 27015) |

---

## 📄 Лицензия
MIT — делайте что хотите.