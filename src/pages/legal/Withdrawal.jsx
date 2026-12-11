import { useState } from 'react'
import { Container, Card, Form, Button, Alert, Row, Col } from 'react-bootstrap'
import { api } from '../../lib/api.js'
import { useAuth } from '../../context/AuthContext.jsx'

// Botón de arrepentimiento (Resolución 424/2020 de la Secretaría de Comercio Interior).
// Tiene que estar accesible desde la página de inicio y no puede exigir registrarse.
export default function Withdrawal() {
  const { user } = useAuth()
  const [form, setForm] = useState({ name: user?.name ?? '', email: user?.email ?? '', phone: '', orderNumber: '', reason: '' })
  const [code, setCode] = useState(null)
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      const result = await api('/withdrawals', { method: 'POST', body: form })
      setCode(result.code)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Container className="py-5 legal-page">
      <h1 className="h2 mb-3">Botón de arrepentimiento</h1>
      <p>
        Podés <strong>revocar tu compra dentro de los 10 días corridos</strong> desde que recibiste el producto o desde la
        compra, lo último que ocurra, sin dar explicaciones y sin costo para vos (art. 34 de la Ley 24.240). No necesitás
        tener una cuenta.
      </p>
      <p>
        Completá el formulario y te enviaremos un <strong>código de identificación</strong> de tu solicitud. Después nos
        comunicamos con vos para coordinar la devolución del producto y el reintegro del dinero.
      </p>

      {code ? (
        <Alert variant="success" className="mt-4">
          <h2 className="h5">Recibimos tu solicitud</h2>
          <p className="mb-1">
            Tu código de arrepentimiento es <strong className="fs-5">{code}</strong>.
          </p>
          <p className="mb-0">También te lo enviamos por email. Guardalo para cualquier consulta.</p>
        </Alert>
      ) : (
        <Card className="shadow-sm border-0 mt-4">
          <Card.Body className="p-4">
            {error && <Alert variant="danger">{error}</Alert>}
            <Form onSubmit={handleSubmit}>
              <Row className="g-3">
                <Form.Group as={Col} md={6} controlId="w-name">
                  <Form.Label>Nombre y apellido</Form.Label>
                  <Form.Control name="name" required value={form.name} onChange={handleChange} />
                </Form.Group>
                <Form.Group as={Col} md={6} controlId="w-email">
                  <Form.Label>Email</Form.Label>
                  <Form.Control name="email" type="email" required value={form.email} onChange={handleChange} />
                </Form.Group>
                <Form.Group as={Col} md={6} controlId="w-order">
                  <Form.Label>Número de pedido</Form.Label>
                  <Form.Control name="orderNumber" required value={form.orderNumber} onChange={handleChange} placeholder="Ej: 125" />
                </Form.Group>
                <Form.Group as={Col} md={6} controlId="w-phone">
                  <Form.Label>Teléfono (opcional)</Form.Label>
                  <Form.Control name="phone" type="tel" value={form.phone} onChange={handleChange} />
                </Form.Group>
                <Form.Group as={Col} md={12} controlId="w-reason">
                  <Form.Label>Comentarios (opcional)</Form.Label>
                  <Form.Control name="reason" as="textarea" rows={3} value={form.reason} onChange={handleChange} />
                </Form.Group>
              </Row>
              <Button type="submit" size="lg" className="mt-4" disabled={submitting}>
                {submitting ? 'Enviando...' : 'Solicitar arrepentimiento'}
              </Button>
            </Form>
          </Card.Body>
        </Card>
      )}
    </Container>
  )
}
