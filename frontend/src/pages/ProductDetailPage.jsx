import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { PriceChart } from '../components/PriceChart';
import { AIAnalysis } from '../components/AIAnalysis';
import { ProductMedia } from '../components/product/ProductMedia';
import { ProductStats } from '../components/product/ProductStats';
import { ProductTrackingButton } from '../components/product/ProductTrackingButton';
import { ProductToggleSection } from '../components/product/ProductToggleSection';
import { ProductSnapshotsTable } from '../components/product/ProductSnapshotsTable';
import { ReviewAnalysis } from '../components/ReviewAnalysis';
import { useProductDetails } from '../hooks/useProductDetails';
import { MessageSquare, TrendingUp } from 'lucide-react';

export function ProductDetailPage() {
  const { id } = useParams();
  const [currentTab, setCurrentTab] = useState('reviews'); // 'reviews' | 'tracking'
  const {
    data,
    loading,
    toast,
    setToast,
    product,
    snapshots,
    galleryImages,
    mainImage,
    setMainImage,
    toggleTracking,
    latestSnapshot,
    sellers,
    characteristics,
  } = useProductDetails(id);

  if (!id) {
    return <div className="container">Неверный ID товара</div>;
  }

  if (loading) {
    return (
      <div className="container">
        <div className="product-detail" aria-busy="true">
          <div className="product-header">
            <div className="product-media">
              <div className="skeleton skeleton-image" />
              <div className="product-gallery">
                <div className="skeleton skeleton-thumb" />
                <div className="skeleton skeleton-thumb" />
                <div className="skeleton skeleton-thumb" />
                <div className="skeleton skeleton-thumb" />
              </div>
            </div>

            <div className="product-details">
              <div className="product-detail-header">
                <div className="skeleton skeleton-title skeleton-w-80" />
                <div className="skeleton skeleton-button" />
              </div>

              <div className="product-stats">
                <div className="stat-card">
                  <div className="skeleton skeleton-line skeleton-w-70" />
                  <div className="skeleton skeleton-line skeleton-w-50" />
                </div>
                <div className="stat-card">
                  <div className="skeleton skeleton-line skeleton-w-60" />
                  <div className="skeleton skeleton-line skeleton-w-40" />
                </div>
                <div className="stat-card">
                  <div className="skeleton skeleton-line skeleton-w-60" />
                  <div className="skeleton skeleton-line skeleton-w-50" />
                </div>
              </div>

              <div className="product-description">
                <div className="skeleton skeleton-line skeleton-w-60" />
                <div className="skeleton skeleton-line skeleton-w-90" />
                <div className="skeleton skeleton-line skeleton-w-80" />
              </div>
            </div>
          </div>

          <div className="chart-section">
            <div className="skeleton skeleton-chart" />
          </div>
        </div>
      </div>
    );
  }

  if (!data || !product) {
    return <div className="container">Товар не найден</div>;
  }

  const aiAnalysis = data.aiAnalysis || null;

  return (
    <div className="container">
      {toast && (
        <div className="toast" onAnimationEnd={() => setToast('')}>
          {toast}
        </div>
      )}
      <div className="product-detail">
        
        {/* Product Basic Header Section */}
        <div className="product-header">
          <ProductMedia
            title={product.title}
            mainImage={mainImage}
            galleryImages={galleryImages}
            onSelectImage={setMainImage}
          />

          <div className="product-details">
            <div className='product-detail-header'>
              <h1>{product.title}</h1>

              <ProductTrackingButton
                isTracking={product.is_tracking}
                onToggle={toggleTracking}
              />
            </div>

            <ProductStats latestSnapshot={latestSnapshot} />

            {product.description && (
              <div className="product-description">
                <h3>Описание</h3>
                <p>{product.description}</p>
              </div>
            )}
          </div>
        </div>

        {/* Global Page Tabs System: Reviews priority, Price secondary */}
        <div className="global-page-tabs">
          <button 
            className={`global-tab-btn ${currentTab === 'reviews' ? 'active' : ''}`}
            onClick={() => setCurrentTab('reviews')}
          >
            <MessageSquare size={18} /> NLP-анализ отзывов
          </button>
          <button 
            className={`global-tab-btn ${currentTab === 'tracking' ? 'active' : ''}`}
            onClick={() => setCurrentTab('tracking')}
          >
            <TrendingUp size={18} /> Цены и характеристики
          </button>
        </div>

        {/* Tab 1 Content: Reviews Analysis (Top Priority) */}
        {currentTab === 'reviews' && (
          <div className="tab-pane-content animate-fade-in">
            <ReviewAnalysis analysis={aiAnalysis} productId={id} />
          </div>
        )}

        {/* Tab 2 Content: Price Tracking and specs (Collapsed by default) */}
        {currentTab === 'tracking' && (
          <div className="tab-pane-content animate-fade-in">
            {snapshots.length > 1 && (
              <div className="chart-section">
                <PriceChart snapshots={snapshots} />
              </div>
            )}

            <AIAnalysis productId={id} snapshots={snapshots} />

            <ProductToggleSection
              sellers={sellers}
              characteristics={characteristics}
            />

            <ProductSnapshotsTable snapshots={snapshots} />
          </div>
        )}

      </div>
    </div>
  );
}
