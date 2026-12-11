import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Table, Button, Modal, Form, Row, Col, Alert, Card, Badge, InputGroup, Spinner } from 'react-bootstrap'
import { api } from '../../lib/api.js'
import { useFetch } from '../../lib/useFetch.js'
import { formatPrice, productImage } from '../../lib/format.js'
import Loading from '../../components/Loading.jsx'
import ImportProducts from './ImportProducts.jsx'

const emptyProduct = { name: '', category: '', price: '', compare_at_price: '', stock: '', images: [], variants: [], description: '' }

function StockBadge({ stock }) {
  if (stock === 0) return <Badge bg="danger">0</Badge>
  if (stock <= 5) return <Badge bg="warning" text="dark">{stock}</Badge>
  return stock
}

/** Fotos del producto: subir archivos, agregar por link, quitar y elegir la principal. */
function ImagesEditor({ images, onChange }) {
  const [uploading, setUploading] = useState(false)
  const [url, setUrl] = useState('')
  const [error, setError] = useState(null)

  const handleFiles = async (e) => {
    const files = [...e.target.files]
    e.target.value = ''
    if (!files.length) return
    setUploading(true)
    setError(null)
    try {
      const data = new FormData()
      files.forEach((f) => data.append('images', f))
      const { urls } = await api('/admin/uploads', { method: 'POST', body: data })
      onChange([...images, ...urls].slice(0, 10))
    } catch (err) {
      setError(err.message)
    } finally {
      setUploading(false)
    }
  }

  const addUrl = () => {
    if (!/^https?:\/\/\S+$/.test(url.trim())) return setError('Ingresá un link que empiece con https://')
    setError(null)
    onChange([...images, url.trim()].slice(0, 10))
    setUrl('')
  }

  const move = (index, delta) => {
    const next = [...images]
    const [item] = next.splice(index, 1)
    next.splice(index + delta, 0, item)
    onChange(next)
  }

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 mb-2">
        {images.map((src, i) => (
          <div key={src + i} className="position-relative border rounded p-1 text-center" style={{ width: 104 }}>
            <img src={src} alt="" className="rounded" width={94} height={70} style={{ objectFit: 'cover' }} />
            {i === 0 && <Badge bg="primary" className="position-absolute top-0 start-0 m-1">Principal</Badge>}
            <div className="d-flex justify-content-center gap-1 mt-1">
              <Button size="sm" variant="dark" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Mover a la izquierda">
                <i className="bi bi-chevron-left"></i>
              </Button>
              <Button size="sm" variant="dark" onClick={() => onChange(images.filter((_, j) => j !== i))} aria-label="Quitar foto">
                <i className="bi bi-x-lg text-danger"></i>
              </Button>
              <Button size="sm" variant="dark" disabled={i === images.length - 1} onClick={() => move(i, 1)} aria-label="Mover a la derecha">
                <i className="bi bi-chevron-right"></i>
              </Button>
            </div>
          </div>
        ))}
      </div>
      <div className="d-flex flex-wrap gap-2 align-items-center">
        <Form.Label className={`btn btn-outline-primary btn-sm mb-0 ${uploading || images.length >= 10 ? 'disabled' : ''}`}>
          {uploading ? <Spinner size="sm" className="me-2" /> : <i className="bi bi-upload me-2"></i>}
          Subir fotos
          <Form.Control type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={handleFiles} disabled={uploading} />
        </Form.Label>
        <InputGroup size="sm" style={{ maxWidth: 360 }}>
          <Form.Control placeholder="...o pegá un link https://" value={url} onChange={(e) => setUrl(e.target.value)} aria-label="Link de la imagen" />
          <Button variant="outline-secondary" onClick={addUrl} disabled={!url.trim()}>Agregar</Button>
        </InputGroup>
      </div>
      <Form.Text>Hasta 10 fotos de 5 MB cada una (JPG, PNG, WEBP o GIF). La primera es la principal.</Form.Text>
      {error && <div className="text-danger small mt-1">{error}</div>}
    </div>
  )
}

