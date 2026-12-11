import CrudTable from './CrudTable.jsx'
import { formatPrice } from '../../lib/format.js'
import { useConfig } from '../../context/ConfigContext.jsx'

export default function AdminShipping() {
  const { freeShippingFrom, pickupAddress } = useConfig()

  return (
    <CrudTable
      path="/admin/shipping-zones"
      itemName="zona"
      intro={
        <>
          El costo de envío se calcula según el código postal del cliente. Si un código postal entra en varias zonas, se
          usa la más específica (el rango más chico). Los códigos postales que no entran en ninguna zona no pueden comprar
          con envío.
          <br />
          Envío gratis: {freeShippingFrom > 0 ? `desde ${formatPrice(freeShippingFrom)}` : 'desactivado'} · Retiro en el
          local: {pickupAddress || 'desactivado'} <span className="text-muted">(se cambian en la pestaña Configuración)</span>
        </>
      }
      emptyItem={{ name: '', zip_from: '', zip_to: '', cost: '', days: '' }}
      columns={[
        { label: 'Zona', render: (z) => z.name },
        { label: 'Códigos postales', render: (z) => `${z.zip_from} a ${z.zip_to}` },
        { label: 'Costo', render: (z) => (z.cost ? formatPrice(z.cost) : 'Gratis') },
        { label: 'Demora', render: (z) => z.days || '—' },
      ]}
      fields={[
        { name: 'name', label: 'Nombre de la zona', required: true, placeholder: 'Ej: Córdoba Capital' },
        { name: 'zip_from', label: 'Código postal desde', type: 'number', required: true, md: 6, placeholder: '5000' },
        { name: 'zip_to', label: 'Código postal hasta', type: 'number', required: true, md: 6, placeholder: '5099' },
        { name: 'cost', label: 'Costo ($)', type: 'number', required: true, md: 6 },
        { name: 'days', label: 'Demora estimada', md: 6, placeholder: '3 a 5 días hábiles' },
      ]}
    />
  )
}
