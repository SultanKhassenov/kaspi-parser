/**
 * Prompt Builder for AI Analysis
 */

/**
 * Построение промпта для анализа товара
 */
function buildPrompt(product, snapshots, stats) {
  const safeStats = stats || {};
  const formatNumber = (value, digits = 2) => {
    if (typeof value !== 'number' || Number.isNaN(value)) return 'н/д';
    return value.toLocaleString('ru-KZ', { maximumFractionDigits: digits });
  };
  const formatPrice = (value) => {
    if (typeof value !== 'number' || Number.isNaN(value)) return 'н/д';
    return `${value.toLocaleString('ru-KZ')} ₸`;
  };
  const formatPercent = (value) => {
    if (typeof value !== 'number' || Number.isNaN(value)) return 'н/д';
    return `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
  };

  return `Проанализируй товар с Kaspi.kz и дай рекомендации покупателю.

ТОВАР: ${product.title}

СТАТИСТИКА:
- Средняя цена: ${formatPrice(safeStats.avgPrice)}
- Минимальная: ${formatPrice(safeStats.minPrice)}
- Максимальная: ${formatPrice(safeStats.maxPrice)}
- Изменение: ${formatPercent(safeStats.priceChange)}
- Текущий рейтинг: ${safeStats.currentRating ?? 'нет данных'}/5.0
- Продавцов: ${typeof safeStats.currentSellers === 'number' ? safeStats.currentSellers : 'н/д'}

ИСТОРИЯ (последние ${snapshots.length} снимков):
${snapshots.map((s, i) => 
  `${i + 1}. ${new Date(s.scraped_at).toLocaleString('ru-RU')}: ${formatPrice(s.price)}, рейтинг ${s.rating ?? 'н/д'}, продавцов: ${typeof s.sellers_count === 'number' ? s.sellers_count : 'н/д'}`
).join('\n')}

ФОРМАТ ОТВЕТА (СТРОГО):
• **Динамика цены**: [1-2 предложения о тренде]
• **Текущая ситуация**: [оценка текущей цены]
• **Рейтинг**: [анализ качества товара]
• **Рекомендация**: [купить сейчас/подождать + причины]

Пиши кратко, конкретно, полезно для покупателя.`;
}

module.exports = { buildPrompt };
