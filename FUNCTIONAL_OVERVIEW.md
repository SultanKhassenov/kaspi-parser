# Функциональная часть проекта (без фронта)

## 1) Общая архитектура
- Backend на Node.js/Express: входная точка [backend/index.js](backend/index.js).
- Хранилище: PostgreSQL (данные товаров и снимки), Redis (кэш), MinIO (изображения).
- Планировщик: `node-cron` для регулярного парсинга.
- AI‑анализ: Google Gemini + fallback (математический анализ).
- Контейнеризация: `docker-compose` поднимает app + postgres + redis + minio.

## 2) Поток данных при парсинге товара
**Endpoint:** `POST /api/parse` ([backend/routes/parse.js](backend/routes/parse.js))

Шаги:
1. Валидация URL (обязательный, корректный, домен `kaspi.kz`).
2. Парсинг товара через `parseKaspiProduct()` ([backend/services/parsers/index.js](backend/services/parsers/index.js)).
3. Загрузка изображений в MinIO через `uploadImagesFromUrls()` ([backend/services/imageStore.js](backend/services/imageStore.js)).
4. Создание/обновление товара + запись снимка в PostgreSQL (`createOrGetProduct()`, `saveSnapshot()`) ([backend/services/productService.js](backend/services/productService.js)).
5. Кэширование результата в Redis на 1 час ([backend/db/redis.js](backend/db/redis.js)).
6. Ответ: `productId`, товар и продавцы (до 10) + ссылки на изображения.

## 3) Парсеры (Kaspi)
Основной парсер: `parseKaspiProduct()` ([backend/services/parsers/index.js](backend/services/parsers/index.js)).

Стратегии извлечения:
- **Puppeteer** — главный источник для динамического контента и пагинации продавцов ([backend/services/parsers/strategies/puppeteer.js](backend/services/parsers/strategies/puppeteer.js)).
- **LD+JSON** — структурированные данные из `<script type="application/ld+json">` ([backend/services/parsers/strategies/ldJson.js](backend/services/parsers/strategies/ldJson.js)).
- **Inline JSON** — данные из `__NEXT_DATA__` и похожих блоков ([backend/services/parsers/strategies/inlineJson.js](backend/services/parsers/strategies/inlineJson.js)).
- **DOM scraping** — селекторы по HTML ([backend/services/parsers/strategies/dom.js](backend/services/parsers/strategies/dom.js)).

Приоритет данных:
- Puppeteer (если доступен) → перекрывает fallback‑стратегии.
- Затем объединяются данные LD+JSON / Inline JSON / DOM.

Полезные утилиты и экстракторы:
- Общие утилиты: [backend/services/parsers/utils.js](backend/services/parsers/utils.js).
- Экстракторы: [backend/services/parsers/extractors/](backend/services/parsers/extractors/).

## 4) Хранилища
### PostgreSQL
- Конфигурация пула: [backend/db/postgres.js](backend/db/postgres.js).
- Инициализация схемы: [backend/db/init.sql](backend/db/init.sql).
- Основные таблицы:
  - `products` — карточка товара.
  - `product_snapshots` — история цен/рейтинга/продавцов.
  - `user_preferences` — пользовательские настройки (город).

### Redis
- Клиент и кэш‑функции: [backend/db/redis.js](backend/db/redis.js).
- Использование: кэш парсинга `parse:<url>` в [backend/routes/parse.js](backend/routes/parse.js).

### MinIO
- Клиент и bucket‑логика: [backend/services/minioClient.js](backend/services/minioClient.js).
- Загрузка изображений: [backend/services/imageStore.js](backend/services/imageStore.js).
- Проксирование изображений: `GET /images/*` ([backend/routes/imageProxy.js](backend/routes/imageProxy.js)).

Дополнительно: [MINIO_EXPLANATION.md](MINIO_EXPLANATION.md).