/** Variantes (talle, color...) con su propio stock. */
function VariantsEditor({ variants, onChange }) {
  const update = (i, field, value) => onChange(variants.map((v, j) => (j === i ? { ...v, [field]: value } : v)))

  return (
    <div>
      {variants.map((v, i) => (
        <InputGroup key={v.id ?? `new-${i}`} size="sm" className="mb-2">
          <Form.Control placeholder="Ej: Talle M / Rojo" required value={v.name} onChange={(e) => update(i, 'name', e.target.value)} aria-label="Nombre de la opción" />
          <InputGroup.Text>Stock</InputGroup.Text>
          <Form.Control type="number" min={0} step={1} required style={{ maxWidth: 100 }} value={v.stock} onChange={(e) => update(i, 'stock', e.target.value)} aria-label="Stock de la opción" />
          <Button variant="outline-danger" onClick={() => onChange(variants.filter((_, j) => j !== i))} aria-label="Quitar opción">
            <i className="bi bi-trash"></i>
          </Button>
        </InputGroup>
      ))}
      <Button size="sm" variant="outline-secondary" onClick={() => onChange([...variants, { name: '', stock: '' }])}>
        <i className="bi bi-plus-lg me-1"></i>Agregar opción
      </Button>
      <Form.Text className="d-block">
        Usalas si el producto viene en talles, colores, etc. Cada opción tiene su propio stock y el cliente tiene que elegir una.
      </Form.Text>
    </div>
  )
}

