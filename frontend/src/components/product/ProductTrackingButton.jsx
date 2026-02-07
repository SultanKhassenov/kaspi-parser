import { Bell } from 'lucide-react';

export function ProductTrackingButton({ isTracking, onToggle }) {
  return (
    <div className="tracking-row">
      <button
        className={`btn-icon ${isTracking ? 'active' : ''}`}
        onClick={onToggle}
        title={isTracking ? 'Отключить отслеживание' : 'Включить отслеживание'}
      >
        <Bell size={20} />        
      </button>
    </div>
  );
}
