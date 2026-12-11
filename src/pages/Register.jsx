import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Container, Card, Form, Button, Alert } from 'react-bootstrap'
import { useAuth } from '../context/AuthContext.jsx'

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (form.password !== form.confirm) return setError('Las contraseñas no coinciden.')
    setSubmitting(true)
    setError(null)
    try {
      await register(form.name, form.email, form.password)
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
          <h1 className="h4 mb-4 text-center">Crear cuenta</h1>
          {error && <Alert variant="danger">{error}</Alert>}
          <Form onSubmit={handleSubmit}>
            <Form.Group className="mb-3" controlId="reg-name">
              <Form.Label>Nombre</Form.Label>
              <Form.Control name="name" required value={form.name} onChange={handleChange} autoComplete="name" />
            </Form.Group>
            <Form.Group className="mb-3" controlId="reg-email">
              <Form.Label>Email</Form.Label>
              <Form.Control type="email" name="email" required value={form.email} onChange={handleChange} autoComplete="email" />
            </Form.Group>
            <Form.Group className="mb-3" controlId="reg-password">
              <Form.Label>Contraseña</Form.Label>
              <Form.Control type="password" name="password" required minLength={6} value={form.password} onChange={handleChange} autoComplete="new-password" />
              <Form.Text>Mínimo 6 caracteres.</Form.Text>
            </Form.Group>
            <Form.Group className="mb-4" controlId="reg-confirm">
              <Form.Label>Repetir contraseña</Form.Label>
              <Form.Control type="password" name="confirm" required value={form.confirm} onChange={handleChange} autoComplete="new-password" />
            </Form.Group>
            <Button type="submit" className="w-100" disabled={submitting}>
              {submitting ? 'Creando cuenta...' : 'Crear cuenta'}
            </Button>
          </Form>
          <p className="text-center mt-3 mb-0">
            ¿Ya tenés cuenta? <Link to="/login" state={location.state}>Iniciá sesión</Link>
          </p>
        </Card.Body>
      </Card>
    </Container>
  )
}
