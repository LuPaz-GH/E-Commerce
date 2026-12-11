import { useRef } from 'react'
import { Link } from 'react-router-dom'
import ProductCard, { ProductCardSkeleton } from './ProductCard.jsx'

/** Fila de productos con desplazamiento horizontal y flechas. */
export default function ProductCarousel({ title, products, loading, moreLink }) {
  const track = useRef(null)
  const scroll = (dir) => track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.9, behavior: 'smooth' })

  if (!loading && (!products || products.length === 0)) return null

  return (
    <section className="shelf mb-5">
      <div className="d-flex align-items-center justify-content-between mb-3">
        <h2 className="shelf-title">{title}</h2>
        {moreLink && (
          <Link to={moreLink} className="shelf-more">
            Ver todo <i className="bi bi-arrow-right"></i>
          </Link>
        )}
      </div>
      <div className="shelf-wrap">
        <button type="button" className="shelf-arrow left" onClick={() => scroll(-1)} aria-label="Anteriores">
          <i className="bi bi-chevron-left"></i>
        </button>
        <div className="shelf-track" ref={track}>
          {loading
            ? Array.from({ length: 5 }, (_, i) => <div className="shelf-item" key={i}><ProductCardSkeleton /></div>)
            : products.map((p) => (
                <div className="shelf-item" key={p.id}>
                  <ProductCard product={p} />
                </div>
              ))}
        </div>
        <button type="button" className="shelf-arrow right" onClick={() => scroll(1)} aria-label="Siguientes">
          <i className="bi bi-chevron-right"></i>
        </button>
      </div>
    </section>
  )
}
