export default function ParsingSkeleton() {
  return (
    <div className="search-skeleton" aria-busy="true">
      <div className="search-skeleton-card">
        <div className="search-skeleton-media">
          <div className="skeleton search-skeleton-image" />
          <div className="skeleton-row">
            {Array(6).fill(0).map((_, idx) => (
              <div key={idx} className="skeleton skeleton-thumb" />
              ))}
          </div>
        </div>
        <div className="skeleton-stack">
          <div className='skeleton-header'>
            <div className="skeleton skeleton-title" />
            <div className="skeleton skeleton-button" />
          </div>
          <div className="skeleton-block">
            {Array(3).fill(0).map((_, idx) => (
              <div key={idx} className="skeleton skeleton-stats" />
              ))}
          </div> 
          <div className="skeleton-block skeleton-description">
            <div className="skeleton skeleton-line skeleton-w-sm" />
            <div className="skeleton skeleton-line skeleton-w-lg" />                                
            <div className="skeleton skeleton-line skeleton-w-lg" />                                
            <div className="skeleton skeleton-line skeleton-w-md" />
          </div>
        </div>
      </div>
    </div>
  );
}