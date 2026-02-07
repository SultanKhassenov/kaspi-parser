export function ProductSnapshotsTable({ snapshots }) {
  return (
    <div className="snapshots-section">
      <h2>История изменений</h2>
      <div className="snapshots-table">
        <table>
          <thead>
            <tr>
              <th>Дата</th>
              <th>Цена</th>
              <th>Рейтинг</th>
              <th>Продавцов</th>
            </tr>
          </thead>
          <tbody>
            {snapshots.map((snapshot) => (
              <tr key={snapshot.id}>
                <td>{new Date(snapshot.scraped_at).toLocaleString('ru-RU')}</td>
                <td>
                  {typeof snapshot.price === 'number'
                    ? `${snapshot.price.toLocaleString('ru-KZ')} ₸`
                    : '—'}
                </td>
                <td>{snapshot.rating || '—'}</td>
                <td>{snapshot.sellers_count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
