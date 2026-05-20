/**
 * Фоллбэк-анализ на основе математики (без AI).
 */

/**
 * Математический анализ без использования AI
 * Используется когда все AI-провайдеры недоступны
 */
function generateFallbackAnalysis(product, snapshots, stats) {
  console.log('[AI] Using fallback mathematical analysis');
  
  // Анализ тренда цен
  let priceTrend = '';
  if (stats.priceChange > 5) {
    priceTrend = 'Цена значительно выросла (+' + stats.priceChange.toFixed(1) + '%)';
  } else if (stats.priceChange < -5) {
    priceTrend = 'Цена значительно упала (' + stats.priceChange.toFixed(1) + '%)';
  } else if (Math.abs(stats.priceChange) < 1) {
    priceTrend = 'Цена стабильна';
  } else {
    priceTrend = 'Цена слегка изменилась (' + (stats.priceChange > 0 ? '+' : '') + stats.priceChange.toFixed(1) + '%)';
  }
  
  // Оценка текущей цены
  const currentPrice = snapshots[snapshots.length - 1]?.price || 0;
  const pricePosition = ((currentPrice - stats.minPrice) / (stats.maxPrice - stats.minPrice)) * 100;
  
  let priceEvaluation = '';
  if (pricePosition < 25) {
    priceEvaluation = 'Текущая цена близка к минимальной (выгодно)';
  } else if (pricePosition < 50) {
    priceEvaluation = 'Цена ниже средней (хорошее предложение)';
  } else if (pricePosition < 75) {
    priceEvaluation = 'Цена выше средней';
  } else {
    priceEvaluation = 'Цена близка к максимальной';
  }
  
  // Анализ рейтинга
  let ratingAnalysis = '';
  if (stats.currentRating >= 4.5) {
    ratingAnalysis = 'Отличный рейтинг (' + stats.currentRating + '/5.0) - товар высокого качества';
  } else if (stats.currentRating >= 4.0) {
    ratingAnalysis = 'Хороший рейтинг (' + stats.currentRating + '/5.0) - товар качественный';
  } else if (stats.currentRating >= 3.5) {
    ratingAnalysis = 'Средний рейтинг (' + stats.currentRating + '/5.0) - изучите отзывы';
  } else if (stats.currentRating > 0) {
    ratingAnalysis = 'Низкий рейтинг (' + stats.currentRating + '/5.0) - будьте осторожны';
  } else {
    ratingAnalysis = 'Рейтинг не указан';
  }
  
  // Рекомендация
  let recommendation = '';
  if (pricePosition < 30 && stats.currentRating >= 4.0) {
    recommendation = '✅ Рекомендуем купить сейчас - выгодная цена и высокое качество';
  } else if (pricePosition > 70) {
    recommendation = '⏳ Рекомендуем подождать снижения цены';
  } else if (stats.currentRating < 3.5) {
    recommendation = '⚠️ Изучите отзывы перед покупкой';
  } else {
    recommendation = 'Цена и качество в норме - решение за вами';
  }
  
  // Информация о продавцах
  let sellersInfo = '';
  if (stats.currentSellers > 10) {
    sellersInfo = 'Много продавцов (' + stats.currentSellers + ') - высокая конкуренция';
  } else if (stats.currentSellers > 5) {
    sellersInfo = 'Средняя конкуренция (' + stats.currentSellers + ' продавцов)';
  } else if (stats.currentSellers > 0) {
    sellersInfo = 'Мало продавцов (' + stats.currentSellers + ') - ограниченный выбор';
  }
  
  return `• **Динамика цены**: ${priceTrend}. ${sellersInfo}

• **Текущая ситуация**: ${priceEvaluation}. Диапазон: ${stats.minPrice.toLocaleString('ru-KZ')}–${stats.maxPrice.toLocaleString('ru-KZ')} ₸

• **Рейтинг**: ${ratingAnalysis}

• **Рекомендация**: ${recommendation}

_Анализ выполнен на основе математических расчётов (${snapshots.length} снимков цены)._`;
}

module.exports = { generateFallbackAnalysis };
