import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Star, Trash2 } from 'lucide-react';
import { formatRelativeTime } from '../utils/dateFormatter';
import { api } from '../utils/api';

export function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    try {
      const data = await api.getProducts();
      setProducts(data);
    } catch (err) {
      console.error('Failed to fetch products:', err);
    } finally {
      setLoading(false);
    }
  };

  const toggleTracking = async (productId, currentStatus) => {
    try {
      await api.toggleTracking(productId, !currentStatus);
      fetchProducts();
      setToast(!currentStatus ? 'Товар добавлен в отслеживаемые' : 'Отслеживание отключено');
    } catch (err) {
      console.error('Failed to toggle tracking:', err);
      setToast('Не удалось изменить отслеживание');
    }
  };

  const deleteProduct = async (productId) => {
    if (!confirm('Удалить товар?')) return;
    
    try {
      await api.deleteProduct(productId);
      fetchProducts();
    } catch (err) {
      console.error('Failed to delete product:', err);
    }
  };

  if (loading) {
    return <div className="container">Загрузка...</div>;
  }

  return (
    <div className="container">
      {toast && (
        <div className="toast" onAnimationEnd={() => setToast('')}>
          {toast}
        </div>
      )}
      <div className="products-page">
        <h1>Отслеживаемые товары</h1>
        
        {products.length === 0 ? (
          <div className="empty-state">
            <p>Нет товаров. <Link to="/">Добавьте первый товар</Link></p>
          </div>
        ) : (
          <div className="products-grid">
            {products.map((product) => (
              <div key={product.id} className="product-card">
                <Link to={`/product/${product.id}`}>
                  {product.image_url && (
                    <img 
                      src={product.image_url} 
                      alt={product.title}
                      className="product-image"
                    />
                  )}
                  <h3 className="product-title">{product.title}</h3>
                  
                  {product.lastSnapshot && (
                    <div className="product-info">
                      <div className="price">
                        {typeof product.lastSnapshot.price === 'number'
                          ? `${product.lastSnapshot.price.toLocaleString('ru-KZ')} ₸`
                          : '—'}
                      </div>
                      {product.lastSnapshot.rating && (
                        <div className="rating">
                          <Star size={14} style={{ marginRight: '6px', verticalAlign: 'middle' }} />
                          {product.lastSnapshot.rating}
                        </div>
                      )}
                      <div className="meta">
                        {formatRelativeTime(product.lastSnapshot.scraped_at)}
                      </div>
                    </div>
                  )}
                </Link>
                
                <div className="product-actions">
                  <button
                    className={`btn-icon ${product.is_tracking ? 'active' : ''}`}
                    onClick={() => toggleTracking(product.id, product.is_tracking)}
                    title={product.is_tracking ? 'Отключить отслеживание' : 'Включить отслеживание'}
                  >
                    <Bell size={20} />
                  </button>
                  <button
                    className="btn-icon btn-delete"
                    onClick={() => deleteProduct(product.id)}
                    title="Удалить товар"
                  >
                    <Trash2 size={24} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
