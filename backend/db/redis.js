/**
 * Клиент Redis и вспомогательные методы кэширования.
 */
const redis = require('redis');

// Конфигурация Redis из переменных окружения
const redisClient = redis.createClient({
  socket: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379')
  },
  // Автоматический reconnect
  retry_strategy: (options) => {
    if (options.error && options.error.code === 'ECONNREFUSED') {
      console.error('[Redis] Connection refused');
      return new Error('Redis connection refused');
    }
    if (options.total_retry_time > 1000 * 60 * 60) {
      return new Error('Redis retry time exhausted');
    }
    if (options.attempt > 10) {
      return undefined;
    }
    return Math.min(options.attempt * 100, 3000);
  }
});

// Обработчики событий
redisClient.on('connect', () => {
  console.log('[Redis] Connecting...');
});

redisClient.on('ready', () => {
  console.log('[Redis] Connected and ready');
});

redisClient.on('error', (err) => {
  console.error('[Redis] Error:', err.message);
});

redisClient.on('end', () => {
  console.log('[Redis] Connection closed');
});

// Подключение к Redis
async function connectRedis() {
  try {
    await redisClient.connect();
    return true;
  } catch (err) {
    console.error('[Redis] Failed to connect:', err.message);
    return false;
  }
}

// Корректное завершение
process.on('SIGINT', async () => {
  await redisClient.quit();
  console.log('[Redis] Connection closed');
});

// Вспомогательные функции для кэширования

/**
 * Получить данные из кэша
 * @param {string} key - Ключ кэша
 * @returns {Promise<any|null>} - Распарсенные данные или null
 */
async function getCached(key) {
  try {
    const data = await redisClient.get(key);
    return data ? JSON.parse(data) : null;
  } catch (err) {
    console.error(`[Redis] Failed to get key ${key}:`, err.message);
    return null;
  }
}

/**
 * Сохранить данные в кэш
 * @param {string} key - Ключ кэша
 * @param {any} value - Данные для сохранения
 * @param {number} ttl - Время жизни в секундах (по умолчанию 1 час)
 * @returns {Promise<boolean>}
 */
async function setCached(key, value, ttl = 3600) {
  try {
    await redisClient.setEx(key, ttl, JSON.stringify(value));
    return true;
  } catch (err) {
    console.error(`[Redis] Failed to set key ${key}:`, err.message);
    return false;
  }
}

/**
 * Удалить данные из кэша
 * @param {string} key - Ключ кэша
 * @returns {Promise<boolean>}
 */
async function deleteCached(key) {
  try {
    await redisClient.del(key);
    return true;
  } catch (err) {
    console.error(`[Redis] Failed to delete key ${key}:`, err.message);
    return false;
  }
}

/**
 * Очистить кэш по паттерну
 * @param {string} pattern - Паттерн для поиска ключей (например, "product:*")
 * @returns {Promise<number>} - Количество удаленных ключей
 */
async function clearCachePattern(pattern) {
  try {
    const keys = await redisClient.keys(pattern);
    if (keys.length > 0) {
      await redisClient.del(keys);
      return keys.length;
    }
    return 0;
  } catch (err) {
    console.error(`[Redis] Failed to clear pattern ${pattern}:`, err.message);
    return 0;
  }
}

module.exports = {
  redisClient,
  connectRedis,
  getCached,
  setCached,
  deleteCached,
  clearCachePattern
};
