import { useEffect, useState } from 'react'
import { Card, Form, Row, Col, Button, Alert, InputGroup } from 'react-bootstrap'
import { api } from '../../lib/api.js'
import { useConfig } from '../../context/ConfigContext.jsx'
import Loading from '../../components/Loading.jsx'

function Section({ title, text, children }) {
  return (
    <Card className="shadow-sm border-0 mb-4">
      <Card.Body className="p-4">
        <h2 className="h5 mb-1">{title}</h2>
        {text && <p className="text-secondary small mb-3">{text}</p>}
        <Row className="g-3">{children}</Row>
      </Card.Body>
    </Card>
  )
}

export default function AdminSettings() {
  const { reload } = useConfig()
  const [form, setForm] = useState(null)
  const [error, setError] = useState(null)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    api('/admin/settings')
      .then(setForm)
      .catch((err) => setError(err.message))
  }, [])

  if (!form) return error ? <Alert variant="danger">{error}</Alert> : <Loading />

  const field = (name) => ({
    value: form[name] ?? '',
    onChange: (e) => {
      setForm({ ...form, [name]: e.target.value })
      setSaved(false)
    },
  })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    setSaved(false)
    try {
      setForm(await api('/admin/settings', { method: 'PUT', body: form }))
      await reload()
      setSaved(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Form onSubmit={handleSubmit} style={{ maxWidth: 900 }}>
      <Section title="Tu tienda" text="Se muestran en el encabezado, el pie de página, los emails y en Mercado Pago.">
        <Form.Group as={Col} md={6} controlId="s-name">
          <Form.Label>Nombre de la tienda</Form.Label>
          <Form.Control required maxLength={60} {...field('name')} />
        </Form.Group>
        <Form.Group as={Col} md={6} controlId="s-email">
          <Form.Label>Email de contacto</Form.Label>
          <Form.Control type="email" placeholder="hola@mitienda.com" {...field('email')} />
          <Form.Text>También te llegan ahí los avisos de pedidos nuevos.</Form.Text>
        </Form.Group>
        <Form.Group as={Col} md={6} controlId="s-phone">
          <Form.Label>Teléfono</Form.Label>
          <Form.Control placeholder="011 1234-5678" {...field('phone')} />
        </Form.Group>
        <Form.Group as={Col} md={6} controlId="s-whatsapp">
          <Form.Label>WhatsApp</Form.Label>
          <Form.Control placeholder="5491112345678" {...field('whatsapp')} />
          <Form.Text>Con código de país y área, sin 0 ni 15. Vacío = no se muestra el botón de WhatsApp.</Form.Text>
        </Form.Group>
        <Form.Group as={Col} md={12} controlId="s-demo">
          <Form.Label>Aviso arriba de todo</Form.Label>
          <Form.Control maxLength={200} placeholder="Ej.: Tienda de demostración: los productos no están a la venta." {...field('demoBanner')} />
          <Form.Text>Se muestra en una franja arriba de la tienda, con un botón a tu WhatsApp. Vacío = no se muestra.</Form.Text>
        </Form.Group>
      </Section>

      <Section
        title="Datos legales"
        text="Obligatorios por la Ley de Defensa del Consumidor. Aparecen en el pie de página, los términos y condiciones y la política de privacidad."
      >
        <Form.Group as={Col} md={6} controlId="s-legal">
          <Form.Label>Razón social</Form.Label>
          <Form.Control placeholder="Juana Pérez o Mi Tienda S.R.L." {...field('legalName')} />
        </Form.Group>
        <Form.Group as={Col} md={6} controlId="s-cuit">
          <Form.Label>CUIT</Form.Label>
          <Form.Control placeholder="20-12345678-9" {...field('cuit')} />
        </Form.Group>
        <Form.Group as={Col} md={12} controlId="s-address">
          <Form.Label>Domicilio legal</Form.Label>
          <Form.Control placeholder="Av. Corrientes 1234, CABA" {...field('address')} />
        </Form.Group>
      </Section>

      <Section title="Envíos y retiro" text="Los costos por código postal se cargan en la pestaña Envíos.">
        <Form.Group as={Col} md={6} controlId="s-free">
          <Form.Label>Envío gratis desde</Form.Label>
          <InputGroup>
            <InputGroup.Text>$</InputGroup.Text>
            <Form.Control type="number" min={0} step={1} {...field('freeShippingFrom')} />
          </InputGroup>
          <Form.Text>0 = sin envío gratis.</Form.Text>
        </Form.Group>
        <Form.Group as={Col} md={6} controlId="s-pickup">
          <Form.Label>Dirección para retirar en el local</Form.Label>
          <Form.Control placeholder="Vacío = sin retiro en el local" {...field('pickupAddress')} />
        </Form.Group>
      </Section>

      <Section title="Pagos">
        <Form.Group as={Col} md={6} controlId="s-installments">
          <Form.Label>Cuotas sin interés</Form.Label>
          <Form.Select {...field('installments')}>
            <option value={0}>No ofrezco cuotas sin interés</option>
            {[3, 6, 9, 12, 18, 24].map((n) => <option key={n} value={n}>{n} cuotas sin interés</option>)}
          </Form.Select>
          <Form.Text className="text-warning">
            Elegí cuotas solo si realmente las ofrecés (por ejemplo, configuradas en Mercado Pago): se anuncian en todos los precios.
          </Form.Text>
        </Form.Group>
        <Form.Group as={Col} md={12} controlId="s-transfer">
          <Form.Label>Datos para transferencia bancaria</Form.Label>
          <Form.Control as="textarea" rows={3} placeholder={'Banco: ...\nCBU: ...\nAlias: ...\nTitular: ...'} {...field('transferInfo')} />
          <Form.Text>Se le muestran al cliente cuando elige pagar con transferencia, y van en el email del pedido.</Form.Text>
        </Form.Group>
      </Section>

      {error && <Alert variant="danger">{error}</Alert>}
      {saved && <Alert variant="success">Cambios guardados. Ya se ven en la tienda.</Alert>}
      <div className="d-flex align-items-center gap-3 mb-4">
        <Button type="submit" size="lg" disabled={saving}>{saving ? 'Guardando...' : 'Guardar cambios'}</Button>
        <span className="small text-secondary">
          Mercado Pago y el envío de emails se configuran en el archivo .env porque usan claves privadas.
        </span>
      </div>
    </Form>
  )
}
