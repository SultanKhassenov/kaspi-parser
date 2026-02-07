import { MapPin } from 'lucide-react';

export function CityButton({ cityName, onClick }) {
  return (
    <button className="city-btn" onClick={onClick}>
      <MapPin size={16} style={{ marginRight: '6px', verticalAlign: 'middle' }} />
      {cityName || 'Выберите город'}
    </button>
  );
}
