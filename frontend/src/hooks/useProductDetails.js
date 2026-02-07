import { useEffect, useMemo, useState } from 'react';
import { api } from '../utils/api';

export function useProductDetails(productId) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mainImage, setMainImage] = useState(null);
  const [toast, setToast] = useState('');

  const product = data?.product || null;
  const snapshots = data?.snapshots || [];

  const galleryImages = useMemo(() => {
    if (Array.isArray(product?.images) && product.images.length) {
      return product.images;
    }
    if (product?.image_url) {
      return [product.image_url];
    }
    return [];
  }, [product?.images, product?.image_url]);

  useEffect(() => {
    if (!productId) return;
    const fetchProductDetails = async () => {
      try {
        const result = await api.getProduct(productId);
        setData(result);
      } catch (err) {
        console.error('Failed to fetch product:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchProductDetails();
  }, [productId]);

  useEffect(() => {
    if (galleryImages.length > 0) {
      setMainImage(galleryImages[0]);
    }
  }, [galleryImages]);

  const refreshProductDetails = async () => {
    if (!productId) return;
    try {
      const result = await api.getProduct(productId);
      setData(result);
    } catch (err) {
      console.error('Failed to fetch product:', err);
    } finally {
      setLoading(false);
    }
  };

  const toggleTracking = async () => {
    if (!product) return;
    try {
      await api.toggleTracking(product.id, !product.is_tracking);
      await refreshProductDetails();
      setToast(!product.is_tracking ? 'Товар добавлен в отслеживаемые' : 'Отслеживание отключено');
    } catch (err) {
      console.error('Failed to toggle tracking:', err);
      setToast('Не удалось изменить отслеживание');
    }
  };

  const latestSnapshot = snapshots[0] || null;
  const sellers = Array.isArray(product?.sellers) ? product.sellers.slice(0, 10) : [];
  const characteristics = Array.isArray(product?.characteristics) ? product.characteristics : [];

  return {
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
  };
}
