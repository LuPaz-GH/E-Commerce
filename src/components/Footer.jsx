import { Container, Row, Col } from 'react-bootstrap'
import { Link } from 'react-router-dom'
import { useConfig } from '../context/ConfigContext.jsx'

export default function Footer() {
  const { store } = useConfig()

  return (
    <footer className="site-footer pt-5 pb-4 mt-5">
      <Container>
        <Row className="g-4">
          <Col md={4}>
            <h2 className="h4 fw-bold"><i className="bi bi-bag-heart-fill me-2" style={{ color: "var(--accent)" }}></i>{store.name}</h2>
            {store.legalName && <div className="small text-secondary">{store.legalName}</div>}
            {store.cuit && <div className="small text-secondary">CUIT {store.cuit}</div>}
            {store.address && <div className="small text-secondary">{store.address}</div>}
          </Col>
          <Col md={4}>
            <h2 className="footer-title mb-3">Contacto</h2>
            <ul className="list-unstyled small mb-0">
              {store.email && (
                <li><a href={`mailto:${store.email}`}><i className="bi bi-envelope me-2"></i>{store.email}</a></li>
              )}
              {store.phone && (
                <li>
                  {/* Si hay WhatsApp, el teléfono también abre WhatsApp; si no, llama. */}
                  <a
                    href={store.whatsapp ? `https://wa.me/${store.whatsapp}` : `tel:${store.phone.replace(/[^\d+]/g, '')}`}
                    {...(store.whatsapp ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  >
                    <i className="bi bi-telephone me-2"></i>{store.phone}
                  </a>
                </li>
              )}
              {store.whatsapp && (
                <li>
                  <a href={`https://wa.me/${store.whatsapp}`} target="_blank" rel="noopener noreferrer">
                    <i className="bi bi-whatsapp me-2"></i>WhatsApp
                  </a>
                </li>
              )}
            </ul>
          </Col>
          <Col md={4}>
            <h2 className="footer-title mb-3">Información</h2>
            <ul className="list-unstyled small">
              <li><Link to="/terminos">Términos y condiciones</Link></li>
              <li><Link to="/privacidad">Política de privacidad</Link></li>
              <li>
                <a href="https://www.argentina.gob.ar/produccion/defensadelconsumidor/formulario" target="_blank" rel="noopener noreferrer">
                  Defensa de las y los consumidores. Para reclamos ingrese aquí
                </a>
              </li>
            </ul>
            <Link to="/arrepentimiento" className="btn btn-outline-primary btn-sm">
              <i className="bi bi-arrow-counterclockwise me-2"></i>Botón de arrepentimiento
            </Link>
          </Col>
        </Row>
        <hr className="my-4" style={{ borderColor: "var(--line)", opacity: 1 }} />
        <div className="small text-secondary">© {new Date().getFullYear()} {store.name}. Todos los derechos reservados.</div>
      </Container>
    </footer>
  )
}
