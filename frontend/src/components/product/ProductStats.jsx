import { Star } from "lucide-react";

export function ProductStats({ latestSnapshot }) {
  if (!latestSnapshot) return null;

  return (
    <div className="product-stats">
      <div className="stat-card">
        <div className="main-stat-label">Цена</div>
        <div className="main-stat-value">
          {typeof latestSnapshot.price === 'number'
            ? `${latestSnapshot.price.toLocaleString('ru-KZ')} ₸`
            : '—'}
        </div>
      </div>
      {latestSnapshot.rating && (
        <div className="stat-card">
          <div className="main-stat-label">Рейтинг</div>
          <div className="main-stat-value"><Star fill="white" color="white"/> {latestSnapshot.rating}</div>
        </div>
      )}
      <div className="stat-card">
        <div className="main-stat-label">Продавцов</div>
        <div className="main-stat-value">{latestSnapshot.sellers_count}</div>
      </div>
    </div>
  );
}
