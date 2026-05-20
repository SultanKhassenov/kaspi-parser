import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { TrendingUp, Search, Bot, CalendarSync, History, ShieldCheck } from 'lucide-react';
import { api } from '../utils/api';
import ParsingSkeleton from '../components/product/ParsingSkeleton';

const REVIEW_LIMIT_OPTIONS = [
  { label: '300 отзывов (быстро ~2 мин)', value: 300 },
  { label: '500 отзывов (~4 мин)', value: 500 },
  { label: '1000 отзывов (~8 мин)', value: 1000 },
  { label: 'Все доступные', value: 9999 },
];

export function HomePage() {
  const [url, setUrl] = useState('');
  const [maxReviews, setMaxReviews] = useState(300);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!url.trim()) {
      setError('Введите URL товара или mock-идентификатор');
      return;
    }

    const isMockUrl = url.trim().toLowerCase().startsWith('mock-');

    if (!isMockUrl && !url.includes('kaspi.kz')) {
      setError('URL должен быть с kaspi.kz (или начинаться с mock- для тестирования)');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const data = await api.parseProduct(url.trim(), maxReviews);
      if (!data?.productId) {
        throw new Error('Не удалось получить ID товара');
      }
      navigate(`/product/${data.productId}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <div className="home-page">
        <h1>ReviewScan</h1>
        <p className="subtitle">
          Глубокий NLP-анализ отзывов с Kaspi.kz — выявление фейков, тональности и доверия к товару
        </p>

        <form onSubmit={handleSubmit} className="search-form">
          <div className="input-group">
            <input
              type="text"
              className="url-input"
              placeholder="https://kaspi.kz/shop/p/... или mock-samsung"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={loading}
            />
            <button 
              type="submit" 
              className="btn btn-primary"
              disabled={loading}
            >
              <Search size={16} style={{ marginRight: '8px', verticalAlign: 'middle' }} />
              {loading ? 'Анализ...' : 'Анализировать'}
            </button>
          </div>

          <div style={{ marginTop: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 500 }}>Глубина анализа:</span>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {REVIEW_LIMIT_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setMaxReviews(opt.value)}
                  disabled={loading}
                  style={{
                    padding: '0.3rem 0.75rem',
                    borderRadius: '999px',
                    border: '1px solid',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                    borderColor: maxReviews === opt.value ? '#6366f1' : '#e2e8f0',
                    background: maxReviews === opt.value ? 'linear-gradient(90deg,#6366f1,#a855f7)' : '#ffffff',
                    color: maxReviews === opt.value ? '#ffffff' : '#64748b',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {error && <div className="error-message">{error}</div>}
          <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '0.5rem' }}>
            Для демонстрации NLP-анализа введите: <strong>mock-samsung</strong> или <strong>mock-sony</strong>
          </div>
        </form>

        {loading && <ParsingSkeleton />}

        <div className="features">
          <div className="feature-card">
            <ShieldCheck size={50} style={{ marginRight: '8px', verticalAlign: 'middle' }} /><h3>Детектор фейков</h3>
            <p>ML-анализ аномалий: дубликаты, накрутки, несоответствия рейтинга</p>
          </div>
          <div className="feature-card">
            <Bot size={50} style={{ marginRight: '8px', verticalAlign: 'middle' }} /><h3>NLP-тональность</h3>
            <p>RoBERTa анализирует каждый отзыв по аспектам: доставка, качество, сервис</p>
          </div>
          <div className="feature-card">
            <CalendarSync size={50} style={{ marginRight: '8px', verticalAlign: 'middle' }} /><h3>Отслеживание цен</h3>
            <p>Автоматическое обновление истории цен и рейтингов каждый час</p>
          </div>
        </div>
      </div>
    </div>
  );
}

