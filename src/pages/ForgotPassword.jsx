import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Container, Card, Form, Button, Alert } from 'react-bootstrap'
import { api } from '../lib/api.js'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await api('/auth/forgot', { method: 'POST', body: { email } })
      setSent(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Container className="py-5" style={{ maxWidth: 440 }}>
      <Card className="shadow-sm border-0">
        <Card.Body className="p-4">
          <h1 className="h4 mb-3 text-center">Recuperar contraseña</h1>
          {sent ? (
            <Alert variant="success" className="mb-0">
              Si hay una cuenta con <strong>{email}</strong>, te enviamos un email con un link para elegir una contraseña nueva.
              El link vence en 1 hora. Revisá también la carpeta de spam.
            </Alert>
          ) : (
            <>
              <p className="text-muted small">Ingresá el email de tu cuenta y te enviamos un link para crear una contraseña nueva.</p>
              {error && <Alert variant="danger">{error}</Alert>}
              <Form onSubmit={handleSubmit}>
                <Form.Group className="mb-3" controlId="forgot-email">
                  <Form.Label>Email</Form.Label>
                  <Form.Control type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
                </Form.Group>
                <Button type="submit" className="w-100" disabled={submitting}>
                  {submitting ? 'Enviando...' : 'Enviar link'}
                </Button>
              </Form>
            </>
          )}
          <p className="text-center mt-3 mb-0">
            <Link to="/login">Volver a iniciar sesión</Link>
          </p>
        </Card.Body>
      </Card>
    </Container>
  )
}
