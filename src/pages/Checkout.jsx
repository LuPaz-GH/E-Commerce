import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Container, Row, Col, Card, Form, Button, ListGroup, Alert, InputGroup, Spinner } from 'react-bootstrap'
import { useCart } from '../context/CartContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useConfig } from '../context/ConfigContext.jsx'
import { useZip } from '../context/ZipContext.jsx'
import { api } from '../lib/api.js'
import { formatPrice } from '../lib/format.js'
import Loading from '../components/Loading.jsx'

export default function Checkout() {
  const { items, totalPrice, clearCart } = useCart()
  const { user } = useAuth()
  const config = useConfig()
  const { zip: savedZip } = useZip()
  const navigate = useNavigate()

  const [form, setForm] = useState({ name: user?.name ?? '', phone: '', address: '', city: '', zip: savedZip, payment: '' })
  const [shippingMethod, setShippingMethod] = useState('envio')
  const [quote, setQuote] = useState({ loading: false, data: null, error: null })
  const [couponInput, setCouponInput] = useState('')
  const [coupon, setCoupon] = useState(null) // { code, discount }
  const [couponError, setCouponError] = useState(null)
  const [validated, setValidated] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [redirecting, setRedirecting] = useState(false)
  const [error, setError] = useState(null)

  const discount = coupon?.discount ?? 0
  const amount = totalPrice - discount
  const pickup = shippingMethod === 'retiro'

  // Cotiza el envío cuando el código postal tiene 4 números.
  useEffect(() => {
    if (pickup || !/\d{4}/.test(form.zip)) {
      setQuote({ loading: false, data: null, error: null })
      return
    }
    let active = true
    setQuote((q) => ({ ...q, loading: true, error: null }))
    const timer = setTimeout(() => {
      api(`/shipping/quote?zip=${encodeURIComponent(form.zip)}&amount=${amount}`)
        .then((data) => active && setQuote({ loading: false, data, error: null }))
        .catch((err) => active && setQuote({ loading: false, data: null, error: err.message }))
    }, 400)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [form.zip, pickup, amount])

  if (redirecting) return <Loading />
  if (items.length === 0) return <Navigate to="/carrito" replace />

  const methods = [
    config.mercadopagoEnabled && ['mercadopago', 'Mercado Pago (tarjeta de crédito, débito o dinero en cuenta)'],
    ['transferencia', 'Transferencia bancaria'],
    ['efectivo', pickup ? 'Efectivo al retirar' : 'Efectivo al recibir'],
  ].filter(Boolean)
  const payment = form.payment || methods[0][0]

  const shippingCost = pickup ? 0 : quote.data?.cost ?? null
  const total = amount + (shippingCost ?? 0)
  const canSubmit = pickup || quote.data

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const applyCoupon = async () => {
    setCouponError(null)
    try {
      const result = await api('/coupons/validate', { method: 'POST', body: { code: couponInput, subtotal: totalPrice } })
      setCoupon(result)
    } catch (err) {
      setCoupon(null)
      setCouponError(err.message)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!e.currentTarget.checkValidity() || !canSubmit) {
      setValidated(true)
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const { order, paymentUrl } = await api('/orders', {
        method: 'POST',
        body: {
          items: items.map((i) => ({ id: i.id, variantId: i.variantId, quantity: i.quantity })),
          shipping: { name: form.name, phone: form.phone, address: form.address, city: form.city, zip: form.zip },
          shippingMethod,
          paymentMethod: payment,
          couponCode: coupon?.code,
        },
      })
      setRedirecting(true)
      clearCart()
      if (paymentUrl) window.location.href = paymentUrl
      else navigate(`/pedido/${order.id}`, { replace: true, state: { justCreated: true } })
    } catch (err) {
      setError(err.message)
      setSubmitting(false)
      window.scrollTo(0, 0)
    }
  }

  return (
    <Container className="py-4">
      <h1 className="h3 mb-4">Finalizar compra</h1>
      {error && <Alert variant="danger">{error}</Alert>}
      <Form noValidate validated={validated} onSubmit={handleSubmit}>
        <Row className="g-4">
          <Col lg={7}>
            <Card className="shadow-sm border-0 mb-4">
              <Card.Body>
                <h2 className="h5 mb-3">1. Entrega</h2>
                <Form.Check
                  type="radio"
                  id="ship-envio"
                  name="shippingMethod"
                  label="Envío a domicilio"
                  checked={!pickup}
                  onChange={() => setShippingMethod('envio')}
                />
                {config.pickupAddress && (
                  <Form.Check
                    type="radio"
                    id="ship-retiro"
                    name="shippingMethod"
                    label={`Retiro en el local (gratis) – ${config.pickupAddress}`}
                    checked={pickup}
                    onChange={() => setShippingMethod('retiro')}
                  />
                )}

                <Row className="g-3 mt-1">
                  <Form.Group as={Col} md={6} controlId="co-name">
                    <Form.Label>{pickup ? 'Nombre de quien retira' : 'Nombre de quien recibe'}</Form.Label>
                    <Form.Control required name="name" value={form.name} onChange={handleChange} autoComplete="name" />
                    <Form.Control.Feedback type="invalid">Ingresá un nombre.</Form.Control.Feedback>
                  </Form.Group>
                  <Form.Group as={Col} md={6} controlId="co-phone">
                    <Form.Label>Teléfono</Form.Label>
                    <Form.Control required type="tel" pattern="[0-9 +\-()]{6,}" name="phone" value={form.phone} onChange={handleChange} autoComplete="tel" />
                    <Form.Control.Feedback type="invalid">Ingresá un teléfono válido.</Form.Control.Feedback>
                  </Form.Group>
                  {!pickup && (
                    <>
                      <Form.Group as={Col} md={12} controlId="co-address">
                        <Form.Label>Dirección (calle, número, piso, depto.)</Form.Label>
                        <Form.Control required name="address" value={form.address} onChange={handleChange} autoComplete="street-address" />
                        <Form.Control.Feedback type="invalid">Ingresá tu dirección.</Form.Control.Feedback>
                      </Form.Group>
                      <Form.Group as={Col} md={8} controlId="co-city">
                        <Form.Label>Ciudad / Localidad</Form.Label>
                        <Form.Control required name="city" value={form.city} onChange={handleChange} autoComplete="address-level2" />
                        <Form.Control.Feedback type="invalid">Ingresá tu ciudad.</Form.Control.Feedback>
                      </Form.Group>
                      <Form.Group as={Col} md={4} controlId="co-zip">
                        <Form.Label>Código postal</Form.Label>
                        <Form.Control
                          required
                          name="zip"
                          value={form.zip}
                          onChange={handleChange}
                          autoComplete="postal-code"
                          isInvalid={!!quote.error || (validated && !quote.data)}
                        />
                        <Form.Control.Feedback type="invalid">{quote.error ?? 'Ingresá un código postal válido.'}</Form.Control.Feedback>
                      </Form.Group>
                      <Col xs={12}>
                        {quote.loading && <span className="small text-muted"><Spinner size="sm" className="me-2" />Calculando envío...</span>}
                        {quote.data && (
                          <Alert className="alert-quiet mb-0 py-2 small">
                            <i className="bi bi-truck me-2"></i>
                            Envío a <strong>{quote.data.zone}</strong>: {quote.data.cost === 0 ? <strong className="text-success">gratis</strong> : formatPrice(quote.data.cost)}
                            {quote.data.days && <> · llega en {quote.data.days}</>}
                          </Alert>
                        )}
                      </Col>
                    </>
                  )}
                </Row>
              </Card.Body>
            </Card>

            <Card className="shadow-sm border-0">
              <Card.Body>
                <h2 className="h5 mb-3">2. Pago</h2>
                {methods.map(([value, label]) => (
                  <Form.Check
                    key={value}
                    type="radio"
                    id={`pay-${value}`}
                    name="payment"
                    value={value}
                    label={label}
                    checked={payment === value}
                    onChange={handleChange}
                  />
                ))}
                {payment === 'transferencia' && (
                  <Alert variant="info" className="mt-3 mb-0 small" style={{ whiteSpace: 'pre-line' }}>
                    {config.transferInfo
                      ? `Datos para transferir:\n${config.transferInfo}`
                      : 'Al confirmar te enviamos los datos para hacer la transferencia.'}
                  </Alert>
                )}
              </Card.Body>
            </Card>
          </Col>

          <Col lg={5}>
            <Card className="shadow-sm border-0">
              <Card.Body>
                <Card.Title>Tu pedido</Card.Title>
                <ListGroup variant="flush">
                  {items.map((i) => (
                    <ListGroup.Item key={i.key} className="d-flex justify-content-between px-0">
                      <span>
                        {i.name}
                        {i.variantName && <span className="text-muted"> ({i.variantName})</span>}
                        <span className="text-muted"> × {i.quantity}</span>
                      </span>
                      <span className="text-nowrap ms-2">{formatPrice(i.price * i.quantity)}</span>
                    </ListGroup.Item>
                  ))}

                  <ListGroup.Item className="px-0">
                    {coupon ? (
                      <div className="d-flex justify-content-between text-success">
                        <span>
                          Cupón <strong>{coupon.code}</strong>
                          <Button variant="link" size="sm" className="p-0 ms-2" onClick={() => setCoupon(null)}>quitar</Button>
                        </span>
                        <span>-{formatPrice(discount)}</span>
                      </div>
                    ) : (
                      <>
                        <InputGroup size="sm">
                          <Form.Control
                            className="neutral-validation"
                            placeholder="Código de descuento"
                            value={couponInput}
                            onChange={(e) => setCouponInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), applyCoupon())}
                            aria-label="Código de descuento"
                          />
                          <Button variant="outline-secondary" onClick={applyCoupon} disabled={!couponInput.trim()}>Aplicar</Button>
                        </InputGroup>
                        {couponError && <div className="text-danger small mt-1">{couponError}</div>}
                      </>
                    )}
                  </ListGroup.Item>

                  <ListGroup.Item className="d-flex justify-content-between px-0">
                    <span>{pickup ? 'Retiro en el local' : 'Envío'}</span>
                    <span>
                      {shippingCost === null ? <span className="text-muted small">Ingresá tu código postal</span> : shippingCost === 0 ? 'Gratis' : formatPrice(shippingCost)}
                    </span>
                  </ListGroup.Item>
                  <ListGroup.Item className="d-flex justify-content-between px-0 fw-bold fs-5">
                    <span>Total</span>
                    <span>{formatPrice(total)}</span>
                  </ListGroup.Item>
                </ListGroup>

                <Button type="submit" size="lg" className="w-100 mt-3" disabled={submitting}>
                  {submitting ? 'Procesando...' : payment === 'mercadopago' ? 'Pagar con Mercado Pago' : 'Confirmar pedido'}
                </Button>
                <p className="small text-muted mt-2 mb-0">
                  Al confirmar aceptás los <a href="/terminos" target="_blank" rel="noreferrer">términos y condiciones</a>.
                </p>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Form>
    </Container>
  )
}
