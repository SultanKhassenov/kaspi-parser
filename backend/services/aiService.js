/**
 * AI сервис (только Google Gemini + fallback)
 */

const { generateWithGemini } = require('./ai/geminiProvider');
const { generateFallbackAnalysis } = require('./ai/fallbackAnalyzer');

/**
 * Генерация AI анализа через выбранного провайдера с фоллбэком
 * @param {Object} product - Данные товара
 * @param {Array} snapshots - Снимки за период
 * @param {Object} stats - Статистика изменений
 * @returns {Promise<string>} - Текст анализа
 */
async function generateAIAnalysis(product, snapshots, stats) {
  const provider = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY);
  
  console.log(`[AI] Using provider: ${provider}`);
  
  let analysis = null;
  
  // Предпочитаем Gemini при наличии ключа, иначе используем локальный анализ.
  if (provider === 'gemini' && hasGeminiKey) {
    try {
      analysis = await generateWithGemini(product, snapshots, stats);
    } catch (err) {
      console.warn('[AI] Gemini provider failed:', err.message || err);
    }
  } else if (provider === 'fallback') {
    analysis = null;
  } else if (!hasGeminiKey) {
    console.warn('[AI] GEMINI_API_KEY is missing');
  } else {
    console.warn(`[AI] Unsupported provider: ${provider}. Use gemini.`);
  }
  
  // Если все провайдеры недоступны - используем математический анализ
  if (!analysis) {
    console.log('[AI] All providers failed, using fallback analysis');
    analysis = generateFallbackAnalysis(product, snapshots, stats);
  }
  
  return analysis;
}

function getAIConfigStatus() {
  return {
    provider: (process.env.AI_PROVIDER || 'gemini').toLowerCase(),
    hasGeminiKey: Boolean(process.env.GEMINI_API_KEY)
  };
}

module.exports = { generateAIAnalysis, getAIConfigStatus };
