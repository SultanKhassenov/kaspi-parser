export function ProductMedia({ title, mainImage, galleryImages, onSelectImage }) {
  return (
    <div className="product-media">
      {mainImage && (
        <img 
          src={mainImage} 
          alt={title}
          className="product-main-image"
        />
      )}
      {galleryImages.length > 1 && (
        <div className="product-gallery">
          {galleryImages.map((img, idx) => (
            <button
              key={`${img}-${idx}`}
              className={`gallery-thumb ${mainImage === img ? 'active' : ''}`}
              onClick={() => onSelectImage(img)}
            >
              <img src={img} alt={`${title} ${idx + 1}`} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
