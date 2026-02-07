import { useEffect, useState } from 'react';
import { api } from '../utils/api';
import { CITIES } from '../components/header/cities';

export function useCitySelection() {
  const [selectedCity, setSelectedCity] = useState(null);
  const [isCityModalOpen, setIsCityModalOpen] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('selectedCity');
    if (saved) {
      setSelectedCity(JSON.parse(saved));
    } else {
      setSelectedCity(CITIES[0]);
      setIsCityModalOpen(true);
      api.saveCity(CITIES[0].code).catch(console.error);
    }
  }, []);

  const handleCityChange = (city) => {
    setSelectedCity(city);
    localStorage.setItem('selectedCity', JSON.stringify(city));
    setIsCityModalOpen(false);
    api.saveCity(city.code).catch(console.error);
  };

  return {
    cities: CITIES,
    selectedCity,
    isCityModalOpen,
    openCityModal: () => setIsCityModalOpen(true),
    closeCityModal: () => setIsCityModalOpen(false),
    handleCityChange,
  };
}
