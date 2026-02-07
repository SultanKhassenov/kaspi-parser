import { useState } from 'react';
import { api } from '../utils/api';

export function AIAnalysis({ productId, snapshots }) {
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const today = new Date();
  const weekAgo = new Date();
  weekAgo.setDate(today.getDate() - 7);
  const [startDate, setStartDate] = useState(weekAgo.toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(today.toISOString().slice(0, 10));

  const generateAnalysis = async () => {
    setLoading(true);
    setError('');

    try {
      const data = await api.analyzeProduct(productId, startDate, endDate);
      setAnalysis(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Рендер markdown-подобного текста с bullet points
  const renderAnalysisText = (text) => {
    if (!text) return null;

    const lines = text.split('\n');
    return lines.map((line, index) => {
      // Заголовки с ** **
      if (line.includes('**')) {
        const parts = line.split('**');
        return (
          <div key={index} className="analysis-line">
            {parts.map((part, i) => 
              i % 2 === 1 ? <strong key={i}>{part}</strong> : part
            )}
          </div>
        );
      }
      
      // Bullet points
      if (line.startsWith('•') || line.startsWith('-')) {
        return <div key={index} className="analysis-bullet">{line}</div>;
      }
      
      // Обычный текст
      if (line.trim()) {
        return <div key={index} className="analysis-line">{line}</div>;
      }
      
      return <br key={index} />;
    });
  };

  if (!snapshots || snapshots.length < 2) {
    return (
      <div className="ai-section">
        <p className="info-message">
          Недостаточно данных для анализа. Нужно минимум 2 снимка.
        </p>
      </div>
    );
  }

  return (
    <div className="ai-section">
      <div className="ai-header">
        <h2>AI Анализ</h2>
        <div className="ai-controls">
          <label className="time-field">
            <span>С</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </label>
          <label className="time-field">
            <span>До</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </label>
          <button
            className="btn btn-primary"
            onClick={generateAnalysis}
            disabled={loading}
          >
            {loading ? 'Анализ...' : analysis ? 'Обновить анализ' : 'Получить анализ'}
          </button>
        </div>
      </div>

      {error && <div className="error-message">{error}</div>}

      {loading && (
        <div className="ai-result" aria-busy="true">
          <div className="analysis-stats">
           {Array(4).fill(0).map((_, idx) => (
              <div key={idx} className="skeleton-stat-item">
              <div className="skeleton skeleton-line skeleton-w-xs" />
                <div className="skeleton analysis-skeleton-stats skeleton-w-sm" />
              </div>
            ))}
          </div>

          <div className="analysis-text ai-skeleton-lines skeleton-stack">
            <div className="skeleton skeleton-line-thick skeleton-w-md" />
            <div className="skeleton skeleton-line-thick skeleton-w-lg" />
            <div className="skeleton skeleton-line-thick skeleton-w-md" />
            <div className="skeleton skeleton-line-thick skeleton-w-sm" />
          </div>
        </div>
      )}
      

      {!loading && analysis && (
        <div className="ai-result">
          {analysis.stats && (
            <div className="analysis-stats">
              <div className="stat-item">
                <span className="stat-label">Средняя цена:</span>
                <span className="stat-value">
                  {typeof analysis.stats.avgPrice === 'number'
                    ? `${analysis.stats.avgPrice.toLocaleString('ru-KZ')} ₸`
                    : '—'}
                </span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Мин:</span>
                <span className="stat-value">
                  {typeof analysis.stats.minPrice === 'number'
                    ? `${analysis.stats.minPrice.toLocaleString('ru-KZ')} ₸`
                    : '—'}
                </span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Макс:</span>
                <span className="stat-value">
                  {typeof analysis.stats.maxPrice === 'number'
                    ? `${analysis.stats.maxPrice.toLocaleString('ru-KZ')} ₸`
                    : '—'}
                </span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Изменение:</span>
                <span className={`stat-value ${analysis.stats.priceChange > 0 ? 'positive' : 'negative'}`}>
                  {analysis.stats.priceChange > 0 ? '+' : ''}{analysis.stats.priceChange.toFixed(2)}%
                </span>
              </div>
            </div>
          )}

          <div className="analysis-text">
            {renderAnalysisText(analysis.analysis)}
          </div>

          {analysis.snapshotsCount !== undefined && (
            <div className="analysis-meta">
              <small>Снимков проанализировано: {analysis.snapshotsCount}</small>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
