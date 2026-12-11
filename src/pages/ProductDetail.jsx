import { useEffect, useMemo, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { Container, Row, Col, Button, Form, Breadcrumb } from 'react-bootstrap'
import { formatPrice, PLACEHOLDER_IMG } from '../lib/format.js'
import { useFetch } from '../lib/useFetch.js'
import { api } from '../lib/api.js'
import { addRecent } from '../lib/recent.js'
import { useCart } from '../context/CartContext.jsx'
import { useConfig } from '../context/ConfigContext.jsx'
import { useZip } from '../context/ZipContext.jsx'
import Loading from '../components/Loading.jsx'
import Stars from '../components/Stars.jsx'
import Reviews from '../components/Reviews.jsx'
import PriceBlock from '../components/PriceBlock.jsx'
import ProductCarousel from '../components/ProductCarousel.jsx'

/** Costo de envío al código postal guardado. */
function ShippingInfo({ amount }) {
  const { zip, setZip } = useZip()
  const { pickupAddress } = useConfig()
  const [quote, setQuote] = useState({ data: null, error: null })
  const [input, setInput] = useState('')

  useEffect(() => {
    if (!zip) {
      setQuote({ data: null, error: null })
      return
    }
    let cancelled = false
    api(`/shipping/quote?zip=${encodeURIComponent(zip)}&amount=${amount}`)
      .then((data) => { if (!cancelled) setQuote({ data, error: null }) })
      .catch((err) => { if (!cancelled) setQuote({ data: null, error: err.message }) })
    return () => { cancelled = true }
  }, [zip, amount])

  const submitZip = async (e) => {
    e.preventDefault()
    try {
      const data = await api(`/shipping/quote?zip=${encodeURIComponent(input)}&amount=${amount}`)
      setZip(input.trim(), data.zone)
    } catch (err) {
      setQuote({ data: null, error: err.message })
    }
  }

  return (
    <div className="buy-shipping">
      <i className="bi bi-truck"></i>
      <div className="flex-grow-1">
        {zip && quote.data ? (
          <>
            <div className={quote.data.free ? 'text-success fw-semibold' : 'fw-semibold'}>
              {quote.data.free ? 'Envío gratis' : `Envío ${formatPrice(quote.data.cost)}`}
              <span className="fw-normal text-secondary"> a {quote.data.zone}</span>
            </div>
            {quote.data.days && <div className="small text-secondary">Llega en {quote.data.days}</div>}
            <button type="button" className="link-button small" onClick={() => setZip('')}>Cambiar código postal ({zip})</button>
          </>
        ) : (
          <>
            <div className="fw-semibold mb-1">Calculá el costo de envío</div>
            <Form onSubmit={submitZip} className="d-flex gap-2">
              <Form.Control size="sm" placeholder="Tu código postal" value={input} onChange={(e) => setInput(e.target.value)} aria-label="Código postal" style={{ maxWidth: 160 }} />
              <Button size="sm" type="submit" variant="outline-primary">Calcular</Button>
            </Form>
            {quote.error && <div className="small text-danger mt-1">{quote.error}</div>}
          </>
        )}
        {pickupAddress && (
          <div className="small text-secondary mt-2"><i className="bi bi-shop me-1"></i>También podés retirarlo gratis en {pickupAddress}</div>
        )}
      </div>
    </div>
  )
}

export default function ProductDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { addItem } = useCart()
  const config = useConfig()
  const { data: product, loading, reload } = useFetch(`/products/${id}`)
  const { data: allProducts } = useFetch('/products')
  const [imageIndex, setImageIndex] = useState(0)
  const [variantId, setVariantId] = useState(null)
  const [quantity, setQuantity] = useState(1)
  const [needsVariant, setNeedsVariant] = useState(false)

  // Al pasar a otro producto, se reinicia la selección.
  useEffect(() => {
    setImageIndex(0)
    setVariantId(null)
    setQuantity(1)
    setNeedsVariant(false)
  }, [id])

  useEffect(() => {
    if (product) addRecent(product.id)
  }, [product])

  const related = useMemo(
    () => (product && allProducts ? allProducts.filter((p) => p.category === product.category && p.id !== product.id) : []),
    [product, allProducts]
  )

  if (loading && !product) return <Loading />

  if (!product) {
    return (
      <Container className="py-5 text-center">
        <h2>Producto no encontrado</h2>
        <Button as={Link} to="/" className="mt-3">Volver a la tienda</Button>
      </Container>
    )
  }

  const images = product.images.length ? product.images : [PLACEHOLDER_IMG]
  const hasVariants = product.variants.length > 0
  const variant = product.variants.find((v) => v.id === variantId) ?? null
  const stock = hasVariants ? (variant ? variant.stock : product.stock) : product.stock
  const soldOut = product.stock <= 0
  const maxQty = Math.min(stock, 10)

  const selectVariant = (v) => {
    setVariantId(v.id)
    setQuantity((q) => Math.min(q, v.stock) || 1)
    setNeedsVariant(false)
  }

  const add = (silent) => {
    if (hasVariants && !variant) {
      setNeedsVariant(true)
      return false
    }
    addItem(product, quantity, variant, { silent })
    return true
  }

  const paymentText = config.mercadopagoEnabled
    ? 'Tarjetas de crédito y débito, Mercado Pago, transferencia o efectivo.'
    : 'Transferencia bancaria o efectivo.'

  return (
    <Container className="py-3">
      <Breadcrumb className="small">
        <Breadcrumb.Item linkAs={Link} linkProps={{ to: '/' }}>Inicio</Breadcrumb.Item>
        <Breadcrumb.Item linkAs={Link} linkProps={{ to: `/?categoria=${encodeURIComponent(product.category)}` }}>{product.category}</Breadcrumb.Item>
        <Breadcrumb.Item active>{product.name}</Breadcrumb.Item>
      </Breadcrumb>

      <div className="product-page">
        <Row className="g-4">
          {/* Galería */}
          <Col lg={7}>
            <div className="gallery">
              {images.length > 1 && (
                <div className="gallery-thumbs">
                  {images.map((src, i) => (
                    <button
                      key={src + i}
                      type="button"
                      className={`gallery-thumb ${i === imageIndex ? 'active' : ''}`}
                      onClick={() => setImageIndex(i)}
                      onMouseEnter={() => setImageIndex(i)}
                      aria-label={`Ver foto ${i + 1}`}
                    >
                      <img src={src} alt="" />
                    </button>
                  ))}
                </div>
              )}
              <div className="gallery-main">
                <img src={images[imageIndex] ?? images[0]} alt={product.name} />
              </div>
            </div>
          </Col>

          {/* Caja de compra */}
          <Col lg={5}>
            <div className="buy-box">
              <div className="small text-secondary mb-1">
                Nuevo{product.sold > 0 && ` | +${product.sold} vendidos`}
              </div>
              <h1 className="product-title">{product.name}</h1>
              {product.rating.count > 0 && (
                <a href="#opiniones" className="rating-link">
                  <span>{product.rating.avg}</span> <Stars value={product.rating.avg} /> <span className="text-secondary">({product.rating.count})</span>
                </a>
              )}

              <div className="my-3">
                <PriceBlock product={product} size="lg" />
              </div>

              {hasVariants && (
                <div className="mb-3">
                  <div className="small mb-2">
                    Opción: <strong>{variant ? variant.name : 'elegí una'}</strong>
                  </div>
                  <div className="d-flex flex-wrap gap-2">
                    {product.variants.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        disabled={v.stock <= 0}
                        onClick={() => selectVariant(v)}
                        className={`variant-chip ${v.id === variantId ? 'active' : ''}`}
                      >
                        {v.name}
                      </button>
                    ))}
                  </div>
                  {needsVariant && <div className="small text-danger mt-2">Elegí una opción para continuar.</div>}
                </div>
              )}

              <ShippingInfo amount={product.price * quantity} />

              {soldOut ? (
                <div className="sold-out-box">
                  <strong>Sin stock</strong>
                  <div className="small text-secondary">Este producto no está disponible por el momento.</div>
                </div>
              ) : (
                <>
                  <div className="fw-semibold mt-3 mb-1">{stock <= 5 ? `¡Últimas ${stock} disponibles!` : 'Stock disponible'}</div>
                  <div className="d-flex align-items-center gap-2 mb-3">
                    <label htmlFor="qty" className="small">Cantidad:</label>
                    <Form.Select id="qty" size="sm" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} style={{ width: 'auto' }}>
                      {Array.from({ length: Math.max(1, maxQty) }, (_, i) => (
                        <option key={i + 1} value={i + 1}>{i + 1} {i === 0 ? 'unidad' : 'unidades'}</option>
                      ))}
                    </Form.Select>
                    <span className="small text-secondary">({stock} disponibles)</span>
                  </div>
                  <div className="d-grid gap-2">
                    <Button size="lg" onClick={() => { if (add(true)) navigate('/checkout') }}>Comprar ahora</Button>
                    <Button size="lg" variant="outline-primary" onClick={() => add(false)}>Agregar al carrito</Button>
                  </div>
                </>
              )}

              <ul className="buy-benefits">
                <li>
                  <i className="bi bi-arrow-counterclockwise"></i>
                  <span><Link to="/arrepentimiento">Devolución gratis.</Link> Tenés 10 días desde que lo recibís.</span>
                </li>
                <li>
                  <i className="bi bi-credit-card"></i>
                  <span>{paymentText}</span>
                </li>
              </ul>
            </div>
          </Col>
        </Row>

        <hr className="my-4" />

        <Row className="g-4">
          <Col lg={7}>
            <h2 className="h4 mb-3">Descripción</h2>
            <p className="text-secondary" style={{ whiteSpace: 'pre-line' }}>{product.description}</p>

            <h2 className="h5 mt-4 mb-3">Características</h2>
            <table className="specs-table">
              <tbody>
                <tr><th>Categoría</th><td>{product.category}</td></tr>
                {hasVariants && <tr><th>Opciones</th><td>{product.variants.map((v) => v.name).join(', ')}</td></tr>}
                <tr><th>Condición</th><td>Nuevo</td></tr>
                <tr><th>Stock</th><td>{soldOut ? 'Sin stock' : `${product.stock} unidades`}</td></tr>
              </tbody>
            </table>
          </Col>
        </Row>

        <hr className="my-4" />

        <div id="opiniones">
          <Reviews productId={product.id} rating={product.rating} onChange={reload} />
        </div>
      </div>

      <div className="mt-5">
        <ProductCarousel title={`Más productos de ${product.category}`} products={related} />
      </div>
    </Container>
  )
}
