import { Link } from 'react-router-dom'
import { Container, Table, Badge, Alert, Button, Card } from 'react-bootstrap'
import { useFetch } from '../lib/useFetch.js'
import { formatPrice, formatDate, ORDER_STATUS } from '../lib/format.js'
import Loading from '../components/Loading.jsx'

export default function MyOrders() {
  const { data: orders, loading, error } = useFetch('/orders/mine')

  return (
    <Container className="py-4">
      <h1 className="h3 mb-4">Mis pedidos</h1>
      {loading ? (
        <Loading />
      ) : error ? (
        <Alert variant="danger">{error}</Alert>
      ) : orders.length === 0 ? (
        <div className="text-center py-5">
          <p className="text-muted">Todavía no hiciste ningún pedido.</p>
          <Button as={Link} to="/">Ir a la tienda</Button>
        </div>
      ) : (
        <Card className="shadow-sm border-0">
          <Table responsive hover className="mb-0 align-middle">
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Fecha</th>
                <th>Productos</th>
                <th className="text-end">Total</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>#{o.id}</td>
                  <td>{formatDate(o.created_at)}</td>
                  <td>{o.items.reduce((acc, i) => acc + i.quantity, 0)}</td>
                  <td className="text-end">{formatPrice(o.total)}</td>
                  <td><Badge bg={ORDER_STATUS[o.status].bg}>{ORDER_STATUS[o.status].label}</Badge></td>
                  <td className="text-end">
                    <Button as={Link} to={`/pedido/${o.id}`} size="sm" variant="outline-primary">Ver</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </Container>
  )
}
