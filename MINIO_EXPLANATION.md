# Роль MinIO в приложении

## 🖼️ Что делает MinIO?

MinIO - это **локальное хранилище изображений** товаров с Kaspi.kz. Альтернатива прямым ссылкам на CDN Kaspi.

## 🔧 Как работает схема?

### 1. Парсинг товара
```
Kaspi.kz → Puppeteer парсит → Находит изображения на resources.cdn-kaspi.kz
```

### 2. Загрузка в MinIO
```javascript
// src/services/imageStore.js
const uploadedImages = await uploadImagesFromUrls([
  'https://resources.cdn-kaspi.kz/shop/medias/sys_master/...'
]);

// MinIO сохраняет локально и возвращает URL
// http://localhost:9000/kaspi-images/1234-product-image.jpg
```

### 3. Сохранение в БД
```sql
-- В таблице products хранится MinIO URL
INSERT INTO products (url, title, image_url)
VALUES ('...', 'iPhone 15', 'http://localhost:9000/kaspi-images/...');
```

### 4. Отображение в UI
```html
<!-- Frontend использует MinIO URL -->
<img src="http://localhost:9000/kaspi-images/1234.jpg" />
```

---

## ✅ Зачем это нужно?

### Проблема 1: CORS
**Без MinIO:**
```
Frontend → Запрос к resources.cdn-kaspi.kz → ❌ CORS блокирует
```

**С MinIO:**
```
Frontend → Запрос к localhost:9000 → ✅ Same origin, работает
```

### Проблема 2: Hotlinking защита
- Kaspi может блокировать прямые ссылки извне
- MinIO обходит это, загружая изображения один раз

### Проблема 3: Доступность
- Если Kaspi удалит/изменит URL изображения → у нас останется копия
- Не зависим от внешнего CDN

### Проблема 4: Единообразие
- Все изображения проходят через наш прокси `/images/*`
- Можно добавить обработку (resize, webp, watermark)

---

## 📊 Альтернативы

### Вариант 1: Прямые ссылки на Kaspi CDN
```javascript
// В БД хранится оригинальный URL
image_url: 'https://resources.cdn-kaspi.kz/shop/medias/...'
```

**Минусы:**
- ❌ CORS проблемы в браузере
- ❌ Hotlinking блокировка
- ❌ Зависимость от Kaspi

### Вариант 2: Image Proxy (без MinIO)
```javascript
// Frontend запрашивает через прокси
<img src="/api/image-proxy?url=https://resources.cdn-kaspi.kz/..." />

// Backend загружает и отдает
app.get('/api/image-proxy', async (req, res) => {
  const image = await fetch(req.query.url);
  res.send(image);
});
```

**Минусы:**
- ❌ Каждый раз загружает с Kaspi (нет кеша)
- ❌ Медленно

### Вариант 3: MinIO (текущая реализация)
**Плюсы:**
- ✅ Локальное хранение (быстро)
- ✅ Нет CORS проблем
- ✅ Не зависим от Kaspi
- ✅ S3-совместимый (легко мигрировать в облако)

---

## 🔍 Структура в проекте

### Docker Compose
```yaml
minio:
  image: minio/minio
  ports:
    - "9000:9000"  # API endpoint
    - "9001:9001"  # Web console
  volumes:
    - minio-data:/data
  environment:
    MINIO_ROOT_USER: minioadmin
    MINIO_ROOT_PASSWORD: minioadmin
```

### Код
- **src/services/minioClient.js** - подключение к MinIO
- **src/services/imageStore.js** - загрузка изображений
- **src/routes/imageProxy.js** - генерация presigned URLs
- **public/js/components/productCard.js** - отображение

### Процесс
1. Парсинг → `uploadImagesFromUrls()` → MinIO bucket `kaspi-images`
2. БД → хранит MinIO URL
3. Frontend → запрашивает `/images/<filename>` → presigned URL
4. Браузер → загружает с MinIO

---

## 💡 Можно ли убрать MinIO?

### Для MVP - ДА
Если хотите упростить:

1. **Хранить оригинальные URL в БД**
2. **Использовать простой прокси:**

```javascript
// src/routes/imageProxy.js
app.get('/images/:url', async (req, res) => {
  const imageUrl = decodeURIComponent(req.params.url);
  
  const response = await fetch(imageUrl);
  const buffer = await response.buffer();
  
  res.set('Content-Type', response.headers.get('content-type'));
  res.send(buffer);
});
```

3. **Frontend:**
```html
<img src="/images/https%3A%2F%2Fresources.cdn-kaspi.kz%2F..." />
```

**Результат:**
- Проще архитектура
- Нет отдельного контейнера MinIO
- Медленнее (каждый раз загружает с Kaspi)

---

## 🎯 Рекомендация

**Для продакшна:** MinIO или S3 (AWS/Cloudflare R2)
- Надежность
- Скорость
- Независимость от Kaspi

**Для теста/MVP:** Image proxy без MinIO
- Проще
- Быстрее запустить
- Достаточно для демо

Текущая реализация с MinIO - **production-ready** ✅
