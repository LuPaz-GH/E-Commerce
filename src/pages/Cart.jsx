import { Link } from 'react-router-dom'
import { Container, Row, Col, Card, Button, ListGroup, Form, ProgressBar } from 'react-bootstrap'
import { useCart } from '../context/CartContext.jsx'
import { useConfig } from '../context/ConfigContext.jsx'
import { formatPrice } from '../lib/format.js'

export default function Cart() {
  const { items, updateQuantity, removeItem, clearCart, totalPrice } = useCart()
  const { freeShippingFrom } = useConfig()

  if (items.length === 0) {
    return (
      <Container className="py-5 text-center">
        <i className="bi bi-cart-x display-1 text-muted"></i>
        <h2 className="mt-3">Tu carrito está vacío</h2>
        <p className="text-muted">Agregá productos para comenzar tu compra.</p>
        <Button as={Link} to="/">Ir a la tienda</Button>
      </Container>
    )
  }

  const missingForFree = freeShippingFrom > 0 ? Math.max(0, freeShippingFrom - totalPrice) : null

  return (
    <Container className="py-4">
      <h1 className="h3 mb-4">Carrito de compras</h1>
      <Row className="g-4">
        <Col lg={8}>
          <ListGroup className="shadow-sm">
            {items.map((item) => (
              <ListGroup.Item key={item.key} className="py-3">
                <Row className="align-items-center g-3">
                  <Col xs={3} sm={2}>
                    <img src={item.image} alt={item.name} className="rounded cart-thumb" />
                  </Col>
                  <Col xs={9} sm={4}>
                    <Link to={`/producto/${item.id}`} className="fw-semibold text-decoration-none text-body">
                      {item.name}
                    </Link>
                    {item.variantName && <div className="small">Opción: {item.variantName}</div>}
                    <div className="text-muted small">{formatPrice(item.price)} c/u</div>
                  </Col>
                  <Col xs={5} sm={3}>
                    <div className="input-group input-group-sm">
                      <Button variant="outline-secondary" onClick={() => updateQuantity(item.key, item.quantity - 1)} aria-label="Restar">
                        <i className="bi bi-dash"></i>
                      </Button>
                      <Form.Control className="text-center" value={item.quantity} readOnly aria-label="Cantidad" />
                      <Button
                        variant="outline-secondary"
                        onClick={() => updateQuantity(item.key, item.quantity + 1)}
                        disabled={item.quantity >= item.stock}
                        aria-label="Sumar"
                      >
                        <i className="bi bi-plus"></i>
                      </Button>
                    </div>
                  </Col>
                  <Col xs={5} sm={2} className="fw-bold text-end">
                    {formatPrice(item.price * item.quantity)}
                  </Col>
                  <Col xs={2} sm={1} className="text-end">
                    <Button variant="link" className="text-danger p-0" onClick={() => removeItem(item.key)} aria-label="Eliminar">
                      <i className="bi bi-trash fs-5"></i>
                    </Button>
                  </Col>
                </Row>
              </ListGroup.Item>
            ))}
          </ListGroup>
          <div className="d-flex justify-content-between mt-3">
            <Button as={Link} to="/" variant="outline-primary">
              <i className="bi bi-arrow-left me-2"></i>Seguir comprando
            </Button>
            <Button variant="outline-danger" onClick={clearCart}>Vaciar carrito</Button>
          </div>
        </Col>

        <Col lg={4}>
          <Card className="shadow-sm border-0">
            <Card.Body>
              <Card.Title>Resumen</Card.Title>
              <div className="d-flex justify-content-between my-2">
                <span>Subtotal</span>
                <span>{formatPrice(totalPrice)}</span>
              </div>
              <div className="d-flex justify-content-between my-2 text-muted small">
                <span>Envío y descuentos</span>
                <span>Se calculan en el siguiente paso</span>
              </div>
              {missingForFree !== null && (
                <div className="small my-3">
                  {missingForFree === 0 ? (
                    <span className="text-success"><i className="bi bi-truck me-1"></i>¡Tenés envío gratis!</span>
                  ) : (
                    <span>Te faltan <strong>{formatPrice(missingForFree)}</strong> para tener envío gratis.</span>
                  )}
                  <ProgressBar
                    now={Math.min(100, (totalPrice / freeShippingFrom) * 100)}
                    variant="success"
                    className="mt-1"
                    style={{ height: 6 }}
                  />
                </div>
              )}
              <hr />
              <div className="d-flex justify-content-between fs-5 fw-bold">
                <span>Subtotal</span>
                <span>{formatPrice(totalPrice)}</span>
              </div>
              <Button as={Link} to="/checkout" size="lg" className="w-100 mt-3">
                Finalizar compra
              </Button>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  )
}
