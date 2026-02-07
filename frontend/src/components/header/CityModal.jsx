import { X } from 'lucide-react';

export function CityModal({ isOpen, cities, selectedCity, onClose, onSelect }) {
  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">Выберите город</h3>
          <button className="modal-close" onClick={onClose}>
            <X />
          </button>
        </div>
        <div className="modal-content">
          <div className="city-modal-list">
            {cities.map((city) => (
              <button
                key={city.id}
                className={`city-modal-item ${selectedCity?.id === city.id ? 'active' : ''}`}
                onClick={() => onSelect(city)}
              >
                {city.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
