import { Link } from 'react-router-dom'
import { Container, Button } from 'react-bootstrap'

export default function NotFound() {
  return (
    <Container className="py-5 text-center">
      <h1 className="display-1 fw-bold text-muted">404</h1>
      <p className="lead">La página que buscás no existe.</p>
      <Button as={Link} to="/">Volver al inicio</Button>
    </Container>
  )
}
