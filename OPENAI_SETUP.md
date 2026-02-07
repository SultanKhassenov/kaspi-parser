# Настройка AI анализа (только Gemini)

Проект работает с **Google Gemini** и fallback‑анализом. Другие провайдеры удалены.

## Быстрый старт

1. Получите API ключ:
   - [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Добавьте в .env:
   ```env
   AI_PROVIDER=gemini
   GEMINI_API_KEY=AIzaSy-ваш-ключ-здесь
   ```
3. Перезапустите сервис:
   ```bash
   docker compose down
   docker compose up -d --build
   ```

## Переменные окружения

```env
AI_PROVIDER=gemini
GEMINI_API_KEY=AIzaSy...
```

Если ключ не задан, используется fallback‑анализ.

