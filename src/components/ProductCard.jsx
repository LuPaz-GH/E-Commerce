import { Link } from 'react-router-dom'
import { productImage } from '../lib/format.js'
import { discountPercent } from '../lib/pricing.js'
import PriceBlock from './PriceBlock.jsx'
import Stars from './Stars.jsx'

/** Tarjeta de producto: toda la tarjeta es un link; al pasar el mouse se ve la segunda foto. */
export default function ProductCard({ product }) {
  const outOfStock = product.stock <= 0
  const lowStock = !outOfStock && product.stock <= 5
  const second = product.images?.[1]

  return (
    <Link to={`/producto/${product.id}`} className="product-card text-decoration-none">
      <div className="product-card-media">
        <img src={productImage(product)} alt={product.name} loading="lazy" className="img-main" />
        {second && <img src={second} alt="" loading="lazy" className="img-hover" aria-hidden="true" />}
        <div className="product-card-tags">
          {discountPercent(product) > 0 && <span className="tag tag-offer">OFERTA</span>}
          {lowStock && <span className="tag tag-dark">ÚLTIMAS UNIDADES</span>}
        </div>
        {outOfStock && <div className="product-card-soldout">Sin stock</div>}
      </div>
      <div className="product-card-body">
        <div className="product-card-title">{product.name}</div>
        {product.rating?.count > 0 && (
          <div className="small mb-1">
            <Stars value={product.rating.avg} /> <span className="text-secondary">({product.rating.count})</span>
          </div>
        )}
        <PriceBlock product={product} />
      </div>
    </Link>
  )
}

export function ProductCardSkeleton() {
  return (
    <div className="product-card" aria-hidden="true">
      <div className="product-card-media skeleton" />
      <div className="product-card-body placeholder-glow">
        <span className="placeholder col-10 mb-2"></span>
        <span className="placeholder col-6 mb-3"></span>
        <span className="placeholder col-8 placeholder-lg"></span>
      </div>
    </div>
  )
}
