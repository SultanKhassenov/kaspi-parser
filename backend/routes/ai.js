/**
 * Роуты AI-анализа и проверки конфигурации.
 */
const express = require('express');
const { getSnapshotsByPeriod, getProductWithHistory } = require('../services/productService');
const { generateAIAnalysis, getAIConfigStatus } = require('../services/aiService');

const router = express.Router();

/**
 * Маршрут AI анализа по выбранному периоду.
 * POST /api/ai/analyze
 * Анализ изменений товара за период с помощью Gemini
 */
router.post('/ai/analyze', async (req, res, next) => {
  try {
    const { productId, startTime, endTime, startDate, endDate } = req.body;
    console.log('[API /ai/analyze] Request:', { productId, startTime, endTime, startDate, endDate });
    
    if (!productId || (!startTime && !startDate) || (!endTime && !endDate)) {
      const error = new Error('Missing required fields: productId, startTime/endTime or startDate/endDate');
      error.status = 400;
      throw error;
    }
    
    // Получаем данные товара
    const { product } = await getProductWithHistory(productId);
    
    let startDateObj;
    let endDateObj;

    if (startDate && endDate) {
      startDateObj = new Date(startDate);
      endDateObj = new Date(endDate);
      startDateObj.setHours(0, 0, 0, 0);
      endDateObj.setHours(23, 59, 59, 999);
    } else {
      // Формируем даты для текущего дня
      const today = new Date();
      startDateObj = new Date(today);
      endDateObj = new Date(today);
      
      // Парсим время
      const [startHour, startMinute] = startTime.split(':');
      const [endHour, endMinute] = endTime.split(':');
      
      startDateObj.setHours(parseInt(startHour), parseInt(startMinute), 0, 0);
      endDateObj.setHours(parseInt(endHour), parseInt(endMinute), 59, 999);
    }
    
    // Получаем снимки за период
    const snapshots = await getSnapshotsByPeriod(productId, startDateObj, endDateObj);
    
    if (snapshots.length === 0) {
      return res.json({
        analysis: 'Недостаточно данных за выбранный период. Попробуйте выбрать другой временной интервал.',
        stats: null
      });
    }
    
    // Вычисляем статистику
    const stats = calculateStats(snapshots);
    
    // Генерируем AI анализ
    const analysis = await generateAIAnalysis(product, snapshots, stats);
    console.log('[API /ai/analyze] Snapshots:', snapshots.length, 'Stats:', Boolean(stats));
    
    res.json({ analysis, stats, snapshotsCount: snapshots.length });
    
  } catch (err) {
    console.error('[API /ai/analyze] Error:', err);
    next(err);
  }
});

/**
 * Маршрут проверки конфигурации AI.
 * GET /api/ai/health
 * Диагностика AI конфигурации
 */
router.get('/ai/health', (req, res) => {
  res.json(getAIConfigStatus());
});

/**
 * Вычисление статистики по снимкам
 */
function calculateStats(snapshots) {
  if (snapshots.length < 2) {
    return null;
  }
  
  const first = snapshots[0];
  const last = snapshots[snapshots.length - 1];
  
  const stats = {};

  const prices = snapshots.map(s => s.price).filter(p => typeof p === 'number');
  if (prices.length) {
    stats.avgPrice = prices.reduce((a, b) => a + b, 0) / prices.length;
    stats.minPrice = Math.min(...prices);
    stats.maxPrice = Math.max(...prices);
  }

  stats.currentRating = last.rating ?? null;
  stats.currentSellers = last.sellers_count ?? null;
  
  // Изменение цены
  if (first.price && last.price) {
    const priceChange = ((last.price - first.price) / first.price) * 100;
    stats.priceChange = parseFloat(priceChange.toFixed(2));
    stats.priceChangeAbs = last.price - first.price;
  }
  
  // Изменение рейтинга
  if (first.rating && last.rating) {
    stats.ratingChange = parseFloat((last.rating - first.rating).toFixed(1));
  }
  
  // Изменение количества продавцов
  if (first.sellers_count !== null && last.sellers_count !== null) {
    stats.sellersChange = last.sellers_count - first.sellers_count;
    stats.newSellers = Math.max(0, stats.sellersChange);
  }
  
  return stats;
}

module.exports = router;
