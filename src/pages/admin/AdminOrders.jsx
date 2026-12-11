import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Table, Form, Alert, Card } from 'react-bootstrap'
import { api } from '../../lib/api.js'
import { useFetch } from '../../lib/useFetch.js'
import { formatPrice, formatDate, ORDER_STATUS, PAYMENT_METHODS } from '../../lib/format.js'
import Loading from '../../components/Loading.jsx'

export default function AdminOrders() {
  const { data: orders, loading, error, reload } = useFetch('/admin/orders')
  const [actionError, setActionError] = useState(null)
  const [filter, setFilter] = useState('todos')

  const changeStatus = async (order, status) => {
    if (status === 'cancelado' && !window.confirm(`¿Cancelar el pedido #${order.id}? Se devolverá el stock de sus productos.`)) return
    setActionError(null)
    try {
      await api(`/admin/orders/${order.id}`, { method: 'PATCH', body: { status } })
      reload()
    } catch (err) {
      setActionError(err.message)
    }
  }

  if (loading && !orders) return <Loading />
  if (error) return <Alert variant="danger">{error}</Alert>

  const visible = filter === 'todos' ? orders : orders.filter((o) => o.status === filter)

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3 gap-2">
        <span className="text-muted">{visible.length} pedidos</span>
        <Form.Select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ maxWidth: 220 }} aria-label="Filtrar por estado">
          <option value="todos">Todos los estados</option>
          {Object.entries(ORDER_STATUS).map(([value, { label }]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </Form.Select>
      </div>
      {actionError && <Alert variant="danger">{actionError}</Alert>}

      {visible.length === 0 ? (
        <p className="text-muted text-center py-5">No hay pedidos.</p>
      ) : (
        <Card className="shadow-sm border-0">
          <Table responsive className="mb-0 align-middle small">
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Fecha</th>
                <th>Cliente</th>
                <th>Productos</th>
                <th>Envío</th>
                <th className="text-end">Total</th>
                <th>Pago</th>
                <th style={{ minWidth: 140 }}>Estado</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((o) => (
                <tr key={o.id}>
                  <td><Link to={`/pedido/${o.id}`}>#{o.id}</Link></td>
                  <td className="text-nowrap">{formatDate(o.created_at)}</td>
                  <td>
                    {o.customer_name}
                    <div className="text-muted">{o.customer_email}</div>
                  </td>
                  <td>
                    {o.items.map((i, idx) => (
                      <div key={idx}>{i.quantity} × {i.name}{i.variant_name && ` (${i.variant_name})`}</div>
                    ))}
                    {o.coupon_code && <div className="text-success">Cupón {o.coupon_code}: -{formatPrice(o.discount)}</div>}
                  </td>
                  <td>
                    {o.ship_name} · {o.ship_phone}
                    <div className="text-muted">
                      {o.shipping_method === 'retiro' ? 'Retira en el local' : `${o.ship_address}, ${o.ship_city} (${o.ship_zip}) · ${o.shipping_zone ?? ''}`}
                    </div>
                  </td>
                  <td className="text-end text-nowrap">{formatPrice(o.total)}</td>
                  <td>{PAYMENT_METHODS[o.payment_method]}</td>
                  <td>
                    <Form.Select
                      size="sm"
                      value={o.status}
                      disabled={o.status === 'cancelado'}
                      onChange={(e) => changeStatus(o, e.target.value)}
                      className={`border-${ORDER_STATUS[o.status].bg}`}
                      aria-label={`Estado del pedido ${o.id}`}
                    >
                      {Object.entries(ORDER_STATUS).map(([value, { label }]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </Form.Select>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </>
  )
}
