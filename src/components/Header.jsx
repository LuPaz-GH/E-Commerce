import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Container, Dropdown, Modal, Form, Button, Alert, Badge } from 'react-bootstrap'
import { useCart } from '../context/CartContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useConfig } from '../context/ConfigContext.jsx'
import { useZip } from '../context/ZipContext.jsx'
import { useFetch } from '../lib/useFetch.js'
import { api } from '../lib/api.js'
import { formatPrice, normalize, productImage } from '../lib/format.js'

function SearchBox({ products }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [query, setQuery] = useState(params.get('q') ?? '')
  const [open, setOpen] = useState(false)

  // Si cambia la búsqueda en la dirección (por ejemplo, al volver atrás), se actualiza el campo.
  useEffect(() => {
    setQuery(params.get('q') ?? '')
  }, [params])

  const matches = useMemo(() => {
    const q = normalize(query.trim())
    if (q.length < 2) return []
    return products.filter((p) => normalize(`${p.name} ${p.category}`).includes(q)).slice(0, 6)
  }, [query, products])

  const submit = (e) => {
    e.preventDefault()
    setOpen(false)
    const q = query.trim()
    navigate(q ? `/?q=${encodeURIComponent(q)}` : '/')
  }

  return (
    <form className="search-box" onSubmit={submit} role="search">
      <input
        type="search"
        placeholder="Buscar productos, categorías y más..."
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        aria-label="Buscar productos"
      />
      <button type="submit" aria-label="Buscar">
        <i className="bi bi-search"></i>
      </button>
      {open && matches.length > 0 && (
        <ul className="search-suggestions">
          {matches.map((p) => (
            <li key={p.id}>
              {/* onMouseDown evita que el campo pierda el foco antes de hacer clic */}
              <Link to={`/producto/${p.id}`} onMouseDown={(e) => e.preventDefault()} onClick={() => setOpen(false)}>
                <img src={productImage(p)} alt="" />
                <span className="flex-grow-1">{p.name}</span>
                <span className="text-secondary small">{formatPrice(p.price)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </form>
  )
}

function ZipModal({ show, onHide }) {
  const { zip, setZip } = useZip()
  const [value, setValue] = useState(zip)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const quote = await api(`/shipping/quote?zip=${encodeURIComponent(value)}&amount=0`)
      setZip(value.trim(), quote.zone)
      onHide()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal show={show} onHide={onHide} onShow={() => { setValue(zip); setError(null) }} centered>
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton>
          <Modal.Title className="h5">Elegí dónde recibir tus compras</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="text-secondary small">Vas a ver los costos y tiempos de entrega en cada producto.</p>
          <Form.Group controlId="zip-input">
            <Form.Label>Código postal</Form.Label>
            <Form.Control value={value} onChange={(e) => setValue(e.target.value)} placeholder="Ej: 1425" autoFocus required />
          </Form.Group>
          {error && <Alert variant="danger" className="mt-3 mb-0 py-2">{error}</Alert>}
        </Modal.Body>
        <Modal.Footer>
          {zip && (
            <Button variant="link" className="text-secondary me-auto" onClick={() => { setZip(''); onHide() }}>
              Borrar
            </Button>
          )}
          <Button type="submit" disabled={loading}>{loading ? 'Buscando...' : 'Usar'}</Button>
        </Modal.Footer>
      </Form>
    </Modal>
  )
}

export default function Header() {
  const { totalItems } = useCart()
  const { user, logout } = useAuth()
  const { store } = useConfig()
  const { zip, zone } = useZip()
  const { data: products } = useFetch('/products')
  const [zipOpen, setZipOpen] = useState(false)
  const navigate = useNavigate()
  const { pathname, search } = useLocation()

  const categories = useMemo(() => [...new Set((products ?? []).map((p) => p.category))].sort(), [products])

  const cartLink = (
    <Link to="/carrito" className="header-cart" aria-label={`Carrito, ${totalItems} productos`}>
      <i className="bi bi-cart3"></i>
      {totalItems > 0 && <Badge pill className="header-cart-count">{totalItems}</Badge>}
    </Link>
  )

  return (
    <header className="site-header sticky-top">
      <div className="header-main">
        <Container className="d-flex align-items-center gap-3 gap-lg-4">
          <Link to="/" className="brand">
            <i className="bi bi-bag-heart-fill"></i>
            <span className="d-none d-sm-inline">{store.name}</span>
          </Link>
          <SearchBox products={products ?? []} />
          <div className="d-lg-none">{cartLink}</div>
        </Container>
      </div>

      <div className="header-sub">
        <Container className="d-flex align-items-center gap-3">
          <button type="button" className="zip-button" onClick={() => setZipOpen(true)}>
            <i className="bi bi-geo-alt"></i>
            <span>
              <small>{zip ? `Enviar a ${zone || ''}` : 'Enviar a'}</small>
              <strong>{zip ? `CP ${zip}` : 'Ingresá tu código postal'}</strong>
            </span>
          </button>

          <nav className="header-links">
            <Dropdown>
              <Dropdown.Toggle as="button" className="header-link-button">Categorías</Dropdown.Toggle>
              <Dropdown.Menu>
                {categories.map((c) => (
                  <Dropdown.Item key={c} as={Link} to={`/?categoria=${encodeURIComponent(c)}`}>{c}</Dropdown.Item>
                ))}
                <Dropdown.Divider />
                <Dropdown.Item as={Link} to="/?q=">Ver todo</Dropdown.Item>
              </Dropdown.Menu>
            </Dropdown>
            <Link to="/?ofertas=1" className={pathname === '/' && search.includes('ofertas') ? 'active' : ''}>Ofertas</Link>
            <NavLink to="/mis-pedidos">Mis compras</NavLink>
            <NavLink to="/arrepentimiento">Ayuda</NavLink>
          </nav>

          <div className="ms-auto d-flex align-items-center gap-3 header-account">
            {user ? (
              <Dropdown align="end">
                <Dropdown.Toggle as="button" className="header-link-button">
                  <i className="bi bi-person-circle me-1"></i>
                  {user.name.split(' ')[0]}
                </Dropdown.Toggle>
                <Dropdown.Menu>
                  <Dropdown.Item as={Link} to="/mis-pedidos">Mis compras</Dropdown.Item>
                  {user.role === 'admin' && <Dropdown.Item as={Link} to="/admin">Panel de administración</Dropdown.Item>}
                  <Dropdown.Divider />
                  <Dropdown.Item onClick={() => { logout(); navigate('/') }}>Salir</Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown>
            ) : (
              <>
                <Link to="/registro">Creá tu cuenta</Link>
                <Link to="/login">Ingresá</Link>
              </>
            )}
            <div className="d-none d-lg-block">{cartLink}</div>
          </div>
        </Container>
      </div>

      <ZipModal show={zipOpen} onHide={() => setZipOpen(false)} />
    </header>
  )
}
