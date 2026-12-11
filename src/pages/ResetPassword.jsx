import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Container, Card, Form, Button, Alert } from 'react-bootstrap'
import { useAuth } from '../context/AuthContext.jsx'

export default function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const { resetPassword } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (password !== confirm) return setError('Las contraseñas no coinciden.')
    setSubmitting(true)
    setError(null)
    try {
      await resetPassword(token, password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err.message)
      setSubmitting(false)
    }
  }

  return (
    <Container className="py-5" style={{ maxWidth: 440 }}>
      <Card className="shadow-sm border-0">
        <Card.Body className="p-4">
          <h1 className="h4 mb-4 text-center">Elegí una contraseña nueva</h1>
          {!token ? (
            <Alert variant="danger">El link no es válido. <Link to="/recuperar">Pedí uno nuevo</Link>.</Alert>
          ) : (
            <>
              {error && (
                <Alert variant="danger">
                  {error} <Link to="/recuperar">Pedir otro link</Link>
                </Alert>
              )}
              <Form onSubmit={handleSubmit}>
                <Form.Group className="mb-3" controlId="reset-password">
                  <Form.Label>Contraseña nueva</Form.Label>
                  <Form.Control type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
                  <Form.Text>Mínimo 6 caracteres.</Form.Text>
                </Form.Group>
                <Form.Group className="mb-4" controlId="reset-confirm">
                  <Form.Label>Repetir contraseña</Form.Label>
                  <Form.Control type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
                </Form.Group>
                <Button type="submit" className="w-100" disabled={submitting}>
                  {submitting ? 'Guardando...' : 'Guardar contraseña'}
                </Button>
              </Form>
            </>
          )}
        </Card.Body>
      </Card>
    </Container>
  )
}
