import { useParams } from 'react-router-dom';
import { PriceChart } from '../components/PriceChart';
import { AIAnalysis } from '../components/AIAnalysis';
import { ProductMedia } from '../components/product/ProductMedia';
import { ProductStats } from '../components/product/ProductStats';
import { ProductTrackingButton } from '../components/product/ProductTrackingButton';
import { ProductToggleSection } from '../components/product/ProductToggleSection';
import { ProductSnapshotsTable } from '../components/product/ProductSnapshotsTable';
import { useProductDetails } from '../hooks/useProductDetails';

export function ProductDetailPage() {
  const { id } = useParams();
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

          <div className="ai-section">
            <div className="skeleton skeleton-title skeleton-w-40" />
            <div className="ai-skeleton-lines skeleton-stack">
              <div className="skeleton skeleton-line skeleton-w-90" />
              <div className="skeleton skeleton-line skeleton-w-80" />
              <div className="skeleton skeleton-line skeleton-w-70" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!data || !product) {
    return <div className="container">Товар не найден</div>;
  }

  return (
    <div className="container">
      {toast && (
        <div className="toast" onAnimationEnd={() => setToast('')}>
          {toast}
        </div>
      )}
      <div className="product-detail">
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
    </div>
  );
}
