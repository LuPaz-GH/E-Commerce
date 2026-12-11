import { useEffect, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { Container, Row, Col, Card, Table, Badge, Alert, Button } from 'react-bootstrap'
import { api } from '../lib/api.js'
import { formatPrice, formatDate, ORDER_STATUS, PAYMENT_METHODS } from '../lib/format.js'
import Loading from '../components/Loading.jsx'
import { useConfig } from '../context/ConfigContext.jsx'

export default function OrderDetail() {
  const config = useConfig()
  const { id } = useParams()
  const location = useLocation()
  const [params] = useSearchParams()
  const [order, setOrder] = useState(null)
  const [error, setError] = useState(null)
  const [paying, setPaying] = useState(false)

  // Datos que agrega Mercado Pago al volver a la tienda
  const paymentId = params.get('payment_id')
  const mpStatus = params.get('collection_status') ?? params.get('status')

  useEffect(() => {
    let active = true
    const request =
      paymentId && paymentId !== 'null'
        ? api('/payments/confirm', { method: 'POST', body: { orderId: Number(id), paymentId } })
        : api(`/orders/${id}`)
    request.then((o) => active && setOrder(o)).catch((err) => active && setError(err.message))
    return () => {
      active = false
    }
  }, [id, paymentId])

  const handlePay = async () => {
    setPaying(true)
    try {
      const { paymentUrl } = await api(`/orders/${id}/pay`, { method: 'POST' })
      window.location.href = paymentUrl
    } catch (err) {
      setError(err.message)
      setPaying(false)
    }
  }

  if (error && !order) {
    return (
      <Container className="py-5">
        <Alert variant="danger">{error}</Alert>
        <Button as={Link} to="/mis-pedidos">Ver mis pedidos</Button>
      </Container>
    )
  }
  if (!order) return <Loading />

  const status = ORDER_STATUS[order.status]
  const canPay = order.status === 'pendiente' && order.payment_method === 'mercadopago'

  return (
    <Container className="py-4">
      {order.status === 'pagado' && (paymentId || location.state?.justCreated) && (
        <Alert variant="success">
          <i className="bi bi-check-circle me-2"></i>¡Pago aprobado! Gracias por tu compra.
        </Alert>
      )}
      {canPay && ['rejected', 'null', 'failure'].includes(mpStatus) && (
        <Alert variant="danger">El pago no se completó. Podés intentarlo de nuevo.</Alert>
      )}
      {canPay && ['pending', 'in_process'].includes(mpStatus) && (
        <Alert variant="info">Tu pago está en proceso. Te avisaremos cuando se acredite.</Alert>
      )}
      {location.state?.justCreated && order.payment_method !== 'mercadopago' && (
        <Alert variant="success">
          <i className="bi bi-check-circle me-2"></i>¡Recibimos tu pedido!{' '}
          {order.payment_method === 'transferencia'
            ? 'Te enviamos un email con el detalle.'
            : order.shipping_method === 'retiro'
              ? 'Pagás en efectivo al retirarlo.'
              : 'Pagás en efectivo cuando lo recibas.'}
        </Alert>
      )}
      {order.status === 'pendiente' && order.payment_method === 'transferencia' && (
        <Alert variant="info" style={{ whiteSpace: 'pre-line' }}>
          <strong>Datos para la transferencia</strong>
          {'\n'}
          {config.transferInfo || 'Te vamos a contactar con los datos para hacer la transferencia.'}
          {'\n'}Indicá el número de pedido #{order.id} en el concepto.
        </Alert>
      )}
      {error && <Alert variant="danger">{error}</Alert>}

      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <h1 className="h3 mb-0">
          Pedido #{order.id} <Badge bg={status.bg} className="fs-6 align-middle">{status.label}</Badge>
        </h1>
        {canPay && (
          <Button onClick={handlePay} disabled={paying}>
            {paying ? 'Redirigiendo...' : 'Pagar con Mercado Pago'}
          </Button>
        )}
      </div>

      <Row className="g-4">
        <Col lg={8}>
          <Card className="shadow-sm border-0">
            <Card.Body>
              <Table responsive className="mb-0 align-middle">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th className="text-center">Cantidad</th>
                    <th className="text-end">Precio</th>
                    <th className="text-end">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item, idx) => (
                    <tr key={idx}>
                      <td>
                        {item.product_id ? <Link to={`/producto/${item.product_id}`}>{item.name}</Link> : item.name}
                        {item.variant_name && <span className="text-muted"> ({item.variant_name})</span>}
                      </td>
                      <td className="text-center">{item.quantity}</td>
                      <td className="text-end">{formatPrice(item.price)}</td>
                      <td className="text-end">{formatPrice(item.price * item.quantity)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  {order.discount > 0 && (
                    <tr className="text-success">
                      <td colSpan={3} className="text-end">Descuento ({order.coupon_code})</td>
                      <td className="text-end">-{formatPrice(order.discount)}</td>
                    </tr>
                  )}
                  <tr>
                    <td colSpan={3} className="text-end">{order.shipping_method === 'retiro' ? 'Retiro en el local' : `Envío (${order.shipping_zone})`}</td>
                    <td className="text-end">{order.shipping_cost === 0 ? 'Gratis' : formatPrice(order.shipping_cost)}</td>
                  </tr>
                  <tr className="fw-bold">
                    <td colSpan={3} className="text-end">Total</td>
                    <td className="text-end">{formatPrice(order.total)}</td>
                  </tr>
                </tfoot>
              </Table>
            </Card.Body>
          </Card>
        </Col>
        <Col lg={4}>
          <Card className="shadow-sm border-0">
            <Card.Body>
              <p className="mb-2"><strong>Fecha:</strong> {formatDate(order.created_at)}</p>
              <p className="mb-2"><strong>Pago:</strong> {PAYMENT_METHODS[order.payment_method]}</p>
              <hr />
              {order.shipping_method === 'retiro' ? (
                <>
                  <p className="mb-1"><strong>Retiro en el local:</strong></p>
                  <p className="mb-0">
                    {config.pickupAddress}<br />
                    Retira: {order.ship_name} · Tel: {order.ship_phone}
                  </p>
                </>
              ) : (
                <>
                  <p className="mb-1"><strong>Envío a:</strong></p>
                  <p className="mb-0">
                    {order.ship_name}<br />
                    {order.ship_address}<br />
                    {order.ship_city} ({order.ship_zip})<br />
                    Tel: {order.ship_phone}
                  </p>
                </>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <Button as={Link} to="/mis-pedidos" variant="outline-secondary" className="mt-4">
        <i className="bi bi-arrow-left me-2"></i>Mis pedidos
      </Button>
    </Container>
  )
}