## 5) AI‑анализ
### Эндпоинты
- `POST /api/ai/analyze` — анализ за период ([backend/routes/ai.js](backend/routes/ai.js)).
- `GET /api/ai/health` — статус конфигурации AI ([backend/routes/ai.js](backend/routes/ai.js)).

### Логика
- Сбор данных: `getProductWithHistory()` и `getSnapshotsByPeriod()`.
- Статистика: вычисляется внутри `calculateStats()`.
- Генерация:
  - Gemini: [backend/services/ai/geminiProvider.js](backend/services/ai/geminiProvider.js).
  - Промпт: [backend/services/ai/promptBuilder.js](backend/services/ai/promptBuilder.js).
  - Фоллбэк: [backend/services/ai/fallbackAnalyzer.js](backend/services/ai/fallbackAnalyzer.js).
- Входная точка: `generateAIAnalysis()` ([backend/services/aiService.js](backend/services/aiService.js)).

Переменные окружения:
- `AI_PROVIDER` (по умолчанию `gemini`).
- `GEMINI_API_KEY`.
- `GEMINI_MODEL` (например `gemini-2.0-flash`).

## 6) Планировщик
- Инициализация и cron‑задачи: [backend/services/scheduler.js](backend/services/scheduler.js).
- Запуск при старте: `initScheduler()` в [backend/index.js](backend/index.js).
- Cron‑выражение: `PARSE_SCHEDULE` (по умолчанию раз в час).
- Эндпоинты:
  - `POST /api/scheduler/run` — ручной запуск.
  - `GET /api/scheduler/status` — статус.

## 7) API (backend)
Ключевые маршруты:
- Парсинг: `POST /api/parse`.
- Товары: `GET /api/products`, `GET /api/products/:id`, `DELETE /api/products/:id` ([backend/routes/products.js](backend/routes/products.js)).
- Трекинг: `PATCH /api/products/:id/tracking` ([backend/routes/tracking.js](backend/routes/tracking.js)).
- AI: `POST /api/ai/analyze`, `GET /api/ai/health`.
- Планировщик: `POST /api/scheduler/run`, `GET /api/scheduler/status`.
- Изображения: `GET /images/*`.

## 8) Контейнеризация
### Dockerfile
- Базовый образ: `node:20-bullseye-slim`.
- Системные библиотеки + Chromium для Puppeteer.
- Сборка фронта внутри образа, backend запускается через `node backend/index.js`.
- Файл: [Dockerfile](Dockerfile).

### docker-compose
Сервисы:
- `app`: Node/Express + статические файлы фронта.
- `postgres`: PostgreSQL 16.
- `redis`: Redis 7.
- `minio`: MinIO (S3‑совместимое хранилище).

Конфигурация: [docker-compose.yml](docker-compose.yml).

## 9) Переменные окружения
Шаблон: [./.env.example](.env.example)

Ключевые группы:
- **Server:** `PORT`, `NODE_ENV`, `DEBUG`.
- **MinIO:** `MINIO_ENDPOINT`, `MINIO_PUBLIC_ENDPOINT`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, `MINIO_BUCKET`, `PRESIGNED_EXPIRY_SECONDS`.
- **PostgreSQL:** `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`.
- **Redis:** `REDIS_HOST`, `REDIS_PORT`.
- **Parser:** `USE_PUPPETEER`, `PARSE_SCHEDULE`, `MAX_SELLERS`.
- **AI:** `AI_PROVIDER`, `GEMINI_API_KEY`, `GEMINI_MODEL`.

## 10) Важные особенности
- Backend всегда пытается стартовать даже если Redis/MinIO/PostgreSQL временно недоступны (см. [backend/index.js](backend/index.js)).
- История по товарам сохраняется всегда, даже если изменения минимальны (см. `saveSnapshot()` в [backend/services/productService.js](backend/services/productService.js)).
- Изображения проксируются через backend, чтобы избежать CORS и отдавать единый URL.
