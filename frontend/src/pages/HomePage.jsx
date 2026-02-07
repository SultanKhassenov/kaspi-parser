import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { TrendingUp, Clock, Search, Bot, CalendarSync, History } from 'lucide-react';
import { api } from '../utils/api';
import ParsingSkeleton from '../components/product/ParsingSkeleton';

export function HomePage() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!url.trim()) {
      setError('Введите URL товара');
      return;
    }

    if (!url.includes('kaspi.kz')) {
      setError('URL должен быть с kaspi.kz');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const data = await api.parseProduct(url);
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
        <h1>Каспий продукт трекер</h1>
        <p className="subtitle">
          Введите ссылку на товар с Kaspi.kz для отслеживания изменения цен, рейтинга и количества продавцов
        </p>

        <form onSubmit={handleSubmit} className="search-form">
          <div className="input-group">
            <input
              type="text"
              className="url-input"
              placeholder="https://kaspi.kz/shop/p/..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={loading}
            />
            <button 
              type="submit" 
              className="btn btn-primary"
              disabled={loading}
            >
              <Search size={16} style={{ marginRight: '8px', verticalAlign: 'middl' }} />
              {loading ? 'Поиск...' : 'Найти'}
            </button>
          </div>
          {error && <div className="error-message">{error}</div>}
        </form>

        
          {loading && (
            <ParsingSkeleton />
          )}
        

        <div className="features">
          <div className="feature-card">
            <History size={50} style={{ marginRight: '8px', verticalAlign: 'middle' }} /><h3>История цен</h3>
            <p>Отслеживайте изменение цен во времени</p>
          </div>
          <div className="feature-card">
            <Bot size={50} style={{ marginRight: '8px', verticalAlign: 'middle' }} /><h3>AI анализ</h3>
            <p>Умные рекомендации на основе данных</p>
          </div>
          <div className="feature-card">
            <CalendarSync size={50} style={{ marginRight: '8px', verticalAlign: 'middle' }} /><h3>Автосбор</h3>
            <p>Автоматическое обновление каждый час</p>
          </div>
        </div>
      </div>
    </div>
  );
}
