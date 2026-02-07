import { useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

export function PriceChart({ snapshots }) {
  const [metric, setMetric] = useState('all');

  if (!snapshots || snapshots.length === 0) {
    return <div className="chart-placeholder">Нет данных для графика</div>;
  }

  // Сортируем по времени (возрастающе)
  const sortedSnapshots = [...snapshots].sort(
    (a, b) => new Date(a.scraped_at) - new Date(b.scraped_at)
  );

  // Фильтруем данные: берем только каждый час
  let lastTime = null;
  const filteredData = sortedSnapshots.filter((snapshot) => {
    const currentTime = new Date(snapshot.scraped_at).getTime();
    if (lastTime === null) {
      lastTime = currentTime;
      return true;
    }
    const timeDiff = currentTime - lastTime;
    if (timeDiff >= 3500000) {
      lastTime = currentTime;
      return true;
    }
    return false;
  });

  const labels = filteredData.map((s) => 
    new Date(s.scraped_at).toLocaleString('ru-RU', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  );

  const prices = filteredData.map((s) => s.price);
  const ratings = filteredData.map((s) => s.rating || 0);
  const sellers = filteredData.map((s) => s.sellers_count || 0);

  const showPrice = metric === 'all' || metric === 'price';
  const showRating = metric === 'all' || metric === 'rating';
  const showSellers = metric === 'all' || metric === 'sellers';

  const datasets = [];
  if (showPrice) {
    datasets.push({
      label: 'Цена (₸)',
      data: prices,
      borderColor: 'rgb(99, 102, 241)',
      backgroundColor: 'rgba(99, 102, 241, 0.12)',
      yAxisID: 'y',
      tension: 0.4,
    });
  }
  if (showRating) {
    datasets.push({
      label: 'Рейтинг',
      data: ratings,
      borderColor: 'rgb(250, 204, 21)',
      backgroundColor: 'rgba(250, 204, 21, 0.12)',
      yAxisID: 'y1',
      tension: 0.4,
    });
  }
  if (showSellers) {
    datasets.push({
      label: 'Продавцов',
      data: sellers,
      borderColor: 'rgb(34, 197, 94)',
      backgroundColor: 'rgba(34, 197, 94, 0.12)',
      yAxisID: 'y2',
      tension: 0.4,
    });
  }

  const chartData = {
    labels,
    datasets,
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: 'index',
      intersect: false,
    },
    plugins: {
      legend: {
        position: 'top',
        labels: {
          color: '#334155',
        },
      },
      title: {
        display: true,
        text: 'История изменений',
        color: '#1f2937',
      },
    },
    scales: {
      x: {
        ticks: { color: '#64748b' },
        grid: { color: '#e5e7eb' },
      },
      y: {
        type: 'linear',
        display: showPrice,
        position: 'left',
        ticks: { color: '#64748b' },
        grid: { color: '#e5e7eb' },
        title: {
          display: showPrice,
          text: 'Цена (₸)',
          color: '#64748b',
        },
      },
      y1: {
        type: 'linear',
        display: showRating,
        position: 'right',
        ticks: { color: '#64748b' },
        grid: { display: false },
        title: {
          display: showRating,
          text: 'Рейтинг',
          color: '#64748b',
        },
        max: 5,
        min: 0,
      },
      y2: {
        type: 'linear',
        display: showSellers,
        position: 'right',
        ticks: { color: '#64748b' },
        grid: { display: false },
        title: {
          display: showSellers,
          text: 'Продавцов',
          color: '#64748b',
        },
      },
    },
  };

  return (
    <div className="chart-container">
      <div className="chart-controls">
        <button
          className={`chart-tab ${metric === 'all' ? 'active' : ''}`}
          onClick={() => setMetric('all')}
        >
          Все
        </button>
        <button
          className={`chart-tab ${metric === 'price' ? 'active' : ''}`}
          onClick={() => setMetric('price')}
        >
          Цена
        </button>
        <button
          className={`chart-tab ${metric === 'rating' ? 'active' : ''}`}
          onClick={() => setMetric('rating')}
        >
          Рейтинг
        </button>
        <button
          className={`chart-tab ${metric === 'sellers' ? 'active' : ''}`}
          onClick={() => setMetric('sellers')}
        >
          Продавцы
        </button>
      </div>
      <Line data={chartData} options={options} />
    </div>
  );
}
