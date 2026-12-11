import { Container, Tabs, Tab } from 'react-bootstrap'
import AdminProducts from './AdminProducts.jsx'
import AdminOrders from './AdminOrders.jsx'
import AdminCoupons from './AdminCoupons.jsx'
import AdminShipping from './AdminShipping.jsx'
import AdminWithdrawals from './AdminWithdrawals.jsx'
import AdminSettings from './AdminSettings.jsx'

const tab = (icon, label) => <><i className={`bi bi-${icon} me-2`}></i>{label}</>

export default function Admin() {
  return (
    <Container className="py-4">
      <h1 className="h3 mb-4">Panel de administración</h1>
      <Tabs defaultActiveKey="pedidos" className="mb-4" mountOnEnter>
        <Tab eventKey="pedidos" title={tab('receipt', 'Pedidos')}>
          <AdminOrders />
        </Tab>
        <Tab eventKey="productos" title={tab('box-seam', 'Productos')}>
          <AdminProducts />
        </Tab>
        <Tab eventKey="cupones" title={tab('ticket-perforated', 'Cupones')}>
          <AdminCoupons />
        </Tab>
        <Tab eventKey="envios" title={tab('truck', 'Envíos')}>
          <AdminShipping />
        </Tab>
        <Tab eventKey="arrepentimientos" title={tab('arrow-counterclockwise', 'Arrepentimientos')}>
          <AdminWithdrawals />
        </Tab>
        <Tab eventKey="configuracion" title={tab('gear', 'Configuración')}>
          <AdminSettings />
        </Tab>
      </Tabs>
    </Container>
  )
}
