import { Offcanvas, Button, ProgressBar } from 'react-bootstrap'
import { Link } from 'react-router-dom'
import { useCart } from '../context/CartContext.jsx'
import { useConfig } from '../context/ConfigContext.jsx'
import { formatPrice, productImage } from '../lib/format.js'

/** Panel lateral que aparece al agregar un producto al carrito. */
export default function AddedToCart() {
  const { lastAdded, clearLastAdded, totalItems, totalPrice } = useCart()
  const { freeShippingFrom } = useConfig()
  const missing = freeShippingFrom > 0 ? Math.max(0, freeShippingFrom - totalPrice) : null

  return (
    <Offcanvas show={!!lastAdded} onHide={clearLastAdded} placement="end" className="added-panel">
      {lastAdded && (
        <>
          <Offcanvas.Header closeButton>
            <Offcanvas.Title className="h6 text-success">
              <i className="bi bi-check-circle-fill me-2"></i>Agregaste a tu carrito
            </Offcanvas.Title>
          </Offcanvas.Header>
          <Offcanvas.Body className="d-flex flex-column">
            <div className="d-flex gap-3 mb-4">
              <img src={productImage(lastAdded.product)} alt="" className="rounded cart-thumb" />
              <div>
                <div className="fw-semibold">{lastAdded.product.name}</div>
                {lastAdded.variant && <div className="small text-secondary">Opción: {lastAdded.variant.name}</div>}
                <div className="small text-secondary">Cantidad: {lastAdded.quantity}</div>
                <div className="fw-bold mt-1">{formatPrice(lastAdded.product.price * lastAdded.quantity)}</div>
              </div>
            </div>

            {missing !== null && (
              <div className="small mb-4">
                {missing === 0 ? (
                  <span className="text-success fw-semibold"><i className="bi bi-truck me-1"></i>¡Tu compra tiene envío gratis!</span>
                ) : (
                  <span>Sumá <strong>{formatPrice(missing)}</strong> más para tener envío gratis.</span>
                )}
                <ProgressBar now={Math.min(100, (totalPrice / freeShippingFrom) * 100)} variant="success" className="mt-2" style={{ height: 6 }} />
              </div>
            )}

            <div className="d-flex justify-content-between mb-3">
              <span className="text-secondary">Carrito ({totalItems} {totalItems === 1 ? 'producto' : 'productos'})</span>
              <span className="fw-bold">{formatPrice(totalPrice)}</span>
            </div>
            <Button as={Link} to="/checkout" onClick={clearLastAdded} size="lg" className="mb-2">Finalizar compra</Button>
            <Button as={Link} to="/carrito" onClick={clearLastAdded} variant="outline-primary" className="mb-2">Ver carrito</Button>
            <Button variant="link" onClick={clearLastAdded} className="text-secondary">Seguir comprando</Button>
          </Offcanvas.Body>
        </>
      )}
    </Offcanvas>
  )
}
