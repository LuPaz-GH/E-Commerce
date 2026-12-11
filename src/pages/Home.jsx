import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Container, Row, Col, Form, Button, Alert, Carousel, Collapse, InputGroup } from 'react-bootstrap'
import ProductCard, { ProductCardSkeleton } from '../components/ProductCard.jsx'
import ProductCarousel from '../components/ProductCarousel.jsx'
import { useFetch } from '../lib/useFetch.js'
import { useConfig } from '../context/ConfigContext.jsx'
import { formatPrice, normalize, productImage } from '../lib/format.js'
import { discountPercent, hasFreeShipping } from '../lib/pricing.js'
import { getRecent } from '../lib/recent.js'

const FILTER_KEYS = ['q', 'categoria', 'ofertas', 'envio', 'stock', 'min', 'max', 'orden']

export default function Home() {
  const { data, loading, error } = useFetch('/products')
  const [params] = useSearchParams()
  const products = data ?? []

  if (error) {
    return (
      <Container className="py-5">
        <Alert variant="danger">No se pudieron cargar los productos: {error}</Alert>
      </Container>
    )
  }

  return FILTER_KEYS.some((k) => params.has(k))
    ? <Results products={products} loading={loading} />
    : <Landing products={products} loading={loading} />
}

// ---------------------------------------------------------------------------
// Portada
// ---------------------------------------------------------------------------
function Landing({ products, loading }) {
  const config = useConfig()

  const offers = useMemo(
    () => products.filter((p) => discountPercent(p) > 0).sort((a, b) => discountPercent(b) - discountPercent(a)),
    [products]
  )
  // Una muestra variada (no los 100+ productos en una sola fila).
  const discover = useMemo(() => products.filter((_, i) => i % 5 === 0).slice(0, 20), [products])
  const bestSellers = useMemo(() => products.filter((p) => p.sold > 0).sort((a, b) => b.sold - a.sold), [products])
  const recent = useMemo(() => getRecent().map((id) => products.find((p) => p.id === id)).filter(Boolean), [products])
  const categories = useMemo(() => {
    const names = [...new Set(products.map((p) => p.category))]
    return names.map((name) => {
      const items = products.filter((p) => p.category === name)
      return { name, count: items.length, image: productImage(items.find((p) => p.images?.length) ?? items[0]) }
    })
  }, [products])

  // Los banners solo anuncian lo que la tienda realmente ofrece.
  const slides = useMemo(() => {
    const list = []
    const maxOff = Math.max(0, ...products.map(discountPercent))
    if (maxOff > 0) {
      list.push({ eyebrow: 'Ofertas de la semana', title: `Hasta ${maxOff}% OFF`, text: 'En productos seleccionados, por tiempo limitado.', cta: 'Ver ofertas', to: '/?ofertas=1', image: productImage(offers[0]) })
    }
    if (config.installments > 1) {
      list.push({ eyebrow: 'Pagá como quieras', title: `${config.installments} cuotas sin interés`, text: 'En todos los productos de la tienda.', cta: 'Ver productos', to: '/?q=', image: productImage(products[1]) })
    }
    if (config.freeShippingFrom > 0) {
      list.push({ eyebrow: 'Envíos', title: 'Envío gratis', text: `En compras desde ${formatPrice(config.freeShippingFrom)}.`, cta: 'Empezar a comprar', to: '/?q=', image: productImage(products[3]) })
    }
    if (list.length === 0 && products.length) {
      list.push({ eyebrow: 'Nueva temporada', title: 'Lo nuevo ya llegó', text: 'Descubrí todos nuestros productos.', cta: 'Ver productos', to: '/?q=', image: productImage(products[0]) })
    }
    return list
  }, [products, offers, config])

  const paymentText = config.mercadopagoEnabled
    ? 'Tarjetas de crédito y débito, Mercado Pago, transferencia o efectivo.'
    : 'Transferencia bancaria o efectivo.'

  const benefits = [
    { icon: 'credit-card', title: 'Medios de pago', text: paymentText },
    config.freeShippingFrom > 0
      ? { icon: 'truck', title: 'Envío gratis', text: `En compras desde ${formatPrice(config.freeShippingFrom)}.` }
      : { icon: 'truck', title: 'Envíos a domicilio', text: 'Calculá el costo con tu código postal.' },
    { icon: 'arrow-counterclockwise', title: 'Devolución gratis', text: 'Tenés 10 días desde que lo recibís.', to: '/arrepentimiento' },
    config.pickupAddress
      ? { icon: 'shop', title: 'Retiro en el local', text: config.pickupAddress }
      : { icon: 'box-seam', title: 'Seguí tu compra', text: 'Mirá el estado de tus pedidos en "Mis compras".', to: '/mis-pedidos' },
  ]

  return (
    <>
      {/* Banners */}
      <section className="banner-area">
        {loading ? (
          <div className="banner skeleton" />
        ) : (
          <Carousel interval={6000} indicators={slides.length > 1} controls={slides.length > 1} className="banner-carousel">
            {slides.map((s) => (
              <Carousel.Item key={s.title}>
                <div className="banner">
                  <img src={s.image} alt="" className="banner-image" />
                  <Container className="banner-content">
                    <span className="eyebrow mb-3">{s.eyebrow}</span>
                    <h1 className="banner-title">{s.title}</h1>
                    <p className="banner-text">{s.text}</p>
                    <Button as={Link} to={s.to} size="lg">
                      {s.cta} <i className="bi bi-arrow-right ms-1"></i>
                    </Button>
                  </Container>
                </div>
              </Carousel.Item>
            ))}
          </Carousel>
        )}
      </section>

      <Container>
        {/* Beneficios */}
        <section className="benefits mb-5">
          {benefits.map((b) => {
            const content = (
              <>
                <i className={`bi bi-${b.icon}`}></i>
                <div>
                  <div className="fw-semibold">{b.title}</div>
                  <div className="small text-secondary">{b.text}</div>
                </div>
              </>
            )
            return b.to ? (
              <Link key={b.title} to={b.to} className="benefit">{content}</Link>
            ) : (
              <div key={b.title} className="benefit">{content}</div>
            )
          })}
        </section>

        <ProductCarousel title="Ofertas" products={offers} loading={loading} moreLink="/?ofertas=1" />

        {/* Categorías */}
        {categories.length > 0 && (
          <section className="mb-5">
            <h2 className="shelf-title mb-3">Categorías</h2>
            <div className="category-grid">
              {categories.map((c) => (
                <Link key={c.name} to={`/?categoria=${encodeURIComponent(c.name)}`} className="category-tile">
                  <img src={c.image} alt="" loading="lazy" />
                  <div className="category-tile-label">
                    <span>{c.name}</span>
                    <small>{c.count} {c.count === 1 ? 'producto' : 'productos'}</small>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        <ProductCarousel title="Más vendidos" products={bestSellers} />
        <ProductCarousel title="Visto recientemente" products={recent} />
        <ProductCarousel title="Descubrí más productos" products={discover} loading={loading} moreLink="/?q=" />
      </Container>
    </>
  )
}

// ---------------------------------------------------------------------------
// Resultados de búsqueda / categoría, con filtros
// ---------------------------------------------------------------------------
const SORTS = {
  relevancia: 'Más relevantes',
  'menor-precio': 'Menor precio',
  'mayor-precio': 'Mayor precio',
  descuento: 'Mayor descuento',
  vendidos: 'Más vendidos',
}

const PRICE_RANGES = [
  { label: 'Hasta $20.000', min: '', max: '20000' },
  { label: '$20.000 a $50.000', min: '20000', max: '50000' },
  { label: 'Más de $50.000', min: '50000', max: '' },
]

function Results({ products, loading }) {
  const { freeShippingFrom } = useConfig()
  const [params, setParams] = useSearchParams()
  const [showFilters, setShowFilters] = useState(false)
  const [priceForm, setPriceForm] = useState({ min: params.get('min') ?? '', max: params.get('max') ?? '' })

  const q = params.get('q') ?? ''
  const category = params.get('categoria') ?? ''
  const onlyOffers = params.get('ofertas') === '1'
  const onlyFree = params.get('envio') === '1'
  const onlyStock = params.get('stock') === '1'
  const min = Number(params.get('min')) || 0
  const max = Number(params.get('max')) || 0
  const sort = SORTS[params.get('orden')] ? params.get('orden') : 'relevancia'

  const update = (changes) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value === '' || value === null || value === false) next.delete(key)
      else next.set(key, value === true ? '1' : value)
    }
    // Siempre dejamos al menos un parámetro para seguir en la vista de resultados.
    if (![...next.keys()].length) next.set('q', '')
    setParams(next)
  }

  // Coincidencias con la búsqueda (sin otros filtros), para contar por categoría.
  const searched = useMemo(() => {
    const term = normalize(q.trim())
    return term ? products.filter((p) => normalize(`${p.name} ${p.category} ${p.description}`).includes(term)) : products
  }, [products, q])

  const results = useMemo(() => {
    const list = searched.filter(
      (p) =>
        (!category || p.category === category) &&
        (!onlyOffers || discountPercent(p) > 0) &&
        (!onlyFree || hasFreeShipping(p, freeShippingFrom)) &&
        (!onlyStock || p.stock > 0) &&
        (!min || p.price >= min) &&
        (!max || p.price <= max)
    )
    const sorters = {
      'menor-precio': (a, b) => a.price - b.price,
      'mayor-precio': (a, b) => b.price - a.price,
      descuento: (a, b) => discountPercent(b) - discountPercent(a),
      vendidos: (a, b) => b.sold - a.sold,
    }
    return sorters[sort] ? [...list].sort(sorters[sort]) : list
  }, [searched, category, onlyOffers, onlyFree, onlyStock, min, max, sort, freeShippingFrom])

  const categoryCounts = useMemo(() => {
    const counts = {}
    for (const p of searched) counts[p.category] = (counts[p.category] ?? 0) + 1
    return Object.entries(counts).sort((a, b) => a[0].localeCompare(b[0]))
  }, [searched])

  const title = q ? `"${q}"` : category || (onlyOffers ? 'Ofertas' : 'Todos los productos')

  const chips = [
    q && { label: `"${q}"`, clear: { q: '' } },
    category && { label: category, clear: { categoria: '' } },
    onlyOffers && { label: 'En oferta', clear: { ofertas: '' } },
    onlyFree && { label: 'Envío gratis', clear: { envio: '' } },
    onlyStock && { label: 'Con stock', clear: { stock: '' } },
    (min || max) && { label: `${min ? formatPrice(min) : '$0'} – ${max ? formatPrice(max) : 'más'}`, clear: { min: '', max: '' } },
  ].filter(Boolean)

  const applyPrice = (e) => {
    e.preventDefault()
    update({ min: priceForm.min, max: priceForm.max })
  }

  const sidebar = (
    <aside className="filters">
      <section>
        <h3>Categorías</h3>
        <ul className="list-unstyled mb-0">
          {categoryCounts.map(([name, count]) => (
            <li key={name}>
              <button type="button" className={`filter-link ${category === name ? 'active' : ''}`} onClick={() => update({ categoria: category === name ? '' : name })}>
                {name} <span className="text-secondary">({count})</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3>Precio</h3>
        <ul className="list-unstyled mb-2">
          {PRICE_RANGES.map((r) => (
            <li key={r.label}>
              <button
                type="button"
                className={`filter-link ${params.get('min') === (r.min || null) && params.get('max') === (r.max || null) ? 'active' : ''}`}
                onClick={() => {
                  setPriceForm({ min: r.min, max: r.max })
                  update({ min: r.min, max: r.max })
                }}
              >
                {r.label}
              </button>
            </li>
          ))}
        </ul>
        <Form onSubmit={applyPrice}>
          <InputGroup size="sm">
            <Form.Control type="number" min={0} placeholder="Mínimo" value={priceForm.min} onChange={(e) => setPriceForm({ ...priceForm, min: e.target.value })} aria-label="Precio mínimo" />
            <Form.Control type="number" min={0} placeholder="Máximo" value={priceForm.max} onChange={(e) => setPriceForm({ ...priceForm, max: e.target.value })} aria-label="Precio máximo" />
            <Button type="submit" variant="outline-primary" aria-label="Aplicar precio"><i className="bi bi-chevron-right"></i></Button>
          </InputGroup>
        </Form>
      </section>

      <section>
        <h3>Filtrar por</h3>
        <Form.Check type="switch" id="f-offers" label="En oferta" checked={onlyOffers} onChange={(e) => update({ ofertas: e.target.checked })} />
        {freeShippingFrom > 0 && (
          <Form.Check type="switch" id="f-free" label="Envío gratis" checked={onlyFree} onChange={(e) => update({ envio: e.target.checked })} />
        )}
        <Form.Check type="switch" id="f-stock" label="Solo con stock" checked={onlyStock} onChange={(e) => update({ stock: e.target.checked })} />
      </section>
    </aside>
  )

  return (
    <Container className="py-4">
      <Row className="g-4">
        <Col lg={3}>
          <div className="mb-3">
            <h1 className="h4 fw-semibold mb-1 text-break">{title}</h1>
            <div className="text-secondary small">{loading ? 'Buscando...' : `${results.length} ${results.length === 1 ? 'resultado' : 'resultados'}`}</div>
          </div>
          <Button variant="outline-secondary" size="sm" className="d-lg-none mb-2" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}>
            <i className="bi bi-funnel me-1"></i>Filtros
          </Button>
          <Collapse in={showFilters} className="d-lg-block">
            <div>{sidebar}</div>
          </Collapse>
        </Col>

        <Col lg={9}>
          <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
            {chips.map((c) => (
              <button key={c.label} type="button" className="filter-chip" onClick={() => update(c.clear)}>
                {c.label} <i className="bi bi-x"></i>
              </button>
            ))}
            <div className="ms-auto d-flex align-items-center gap-2">
              <label htmlFor="sort" className="small text-secondary text-nowrap">Ordenar por</label>
              <Form.Select id="sort" size="sm" value={sort} onChange={(e) => update({ orden: e.target.value === 'relevancia' ? '' : e.target.value })}>
                {Object.entries(SORTS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </Form.Select>
            </div>
          </div>

          {loading ? (
            <div className="results-grid">
              {Array.from({ length: 8 }, (_, i) => <ProductCardSkeleton key={i} />)}
            </div>
          ) : results.length === 0 ? (
            <div className="empty-results">
              <i className="bi bi-search"></i>
              <h2 className="h5">No hay productos que coincidan con tu búsqueda.</h2>
              <ul className="text-secondary small mb-3">
                <li>Revisá la ortografía de la palabra.</li>
                <li>Utilizá palabras más genéricas o menos palabras.</li>
                <li>Quitá algunos filtros.</li>
              </ul>
              <Button as={Link} to="/?q=" variant="outline-primary">Ver todos los productos</Button>
            </div>
          ) : (
            <div className="results-grid">
              {results.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          )}
        </Col>
      </Row>
    </Container>
  )
}
