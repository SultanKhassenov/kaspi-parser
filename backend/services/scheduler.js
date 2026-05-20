/**
 * Планировщик периодического парсинга товаров.
 */
const cron = require('node-cron');
const { getAllProducts } = require('./productService');
const { parseKaspiProduct } = require('./parsers');
const { uploadImagesFromUrls } = require('./imageStore');
const { createOrGetProduct, saveSnapshot } = require('./productService');

let scheduledTask = null;
let lastRunAt = null;
let lastResult = null;
let lastError = null;
let isRunning = false;
let scheduleExpression = null;

/**
 * Инициализация планировщика задач
 */
function initScheduler() {
  const schedule = process.env.PARSE_SCHEDULE || '0 * * * *'; // По умолчанию каждый час
  const debug = process.env.DEBUG === 'true';
  scheduleExpression = schedule;
  
  if (debug) {
    console.log(`[Scheduler] Initializing with schedule: ${schedule}`);
  }
  
  // Проверяем валидность cron-выражения до запуска.
  if (!cron.validate(schedule)) {
    console.error(`[Scheduler] Invalid cron schedule: ${schedule}`);
    return false;
  }
  
  // Планируем задачу и не допускаем параллельных запусков.
  scheduledTask = cron.schedule(schedule, async () => {
    if (isRunning) {
      console.warn('[Scheduler] Previous run still in progress, skipping this tick');
      return;
    }
    console.log('[Scheduler] Starting scheduled parsing task...');
    await runScheduledParsing();
  });
  
  console.log('[Scheduler] Scheduled task initialized');
  return true;
}

// Запуск запланированного парсинга отслеживаемых товаров
async function runScheduledParsing() {
  const startTime = Date.now();
  const debug = process.env.DEBUG === 'true';
  lastRunAt = new Date();
  lastError = null;
  isRunning = true;
  
  try {
    // Берем только товары с включенным отслеживанием.
    const { pool } = require('../db/postgres');
    const result = await pool.query(
      'SELECT * FROM products WHERE is_tracking = true ORDER BY updated_at ASC'
    );
    const products = result.rows;
    
    if (products.length === 0) {
      console.log('[Scheduler] No products with tracking enabled');
      lastResult = { success: 0, failed: 0, unchanged: 0, total: 0 };
      isRunning = false;
      return;
    }
    
    console.log(`[Scheduler] Found ${products.length} products to parse`);
    
    const results = {
      success: 0,
      failed: 0,
      unchanged: 0
    };
    
    // Парсим последовательно, чтобы не перегружать источник.
    for (const product of products) {
      try {
        if (debug) {
          console.log(`[Scheduler] Parsing product #${product.id}: ${product.title}`);
        }
        
        const result = await parseAndSaveProduct(product.url);
        
        if (result.saved) {
          results.success++;
        } else {
          results.unchanged++;
        }
        
        // Небольшая пауза между запросами для снижения нагрузки.
        await delay(2000); // 2 секунды
        
      } catch (err) {
        console.error(`[Scheduler] Failed to parse product #${product.id}:`, err.message);
        results.failed++;
      }
    }
    
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`[Scheduler] ✓ Parsing completed in ${duration}s`);
    console.log(`[Scheduler] Results: ${results.success} updated, ${results.unchanged} unchanged, ${results.failed} failed`);
    lastResult = { ...results, total: products.length, durationSeconds: Number(duration) };
    isRunning = false;
    
  } catch (err) {
    console.error('[Scheduler] Fatal error during scheduled parsing:', err);
    lastError = err.message || String(err);
    isRunning = false;
  }
}

/**
 * Парсинг и сохранение одного товара
 * @param {string} url - URL товара
 * @returns {Promise<Object>} - {saved: boolean}
 */
async function parseAndSaveProduct(url) {
  const debug = process.env.DEBUG === 'true';
  
  // Парсим товар и сохраняем карточку и снимок.
  const parsed = await parseKaspiProduct(url);
  
  if (debug) {
    console.log(`[Scheduler] Parsed: ${parsed.title}, price: ${parsed.price}, sellers: ${parsed.sellers?.length || 0}`);
  }
  
  // Загружаем изображения (если есть новые)
  let imageUrl = null;
  if (parsed.images && parsed.images.length > 0) {
    try {
      const uploadedImages = await uploadImagesFromUrls([parsed.images[0]], parsed.title);
      if (uploadedImages.length > 0) {
        imageUrl = uploadedImages[0].url;
      }
    } catch (imgErr) {
      console.error('[Scheduler] Image upload failed:', imgErr.message);
      // Продолжаем без изображения
    }
  }
  
  // Сохраняем или обновляем товар
  const product = await createOrGetProduct(url, parsed.title, imageUrl, {
    sellers: parsed.sellers || [],
    characteristics: parsed.characteristics || [],
    selectedOptions: parsed.selectedOptions || [],
    description: parsed.description || null
  });
  
  // Создаем снимок
  const snapshot = {
    price: parsed.price,
    rating: parsed.rating ? parseFloat(parsed.rating) : null,
    sellers_count: parsed.sellers?.length || 0,
    top_seller_name: parsed.sellers?.[0]?.name || null,
    top_seller_price: parsed.sellers?.[0]?.price || null
  };
  
  // Сохраняем снимок (всегда сохраняем для полной истории)
  const savedSnapshot = await saveSnapshot(product.id, snapshot);
  
  return {
    saved: true,
    productId: product.id
  };
}

/**
 * Запуск немедленного парсинга (для тестирования)
 */
async function runImmediateParsing() {
  console.log('[Scheduler] Running immediate parsing...');
  await runScheduledParsing();
}

/**
 * Остановка планировщика
 */
function stopScheduler() {
  if (scheduledTask) {
    scheduledTask.stop();
    console.log('[Scheduler] Stopped');
  }
}

function getSchedulerStatus() {
  return {
    schedule: scheduleExpression,
    isRunning,
    lastRunAt,
    lastResult,
    lastError
  };
}

/**
 * Пауза
 */
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Корректное завершение
process.on('SIGINT', () => {
  stopScheduler();
});

process.on('SIGTERM', () => {
  stopScheduler();
});

module.exports = {
  initScheduler,
  runScheduledParsing,
  runImmediateParsing,
  stopScheduler,
  getSchedulerStatus
};
