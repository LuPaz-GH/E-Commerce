import { Badge } from 'react-bootstrap'
import CrudTable from './CrudTable.jsx'
import { formatPrice } from '../../lib/format.js'

const isExpired = (c) => c.expires_at && new Date() > new Date(`${c.expires_at}T23:59:59-03:00`)

export default function AdminCoupons() {
  return (
    <CrudTable
      path="/admin/coupons"
      itemName="cupón"
      intro="Los clientes ingresan el código al finalizar la compra. El descuento se aplica sobre los productos (no sobre el envío)."
      emptyItem={{ code: '', type: 'percent', value: '', min_purchase: '', max_uses: '', expires_at: '', active: true }}
      columns={[
        { label: 'Código', render: (c) => <code className="fs-6">{c.code}</code> },
        { label: 'Descuento', render: (c) => (c.type === 'percent' ? `${c.value}%` : formatPrice(c.value)) },
        { label: 'Compra mínima', render: (c) => (c.min_purchase ? formatPrice(c.min_purchase) : '—') },
        { label: 'Usos', render: (c) => `${c.uses}${c.max_uses ? ` / ${c.max_uses}` : ''}` },
        { label: 'Vence', render: (c) => (c.expires_at ? c.expires_at.split('-').reverse().join('/') : '—') },
        {
          label: 'Estado',
          render: (c) =>
            !c.active ? <Badge bg="secondary">Inactivo</Badge>
            : isExpired(c) ? <Badge bg="danger">Vencido</Badge>
            : c.max_uses && c.uses >= c.max_uses ? <Badge bg="warning" text="dark">Agotado</Badge>
            : <Badge bg="success">Activo</Badge>,
        },
      ]}
      fields={[
        { name: 'code', label: 'Código', required: true, md: 6, placeholder: 'VERANO20', help: 'Letras, números y guiones.' },
        { name: 'type', label: 'Tipo', type: 'select', md: 6, options: [['percent', 'Porcentaje (%)'], ['fixed', 'Monto fijo ($)']] },
        { name: 'value', label: 'Valor del descuento', type: 'number', required: true, md: 6, help: 'Ej: 15 para 15% o 5000 para $5.000.' },
        { name: 'min_purchase', label: 'Compra mínima ($)', type: 'number', md: 6, help: 'Opcional.' },
        { name: 'max_uses', label: 'Límite de usos', type: 'number', md: 6, help: 'Vacío = sin límite.' },
        { name: 'expires_at', label: 'Vence el', type: 'date', md: 6, help: 'Opcional. Vale hasta ese día inclusive.' },
        { name: 'active', label: 'Activo', type: 'switch' },
      ]}
    />
  )
}
