import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Table, Form, Alert, Card } from 'react-bootstrap'
import { api } from '../../lib/api.js'
import { useFetch } from '../../lib/useFetch.js'
import { formatDate, WITHDRAWAL_STATUS } from '../../lib/format.js'
import Loading from '../../components/Loading.jsx'

export default function AdminWithdrawals() {
  const { data: rows, loading, error, reload } = useFetch('/admin/withdrawals')
  const [actionError, setActionError] = useState(null)

  const changeStatus = async (row, status) => {
    setActionError(null)
    try {
      await api(`/admin/withdrawals/${row.id}`, { method: 'PATCH', body: { status } })
      reload()
    } catch (err) {
      setActionError(err.message)
    }
  }

  if (loading && !rows) return <Loading />
  if (error) return <Alert variant="danger">{error}</Alert>

  return (
    <>
      <p className="text-muted small">
        Solicitudes hechas con el Botón de arrepentimiento. Contactá al cliente para coordinar la devolución y, cuando
        recibas el producto, reintegrá el dinero y cancelá el pedido desde la pestaña Pedidos (así vuelve el stock).
      </p>
      {actionError && <Alert variant="danger">{actionError}</Alert>}
      {rows.length === 0 ? (
        <p className="text-muted text-center py-5">No hay solicitudes.</p>
      ) : (
        <Card className="shadow-sm border-0">
          <Table responsive className="mb-0 align-middle small">
            <thead>
              <tr>
                <th>Código</th>
                <th>Fecha</th>
                <th>Pedido</th>
                <th>Cliente</th>
                <th>Comentarios</th>
                <th style={{ minWidth: 140 }}>Estado</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><code>{r.code}</code></td>
                  <td className="text-nowrap">{formatDate(r.created_at)}</td>
                  <td>{/^\d+$/.test(r.order_number) ? <Link to={`/pedido/${r.order_number}`}>#{r.order_number}</Link> : r.order_number}</td>
                  <td>
                    {r.name}
                    <div className="text-muted">{r.email}{r.phone && ` · ${r.phone}`}</div>
                  </td>
                  <td>{r.reason || '—'}</td>
                  <td>
                    <Form.Select size="sm" value={r.status} onChange={(e) => changeStatus(r, e.target.value)} aria-label={`Estado de ${r.code}`}>
                      {Object.entries(WITHDRAWAL_STATUS).map(([value, { label }]) => (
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
