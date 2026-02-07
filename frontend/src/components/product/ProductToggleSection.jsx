import { useState } from 'react';

export function ProductToggleSection({ sellers, characteristics }) {
  const [activeSection, setActiveSection] = useState('sellers');

  return (
    <div className="toggle-section">
      <div className="toggle-buttons">
        <button
          className={`toggle-btn ${activeSection === 'sellers' ? 'active' : ''}`}
          onClick={() => setActiveSection('sellers')}
        >
          Продавцы
        </button>
        <button
          className={`toggle-btn ${activeSection === 'characteristics' ? 'active' : ''}`}
          onClick={() => setActiveSection('characteristics')}
        >
          Характеристики
        </button>
        <div className={`toggle-slider ${activeSection}`} />
      </div>

      <div className={`section-content ${activeSection === 'sellers' ? 'active' : ''}`}>
        {sellers.length === 0 ? (
          <div className="info-message">Нет данных о продавцах</div>
        ) : (
          <div className="sellers-list">
            {sellers.map((seller, idx) => (
              <div key={`${seller.name}-${idx}`} className="seller-card">
                <div className="seller-name">{seller.name}</div>
                <div className="seller-meta">
                  <span>{seller.price?.toLocaleString('ru-KZ')} ₸</span>
                  {seller.reviewsCount ? <span>Отзывов: {seller.reviewsCount}</span> : null}
                  {seller.installment ? <span>{seller.installment}</span> : null}
                  {seller.delivery ? <span>{seller.delivery}</span> : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={`section-content ${activeSection === 'characteristics' ? 'active' : ''}`}>
        {characteristics.length === 0 ? (
          <div className="info-message">Нет данных о характеристиках</div>
        ) : (
          <div className="characteristics-list">
            {characteristics.map((item, idx) => (
              <div key={`${item.name}-${idx}`} className="characteristic-row">
                <span className="characteristic-name">{item.name}</span>
                <span className="characteristic-value">{item.value}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
