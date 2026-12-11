import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Card, Form, Button, Alert } from 'react-bootstrap'
import { api } from '../lib/api.js'
import { useFetch } from '../lib/useFetch.js'
import { formatDate } from '../lib/format.js'
import { useAuth } from '../context/AuthContext.jsx'
import Stars, { StarInput } from './Stars.jsx'
import Loading from './Loading.jsx'

export default function Reviews({ productId, rating, onChange }) {
  const { user } = useAuth()
  const location = useLocation()
  // Se vuelve a pedir al iniciar o cerrar sesión, para saber si el usuario puede opinar.
  const { data, loading, reload } = useFetch(`/products/${productId}/reviews?u=${user?.id ?? ''}`)
  const [form, setForm] = useState({ rating: 0, comment: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const mine = data?.reviews.find((r) => r.mine)
  useEffect(() => {
    if (mine) setForm({ rating: mine.rating, comment: mine.comment })
  }, [mine?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = () => {
    reload()
    onChange?.()
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.rating) return setError('Elegí una calificación.')
    setSaving(true)
    setError(null)
    try {
      await api(`/products/${productId}/reviews`, { method: 'POST', body: form })
      refresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (review) => {
    if (!window.confirm('¿Eliminar esta reseña?')) return
    try {
      await api(`/products/${productId}/reviews/${review.id}`, { method: 'DELETE' })
      if (review.mine) setForm({ rating: 0, comment: '' })
      refresh()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <section className="mt-5">
      <h2 className="h4 mb-3">Opiniones del producto</h2>

      {loading && !data ? (
        <Loading />
      ) : (
        <>
          {rating?.count > 0 && data?.reviews.length > 0 && (
            <div className="rating-summary mb-4">
              <div className="rating-summary-score">
                <div className="rating-summary-avg">{rating.avg}</div>
                <Stars value={rating.avg} />
                <div className="small text-secondary mt-1">{rating.count} {rating.count === 1 ? 'calificación' : 'calificaciones'}</div>
              </div>
              <div className="rating-summary-bars">
                {[5, 4, 3, 2, 1].map((n) => {
                  const count = data.reviews.filter((r) => r.rating === n).length
                  return (
                    <div key={n} className="rating-bar">
                      <div className="rating-bar-track">
                        <div className="rating-bar-fill" style={{ width: `${(count / data.reviews.length) * 100}%` }} />
                      </div>
                      <span className="small text-secondary">{n} <i className="bi bi-star-fill"></i></span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {data?.canReview ? (
            <Card className="border-0 shadow-sm mb-4">
              <Card.Body>
                <Form onSubmit={handleSubmit}>
                  <Form.Label className="fw-semibold">{mine ? 'Editá tu opinión' : '¿Qué te pareció este producto?'}</Form.Label>
                  <StarInput value={form.rating} onChange={(rating) => setForm({ ...form, rating })} />
                  <Form.Control
                    as="textarea"
                    rows={3}
                    maxLength={1000}
                    className="my-2"
                    placeholder="Contanos tu experiencia (opcional)"
                    value={form.comment}
                    onChange={(e) => setForm({ ...form, comment: e.target.value })}
                  />
                  {error && <Alert variant="danger" className="py-2">{error}</Alert>}
                  <Button type="submit" disabled={saving}>{saving ? 'Guardando...' : mine ? 'Actualizar opinión' : 'Publicar opinión'}</Button>
                </Form>
              </Card.Body>
            </Card>
          ) : (
            <p className="text-muted small">
              {user ? (
                'Podés dejar tu opinión después de comprar este producto.'
              ) : (
                <>
                  <Link to="/login" state={{ from: location.pathname }}>Iniciá sesión</Link> para dejar tu opinión si compraste este producto.
                </>
              )}
            </p>
          )}

          {data?.reviews.length === 0 ? (
            <p className="text-muted">Todavía no hay opiniones.</p>
          ) : (
            data?.reviews.map((r) => (
              <div key={r.id} className="border-bottom py-3">
                <div className="d-flex justify-content-between align-items-start">
                  <div>
                    <Stars value={r.rating} /> <strong className="ms-1">{r.user_name}</strong>
                    <span className="text-muted small ms-2">{formatDate(r.created_at)}</span>
                  </div>
                  {(r.mine || user?.role === 'admin') && (
                    <Button variant="link" size="sm" className="text-danger p-0" onClick={() => handleDelete(r)} aria-label="Eliminar reseña">
                      <i className="bi bi-trash"></i>
                    </Button>
                  )}
                </div>
                {r.comment && <p className="mb-0 mt-2">{r.comment}</p>}
              </div>
            ))
          )}
        </>
      )}
    </section>
  )
}
