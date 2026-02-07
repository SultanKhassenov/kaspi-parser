import { Link } from 'react-router-dom';
import { useCitySelection } from '../hooks/useCitySelection';
import { HeaderNav } from './header/HeaderNav';
import { CityButton } from './header/CityButton';
import { CityModal } from './header/CityModal';

export function Header() {
  const {
    cities,
    selectedCity,
    isCityModalOpen,
    openCityModal,
    closeCityModal,
    handleCityChange,
  } = useCitySelection();

  return (
    <header className="header">
      <div className="header-content">
        <Link to="/" className="logo">
          Kaspi Product Tracker
        </Link>
        
        <div className="nav-right">
          <HeaderNav />

          <div className="city-selector">
            <CityButton cityName={selectedCity?.name} onClick={openCityModal} />
          </div>
        </div>
      </div>

      <CityModal
        isOpen={isCityModalOpen}
        cities={cities}
        selectedCity={selectedCity}
        onClose={closeCityModal}
        onSelect={handleCityChange}
      />
    </header>
  );
}
