/**
 * API Client Configuration
 */

// В dev режиме Vite proxy перенаправляет /api на http://localhost:3000
// В production используем VITE_API_URL или относительные пути
const API_BASE_URL = import.meta.env.VITE_API_URL || '';

/**
 * Выполнить API запрос
 */
export async function apiRequest(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  
  const defaultOptions = {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  };

  const response = await fetch(url, { ...defaultOptions, ...options });
  
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || `HTTP ${response.status}`);
  }

  return response.json();
}

/**
 * API методы
 */
export const api = {
  // Парсинг товара
  parseProduct: (url, maxReviews = 300) => 
    apiRequest('/api/parse', {
      method: 'POST',
      body: JSON.stringify({ url, max_reviews: maxReviews }),
    }),

  // Получить все товары
  getProducts: () => 
    apiRequest('/api/products'),

  // Получить товар с историей
  getProduct: (id) => 
    apiRequest(`/api/products/${id}`),

  // Получить отзывы товара с пагинацией и фильтрами
  getProductReviews: (id, params = {}) => {
    const query = new URLSearchParams();
    Object.keys(params).forEach(key => {
      if (params[key] !== undefined && params[key] !== null) {
        query.append(key, params[key]);
      }
    });
    return apiRequest(`/api/products/${id}/reviews?${query.toString()}`);
  },

  // Удалить товар
  deleteProduct: (id) => 
    apiRequest(`/api/products/${id}`, { method: 'DELETE' }),

  // Включить/выключить отслеживание
  toggleTracking: (id, isTracking) => 
    apiRequest(`/api/products/${id}/tracking`, {
      method: 'PATCH',
      body: JSON.stringify({ is_tracking: isTracking }),
    }),

  // AI анализ
  analyzeProduct: (productId, startDate, endDate) => 
    apiRequest('/api/ai/analyze', {
      method: 'POST',
      body: JSON.stringify({ productId, startDate, endDate }),
    }),

  // Сохранить город
  saveCity: (cityCode) => 
    apiRequest('/api/preferences/city', {
      method: 'POST',
      body: JSON.stringify({ cityCode }),
    }),
};
