import { useState, useMemo, useEffect } from 'react';
import { Doughnut, Bar } from 'react-chartjs-2';
import { 
  Chart as ChartJS, 
  ArcElement, 
  Tooltip, 
  Legend, 
  CategoryScale, 
  LinearScale, 
  BarElement, 
  Title 
} from 'chart.js';
import { 
  ShieldCheck, 
  ShieldAlert, 
  AlertTriangle, 
  Search, 
  Filter, 
  Sparkles,
  RefreshCw,
  FileText
} from 'lucide-react';
import { api } from '../utils/api';

// Register Chart.js components
ChartJS.register(
  ArcElement, 
  Tooltip, 
  Legend, 
  CategoryScale, 
  LinearScale, 
  BarElement, 
  Title
);

export function ReviewAnalysis({ analysis, productId }) {
  if (!analysis) {
    return (
      <div className="info-message">
        Отзывы для данного товара еще не собирались. Нажмите «Парсить» для запуска глубокого NLP-анализа.
      </div>
    );
  }

  const {
    total_reviews = 0,
    sentiment_summary = { positive: 0, neutral: 0, negative: 0 },
    aspects = {},
    anomalies = { duplicate_text: [], rating_mismatch: [], too_short: [] }
  } = analysis;

  // React state for search and filters
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('all'); // 'all', 'genuine', 'anomalous'
  const [sentimentFilter, setSentimentFilter] = useState('all'); // 'all', 'positive', 'neutral', 'negative'
  const [selectedAnomalyType, setSelectedAnomalyType] = useState('all'); // 'all', 'duplicate', 'mismatch', 'short'

  // Pagination states
  const [reviewsList, setReviewsList] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalFilteredReviews, setTotalFilteredReviews] = useState(0);
  const [reviewsLoading, setReviewsLoading] = useState(false);

  // Fetch paginated & filtered reviews from backend with 300ms debounce
  useEffect(() => {
    if (!productId) return;

    const delayDebounce = setTimeout(() => {
      const fetchReviews = async () => {
        setReviewsLoading(true);
        try {
          const res = await api.getProductReviews(productId, {
            page: currentPage,
            limit: 10,
            search: searchTerm,
            sentiment: sentimentFilter,
            anomaly: selectedAnomalyType,
            tab: activeTab
          });
          setReviewsList(res.reviews || []);
          setTotalFilteredReviews(res.totalCount || 0);
          setTotalPages(res.totalPages || 1);
        } catch (err) {
          console.error("Failed to load reviews:", err);
        } finally {
          setReviewsLoading(false);
        }
      };
      fetchReviews();
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [productId, currentPage, searchTerm, sentimentFilter, selectedAnomalyType, activeTab]);

  // Reset pagination on filter change
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSelectedAnomalyType('all');
    setCurrentPage(1);
  };

  const handleAnomalyFilterChange = (type) => {
    setSelectedAnomalyType(type);
    setCurrentPage(1);
  };

  const handleSentimentFilterChange = (sentiment) => {
    setSentimentFilter(sentiment);
    setCurrentPage(1);
  };

  const handleSearchChange = (val) => {
    setSearchTerm(val);
    setCurrentPage(1);
  };

  // Calculate Trust Score dynamically (covers 100% of reviews)
  const trustScore = useMemo(() => {
    if (total_reviews === 0) return 100;
    
    // Base trust starts from the ratio of positive reviews
    const posRatio = (sentiment_summary.positive / total_reviews) * 100;
    
    // Calculate total unique anomalous reviews count
    const uniqueAnomalies = new Set([
      ...anomalies.duplicate_text,
      ...anomalies.rating_mismatch,
      ...anomalies.too_short
    ]);
    
    const anomalyRatio = (uniqueAnomalies.size / total_reviews) * 100;
    
    // Penalize score for anomalies
    let score = Math.round(posRatio - anomalyRatio * 1.5);
    
    // Clamp score between 0 and 100
    return Math.max(0, Math.min(100, score));
  }, [total_reviews, sentiment_summary, anomalies]);

  // Prepare Doughnut Chart Data
  const doughnutData = {
    labels: ['Положительные', 'Нейтральные', 'Отрицательные'],
    datasets: [
      {
        data: [
          sentiment_summary.positive || 0,
          sentiment_summary.neutral || 0,
          sentiment_summary.negative || 0
        ],
        backgroundColor: [
          'rgba(34, 197, 94, 0.85)', // HSL Green
          'rgba(148, 163, 184, 0.85)', // Sleek slate
          'rgba(239, 68, 68, 0.85)'  // Vibrant red
        ],
        borderColor: [
          '#22c55e',
          '#94a3b8',
          '#ef4444'
        ],
        borderWidth: 1.5,
      }
    ]
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          boxWidth: 12,
          font: { family: 'inherit', size: 12 }
        }
      }
    }
  };

  // Prepare Aspects Bar Chart Data
  const aspectKeys = ['delivery', 'quality', 'price', 'service'];
  const aspectLabels = {
    delivery: 'Доставка',
    quality: 'Качество',
    price: 'Цена',
    service: 'Сервис'
  };

  const barData = {
    labels: aspectKeys.map(key => aspectLabels[key]),
    datasets: [
      {
        label: 'Положительные',
        data: aspectKeys.map(key => aspects[key]?.positive || 0),
        backgroundColor: 'rgba(34, 197, 94, 0.7)',
        borderColor: '#22c55e',
        borderWidth: 1
      },
      {
        label: 'Нейтральные',
        data: aspectKeys.map(key => aspects[key]?.neutral || 0),
        backgroundColor: 'rgba(148, 163, 184, 0.7)',
        borderColor: '#94a3b8',
        borderWidth: 1
      },
      {
        label: 'Отрицательные',
        data: aspectKeys.map(key => aspects[key]?.negative || 0),
        backgroundColor: 'rgba(239, 68, 68, 0.7)',
        borderColor: '#ef4444',
        borderWidth: 1
      }
    ]
  };

  const barOptions = {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: 'y', // Horizontal bars
    scales: {
      x: {
        stacked: true,
        grid: { color: '#f1f5f9' }
      },
      y: {
        stacked: true,
        grid: { display: false }
      }
    },
    plugins: {
      legend: {
        position: 'bottom',
        labels: { boxWidth: 12 }
      }
    }
  };

  const renderStars = (rating) => {
    return (
      <div className="review-stars-row">
        {[1, 2, 3, 4, 5].map((star) => (
          <span 
            key={star} 
            className={`review-star-el ${star <= rating ? 'active' : ''}`}
          >
            ★
          </span>
        ))}
      </div>
    );
  };

  // Calculate distinct anomalous count
  const totalAnomalousCount = new Set([
    ...anomalies.duplicate_text,
    ...anomalies.rating_mismatch,
    ...anomalies.too_short
  ]).size;

  return (
    <div className="reviews-dashboard-section">
      <div className="dashboard-grid">
        
        {/* Left Side: Trust & Stats Cards */}
        <div className="trust-card-wrapper">
          
          {/* Main Trust Card */}
          <div className={`trust-indicator-card ${trustScore >= 70 ? 'trust-high' : trustScore >= 45 ? 'trust-medium' : 'trust-low'}`}>
            <div className="trust-icon-container">
              {trustScore >= 50 ? <ShieldCheck size={36} /> : <ShieldAlert size={36} />}
            </div>
            <div className="trust-score-details">
              <span className="trust-label">Индекс Доверия Отзывам</span>
              <div className="trust-score-flex">
                <span className="trust-score-number">{trustScore}%</span>
                <span className="trust-score-badge">
                  {trustScore >= 70 ? 'Высокое доверие' : trustScore >= 45 ? 'Умеренное качество' : 'Высокий риск фейков'}
                </span>
              </div>
              <p className="trust-explanation">
                {trustScore >= 70 
                  ? 'Отзывы о товаре выглядят естественными и надежными. Аномалий обнаружено крайне мало.'
                  : trustScore >= 45
                  ? 'Обнаружены некоторые подозрительные отзывы (дубликаты или накрутка). Покупайте с осторожностью.'
                  : 'Критическое количество аномалий! Высокая вероятность накрутки или заказного спама.'}
              </p>
            </div>
          </div>

          {/* Anomalies Stats Grid */}
          <div className="anomalies-stats-card">
            <h3>Выявленные Аномалии (ML-детекция)</h3>
            <div className="anomalies-grid">
              
              <div 
                className={`anomaly-item-card ${anomalies.duplicate_text.length > 0 ? 'alert' : 'clean'}`}
                onClick={() => handleTabChange('anomalous')}
              >
                <div className="anomaly-icon-box">
                  <RefreshCw size={20} />
                </div>
                <div className="anomaly-text-box">
                  <span className="anomaly-count">{anomalies.duplicate_text.length}</span>
                  <span className="anomaly-title">Дубликаты отзывов</span>
                </div>
              </div>

              <div 
                className={`anomaly-item-card ${anomalies.rating_mismatch.length > 0 ? 'alert' : 'clean'}`}
                onClick={() => {
                  handleTabChange('anomalous');
                  handleAnomalyFilterChange('mismatch');
                }}
              >
                <div className="anomaly-icon-box">
                  <AlertTriangle size={20} />
                </div>
                <div className="anomaly-text-box">
                  <span className="anomaly-count">{anomalies.rating_mismatch.length}</span>
                  <span className="anomaly-title">Несовпадение оценки</span>
                </div>
              </div>

              <div 
                className={`anomaly-item-card ${anomalies.too_short.length > 0 ? 'alert' : 'clean'}`}
                onClick={() => {
                  handleTabChange('anomalous');
                  handleAnomalyFilterChange('short');
                }}
              >
                <div className="anomaly-icon-box">
                  <FileText size={20} />
                </div>
                <div className="anomaly-text-box">
                  <span className="anomaly-count">{anomalies.too_short.length}</span>
                  <span className="anomaly-title">Слишком кратко</span>
                </div>
              </div>

            </div>
          </div>

        </div>

        {/* Right Side: Charts Block */}
        <div className="charts-card-wrapper">
          <div className="chart-item-block">
            <h3>Распределение тональности (RoBERTa Tiny2)</h3>
            <div className="chart-box doughnut">
              <Doughnut data={doughnutData} options={doughnutOptions} />
            </div>
          </div>

          <div className="chart-item-block">
            <h3>Анализ аспектов (Delivery / Quality / Price)</h3>
            <div className="chart-box bar">
              <Bar data={barData} options={barOptions} />
            </div>
          </div>
        </div>

      </div>

      {/* Interactive Reviews List Filter Console */}
      <div className="reviews-list-console">
        
        <div className="console-header">
          <div className="console-tabs">
            <button 
              className={`console-tab ${activeTab === 'all' ? 'active' : ''}`}
              onClick={() => handleTabChange('all')}
            >
              Все отзывы ({total_reviews})
            </button>
            <button 
              className={`console-tab ${activeTab === 'genuine' ? 'active' : ''}`}
              onClick={() => handleTabChange('genuine')}
            >
              Подлинные ({total_reviews - totalAnomalousCount})
            </button>
            <button 
              className={`console-tab ${activeTab === 'anomalous' ? 'active' : ''}`}
              onClick={() => handleTabChange('anomalous')}
            >
              Подозрительные ({totalAnomalousCount})
            </button>
          </div>

          <div className="console-search-box">
            <Search size={16} />
            <input 
              type="text" 
              placeholder="Поиск по автору или ключевому слову..." 
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
            />
          </div>
        </div>

        {/* Sub-Filters for Anomaly tab */}
        {activeTab === 'anomalous' && (
          <div className="console-sub-bar animate-fade-in">
            <span className="filter-label"><Filter size={14} /> Фильтр аномалий:</span>
            <div className="filter-buttons">
              <button 
                className={`sub-filter-btn ${selectedAnomalyType === 'all' ? 'active' : ''}`}
                onClick={() => handleAnomalyFilterChange('all')}
              >
                Все типы
              </button>
              <button 
                className={`sub-filter-btn ${selectedAnomalyType === 'duplicate' ? 'active' : ''}`}
                onClick={() => handleAnomalyFilterChange('duplicate')}
              >
                Дубликаты ({anomalies.duplicate_text.length})
              </button>
              <button 
                className={`sub-filter-btn ${selectedAnomalyType === 'mismatch' ? 'active' : ''}`}
                onClick={() => handleAnomalyFilterChange('mismatch')}
              >
                Несоответствие оценки ({anomalies.rating_mismatch.length})
              </button>
              <button 
                className={`sub-filter-btn ${selectedAnomalyType === 'short' ? 'active' : ''}`}
                onClick={() => handleAnomalyFilterChange('short')}
              >
                Очень краткие ({anomalies.too_short.length})
              </button>
            </div>
          </div>
        )}

        {/* Sentiment Filter Console */}
        <div className="console-sentiment-bar">
          <span className="filter-label"><Sparkles size={14} /> Тональность:</span>
          <div className="filter-buttons">
            <button 
              className={`sentiment-btn ${sentimentFilter === 'all' ? 'active' : ''}`}
              onClick={() => handleSentimentFilterChange('all')}
            >
              Все
            </button>
            <button 
              className={`sentiment-btn pos ${sentimentFilter === 'positive' ? 'active' : ''}`}
              onClick={() => handleSentimentFilterChange('positive')}
            >
              Положительные
            </button>
            <button 
              className={`sentiment-btn neu ${sentimentFilter === 'neutral' ? 'active' : ''}`}
              onClick={() => handleSentimentFilterChange('neutral')}
            >
              Нейтральные
            </button>
            <button 
              className={`sentiment-btn neg ${sentimentFilter === 'negative' ? 'active' : ''}`}
              onClick={() => handleSentimentFilterChange('negative')}
            >
              Отрицательные
            </button>
          </div>
        </div>

        {/* Reviews Cards List Container */}
        <div className="reviews-cards-list-wrapper">
          {reviewsLoading ? (
            <div className="reviews-loading-spinner">
              <div className="spinner-icon" />
              <span>Загрузка отзывов...</span>
            </div>
          ) : reviewsList.length === 0 ? (
            <div className="empty-results-box">
              Отзывов, удовлетворяющих заданным критериям фильтрации, не найдено.
            </div>
          ) : (
            reviewsList.map((r, index) => {
              const isShort = r.flags && r.flags.includes('too_short');
              const isMismatch = r.flags && r.flags.includes('rating_mismatch');
              const isDuplicate = r.flags && r.flags.includes('duplicate_text');
              const isAnyAnomaly = r.flags && r.flags.length > 0;

              return (
                <div 
                  key={index} 
                  className={`review-card-item ${isAnyAnomaly ? 'suspicious' : 'clean'}`}
                >
                  <div className="review-card-header">
                    <div className="review-author-meta">
                      <span className="review-author-name">{r.author}</span>
                      <span className="review-date-stamp">{r.date}</span>
                    </div>
                    <div className="review-ratings-row">
                      {renderStars(r.rating)}
                      <span className={`sentiment-badge ${r.sentiment}`}>
                        {r.sentiment === 'positive' && 'Положительный'}
                        {r.sentiment === 'neutral' && 'Нейтральный'}
                        {r.sentiment === 'negative' && 'Отрицательный'}
                      </span>
                    </div>
                  </div>

                  {/* Anomaly Warning Badges */}
                  {isAnyAnomaly && (
                    <div className="review-anomaly-badges-row">
                      {isDuplicate && (
                        <span className="anomaly-pill duplicate">
                          <RefreshCw size={12} /> Подозрение на дубликат (накрутка)
                        </span>
                      )}
                      {isMismatch && (
                        <span className="anomaly-pill mismatch">
                          <AlertTriangle size={12} /> Несоответствие оценки тональности
                        </span>
                      )}
                      {isShort && (
                        <span className="anomaly-pill short">
                          <FileText size={12} /> Аномально короткий отзыв
                        </span>
                      )}
                    </div>
                  )}

                  <div className="review-card-body">
                    <p>{r.text}</p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Pagination Bar */}
        {!reviewsLoading && totalPages > 1 && (
          <div className="reviews-pagination-bar">
            <button 
              className="pagination-arrow-btn"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
            >
              &larr; Назад
            </button>
            
            <div className="pagination-pages-list">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                <button
                  key={page}
                  className={`pagination-page-btn ${currentPage === page ? 'active' : ''}`}
                  onClick={() => setCurrentPage(page)}
                >
                  {page}
                </button>
              ))}
            </div>
            
            <button 
              className="pagination-arrow-btn"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
            >
              Вперед &rarr;
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
