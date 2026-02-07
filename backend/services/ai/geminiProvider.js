/**
 * Google Gemini Flash Provider (FREE)
 */

/**
 * Генерация анализа через Gemini Flash 1.5 (FREE API)
 * Стоимость: БЕСПЛАТНО (до 15 запросов/минуту)
 */
async function generateWithGemini(product, snapshots, stats) {
  const apiKey = process.env.GEMINI_API_KEY;
  const rawModel = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const model = rawModel.startsWith('models/') ? rawModel : `models/${rawModel}`;
  
  if (!apiKey || apiKey === 'your-gemini-key-here') {
    console.log('[AI] Gemini key not configured');
    return null;
  }
  
  try {
    const { buildPrompt } = require('./promptBuilder');
    const prompt = buildPrompt(product, snapshots, stats);
    
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1/${model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [{ text: prompt }]
          }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 500,
          }
        })
      }
    );
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || 'Gemini API error');
    }
    
    const data = await response.json();
    const analysis = data.candidates?.[0]?.content?.parts?.[0]?.text;
    
    if (!analysis) throw new Error('Empty response');
    
    console.log('[AI] ✓ Gemini analysis generated (FREE)');
    return analysis;
    
  } catch (err) {
    console.error('[AI] Gemini error:', err.message);
    return null;
  }
}

module.exports = { generateWithGemini };
