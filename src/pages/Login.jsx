import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Container, Card, Form, Button, Alert } from 'react-bootstrap'
import { useAuth } from '../context/AuthContext.jsx'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await login(email, password)
      navigate(location.state?.from ?? '/', { replace: true })
    } catch (err) {
      setError(err.message)
      setSubmitting(false)
    }
  }

  return (
    <Container className="py-5" style={{ maxWidth: 440 }}>
      <Card className="shadow-sm border-0">
        <Card.Body className="p-4">
          <h1 className="h4 mb-4 text-center">Iniciar sesión</h1>
          {error && <Alert variant="danger">{error}</Alert>}
          <Form onSubmit={handleSubmit}>
            <Form.Group className="mb-3" controlId="login-email">
              <Form.Label>Email</Form.Label>
              <Form.Control type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </Form.Group>
            <Form.Group className="mb-4" controlId="login-password">
              <div className="d-flex justify-content-between">
                <Form.Label>Contraseña</Form.Label>
                <Link to="/recuperar" className="small">¿Olvidaste tu contraseña?</Link>
              </div>
              <Form.Control type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            </Form.Group>
            <Button type="submit" className="w-100" disabled={submitting}>
              {submitting ? 'Ingresando...' : 'Ingresar'}
            </Button>
          </Form>
          <p className="text-center mt-3 mb-0">
            ¿No tenés cuenta? <Link to="/registro" state={location.state}>Registrate</Link>
          </p>
        </Card.Body>
      </Card>
    </Container>
  )
}