export default function AdminProducts() {
  const { data: products, loading, error, reload } = useFetch('/products')
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState(null)
  const [actionError, setActionError] = useState(null)
  const [search, setSearch] = useState('')
  const [importing, setImporting] = useState(false)

  const categories = useMemo(() => [...new Set((products ?? []).map((p) => p.category))], [products])
  const visible = (products ?? []).filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))

  const openForm = (product = emptyProduct) => {
    setFormError(null)
    setEditing({ ...structuredClone(product), compare_at_price: product.compare_at_price ?? '' })
  }

  const set = (field, value) => setEditing((p) => ({ ...p, [field]: value }))

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    setFormError(null)
    const body = {
      ...editing,
      price: Number(editing.price),
      compare_at_price: editing.compare_at_price === '' ? null : Number(editing.compare_at_price),
      stock: Number(editing.stock || 0),
      variants: editing.variants.map((v) => ({ ...v, stock: Number(v.stock) })),
    }
    try {
      if (editing.id) await api(`/products/${editing.id}`, { method: 'PUT', body })
      else await api('/products', { method: 'POST', body })
      setEditing(null)
      reload()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (product) => {
    if (!window.confirm(`¿Eliminar "${product.name}"? Esta acción no se puede deshacer.`)) return
    setActionError(null)
    try {
      await api(`/products/${product.id}`, { method: 'DELETE' })
      reload()
    } catch (err) {
      setActionError(err.message)
    }
  }

  if (loading && !products) return <Loading />
  if (error) return <Alert variant="danger">{error}</Alert>

  return (
    <>
      <div className="d-flex justify-content-between align-items-center gap-2 mb-3">
        <Form.Control placeholder="Buscar producto..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ maxWidth: 280 }} aria-label="Buscar producto" />
        <div className="d-flex gap-2">
          <Button variant="outline-primary" onClick={() => setImporting(true)} className="text-nowrap">
            <i className="bi bi-file-earmark-excel me-2"></i>Importar desde Excel
          </Button>
          <Button onClick={() => openForm()} className="text-nowrap">
            <i className="bi bi-plus-lg me-2"></i>Nuevo producto
          </Button>
        </div>
      </div>
      {actionError && <Alert variant="danger">{actionError}</Alert>}
      <div className="small text-secondary mb-2">{visible.length} de {(products ?? []).length} productos</div>
      <ImportProducts show={importing} onHide={() => setImporting(false)} onDone={reload} />

      <Card className="shadow-sm border-0">
        <Table responsive hover className="mb-0 align-middle">
          <thead>
            <tr>
              <th></th>
              <th>Nombre</th>
              <th>Categoría</th>
              <th className="text-end">Precio</th>
              <th className="text-end">Stock</th>
              <th className="text-end">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((p) => (
              <tr key={p.id}>
                <td style={{ width: 70 }}>
                  <img src={productImage(p)} alt="" className="rounded" width={56} height={56} style={{ objectFit: 'cover' }} />
                </td>
                <td>
                  <Link to={`/producto/${p.id}`} className="text-decoration-none">{p.name}</Link>
                  {p.variants.length > 0 && (
                    <div className="small text-muted">
                      {p.variants.map((v) => (
                        <span key={v.id} className={`me-2 ${v.stock === 0 ? 'text-danger' : ''}`}>{v.name}: {v.stock}</span>
                      ))}
                    </div>
                  )}
                </td>
                <td>{p.category}</td>
                <td className="text-end">
                  {p.compare_at_price > p.price && <div className="small text-secondary text-decoration-line-through">{formatPrice(p.compare_at_price)}</div>}
                  {formatPrice(p.price)}
                </td>
                <td className="text-end"><StockBadge stock={p.stock} /></td>
                <td className="text-end text-nowrap">
                  <Button size="sm" variant="outline-primary" className="me-2" onClick={() => openForm(p)} aria-label="Editar">
                    <i className="bi bi-pencil"></i>
                  </Button>
                  <Button size="sm" variant="outline-danger" onClick={() => handleDelete(p)} aria-label="Eliminar">
                    <i className="bi bi-trash"></i>
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      <Modal show={!!editing} onHide={() => setEditing(null)} size="lg">
        {editing && (
          <Form onSubmit={handleSave}>
            <Modal.Header closeButton>
              <Modal.Title className="h5">{editing.id ? 'Editar producto' : 'Nuevo producto'}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
              {formError && <Alert variant="danger">{formError}</Alert>}
              <Row className="g-3">
                <Form.Group as={Col} md={8} controlId="p-name">
                  <Form.Label>Nombre</Form.Label>
                  <Form.Control required value={editing.name} onChange={(e) => set('name', e.target.value)} />
                </Form.Group>
                <Form.Group as={Col} md={4} controlId="p-category">
                  <Form.Label>Categoría</Form.Label>
                  <Form.Control required list="category-options" value={editing.category} onChange={(e) => set('category', e.target.value)} />
                  <datalist id="category-options">
                    {categories.map((c) => <option key={c} value={c} />)}
                  </datalist>
                </Form.Group>
                <Form.Group as={Col} md={4} controlId="p-price">
                  <Form.Label>Precio (ARS)</Form.Label>
                  <Form.Control type="number" min={1} step={1} required value={editing.price} onChange={(e) => set('price', e.target.value)} />
                </Form.Group>
                <Form.Group as={Col} md={4} controlId="p-compare">
                  <Form.Label>Precio anterior (opcional)</Form.Label>
                  <Form.Control type="number" min={1} step={1} value={editing.compare_at_price} onChange={(e) => set('compare_at_price', e.target.value)} placeholder="Sin oferta" />
                  <Form.Text>Si lo completás, se muestra tachado con el % de descuento.</Form.Text>
                </Form.Group>
                <Form.Group as={Col} md={4} controlId="p-stock">
                  <Form.Label>Stock</Form.Label>
                  {editing.variants.length ? (
                    <Form.Control disabled value={`${editing.variants.reduce((a, v) => a + (Number(v.stock) || 0), 0)} (suma de las opciones)`} />
                  ) : (
                    <Form.Control type="number" min={0} step={1} required value={editing.stock} onChange={(e) => set('stock', e.target.value)} />
                  )}
                </Form.Group>
                <Col md={12}>
                  <Form.Label className="d-block">Fotos</Form.Label>
                  <ImagesEditor images={editing.images} onChange={(images) => set('images', images)} />
                </Col>
                <Col md={12}>
                  <Form.Label className="d-block">Opciones (talles, colores...)</Form.Label>
                  <VariantsEditor variants={editing.variants} onChange={(variants) => set('variants', variants)} />
                </Col>
                <Form.Group as={Col} md={12} controlId="p-description">
                  <Form.Label>Descripción</Form.Label>
                  <Form.Control as="textarea" rows={4} value={editing.description} onChange={(e) => set('description', e.target.value)} />
                </Form.Group>
              </Row>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="secondary" onClick={() => setEditing(null)}>Cancelar</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</Button>
            </Modal.Footer>
          </Form>
        )}
      </Modal>
    </>
  )
}
