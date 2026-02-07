# Kaspi.kz Price Tracker

Система отслеживания цен на товары с Kaspi.kz с AI-анализом и графиками.

## Stack

**Frontend:**
- React 18 + Vite
- React Router
- Chart.js (графики)
- CSS Modules

**Backend:**
- Node.js 20 + Express
- PostgreSQL (история цен)
- Redis (кэширование)
- MinIO (хранение изображений)
- Puppeteer (парсинг Kaspi.kz)
- node-cron (автоматический парсинг)

**AI:**
- Google Gemini
- Fallback математический анализ

## Структура проекта

```
kaspikz test/
├── backend/              # Express API
│   ├── db/              # PostgreSQL + Redis
│   ├── routes/          # API endpoints
│   ├── services/        # Business logic
│   │   ├── ai/         # AI провайдеры
│   │   └── parsers/    # Kaspi.kz парсеры
│   └── index.js
│
├── frontend/            # React + Vite
│   ├── src/
│   │   ├── components/ # React компоненты
│   │   ├── pages/      # Страницы
│   │   └── utils/      # Утилиты
│   └── vite.config.js
│
└── docker-compose.yml
```

## Запуск

**Production (Docker):**
```bash
docker compose up -d --build
# http://localhost:3000
```

**Development:**
```bash
# Терминал 1: Backend
cd backend
node index.js

# Терминал 2: Frontend (hot reload)
cd frontend
npm run dev
# http://localhost:5173
```

## Функции

- ✅ Парсинг товаров с Kaspi.kz
- ✅ Автоматическое отслеживание (hourly)
- ✅ График цен/рейтинга/продавцов
- ✅ AI анализ и рекомендации
- ✅ Выбор города
- ✅ История изменений
- ✅ Удаление товаров

## API Endpoints

- `POST /api/parse` - Парсинг товара
- `GET /api/products` - Список товаров
- `GET /api/products/:id` - Детали товара
- `POST /api/ai/analyze` - AI анализ
- `PATCH /api/tracking/:id` - Включить/выключить отслеживание
- `DELETE /api/products/:id` - Удалить товар
- `POST /api/preferences/city` - Сохранить город

## Environment Variables

**Backend (.env в корне):**
```env
PORT=3000
DATABASE_URL=postgresql://user:password@localhost:5432/kaspi
REDIS_URL=redis://localhost:6379

# AI (опционально)
GEMINI_API_KEY=...
AI_PROVIDER=gemini  # gemini|fallback

# MinIO
MINIO_ENDPOINT=localhost
MINIO_PORT=9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
```

**Frontend (frontend/.env):**
```env
# API URL для запросов к бэкенду
# Оставьте пустым если фронт и бэк на одном хосте (Docker)
VITE_API_URL=

# Примеры:
# Docker (фронт и бэк вместе): VITE_API_URL=
# Локальная разработка: VITE_API_URL=http://localhost:3000
# Vercel + VPS backend: VITE_API_URL=https://api.yourdomain.com
```

## Deployment Options

**1. Монолит (фронт + бэк вместе) - Docker:**
```bash
# frontend/.env
VITE_API_URL=

docker compose up -d --build
# Все на localhost:3000
```

**2. Раздельный деплой:**
```bash
# Backend на VPS (например, 192.168.1.100:3000)
cd backend
node index.js

# Frontend на другом сервере или Vercel
# frontend/.env.production
VITE_API_URL=http://192.168.1.100:3000

cd frontend
npm run build
# Раздать frontend/dist/ через nginx/vercel/netlify
```

**3. Локальная разработка:**
```bash
# Терминал 1: Backend
cd backend
node index.js

# Терминал 2: Frontend (Vite proxy работает автоматически)
cd frontend
npm run dev
# http://localhost:5173 → прокси на :3000
```

## Миграция

Проект был мигрирован с нативного JavaScript на React:
- `public/` (480 строк) → `frontend/src/` (модульные компоненты)
- Ручные DOM манипуляции → React hooks
- Кастомный роутер → React Router
- Нативный Chart.js → react-chartjs-2
 