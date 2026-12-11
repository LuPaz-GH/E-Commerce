import { useConfig } from '../context/ConfigContext.jsx'
import { formatPrice } from '../lib/format.js'
import { discountPercent, hasFreeShipping } from '../lib/pricing.js'

/** Precio al estilo marketplace: precio anterior tachado, % OFF, cuotas y envío gratis. */
export default function PriceBlock({ product, size = 'sm', showShipping = true }) {
  const { installments, freeShippingFrom } = useConfig()
  const off = discountPercent(product)
  const large = size === 'lg'

  return (
    <div className="price-block">
      {off > 0 && <div className="price-before">{formatPrice(product.compare_at_price)}</div>}
      <div className="d-flex align-items-center gap-2 flex-wrap">
        <span className={large ? 'price-now-lg' : 'price-now'}>{formatPrice(product.price)}</span>
        {off > 0 && <span className="price-off">{off}% OFF</span>}
      </div>
      {installments > 1 && (
        <div className={`installments ${large ? 'fs-6' : ''}`}>
          Mismo precio en {installments} cuotas de {formatPrice(Math.ceil(product.price / installments))}
        </div>
      )}
      {showShipping && hasFreeShipping(product, freeShippingFrom) && (
        <div className="free-shipping">
          Envío gratis <i className="bi bi-lightning-charge-fill"></i>
        </div>
      )}
    </div>
  )
}
