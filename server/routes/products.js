import { Router } from 'express'
import { db } from '../db.js'
import { HttpError, integer, optionalText } from '../http.js'
import { requireAdmin, requireAuth, optionalAuth } from '../auth.js'
import { listProducts, getProduct, parseProductInput, saveProduct, hasPurchased } from '../services.js'

const router = Router()

router.get('/', (req, res) => res.json(listProducts()))

router.get('/:id', (req, res) => {
  const product = getProduct(Number(req.params.id))
  if (!product) throw new HttpError(404, 'Producto no encontrado.')
  res.json(product)
})

router.post('/', requireAdmin, (req, res) => {
  const id = saveProduct(parseProductInput(req.body))
  res.status(201).json(getProduct(id))
})

router.put('/:id', requireAdmin, (req, res) => {
  const id = saveProduct(parseProductInput(req.body), Number(req.params.id))
  res.json(getProduct(id))
})

router.delete('/:id', requireAdmin, (req, res) => {
  const { changes } = db.prepare('DELETE FROM products WHERE id = ?').run(Number(req.params.id))
  if (!changes) throw new HttpError(404, 'Producto no encontrado.')
  res.status(204).end()
})

// ---------- Reseñas ----------

// "Ana García" -> "Ana G."
const shortName = (name) => {
  const [first, last] = String(name).trim().split(/\s+/)
  return last ? `${first} ${last[0].toUpperCase()}.` : first
}

function productIdOr404(req) {
  const id = Number(req.params.id)
  if (!db.prepare('SELECT 1 FROM products WHERE id = ?').get(id)) throw new HttpError(404, 'Producto no encontrado.')
  return id
}

router.get('/:id/reviews', optionalAuth, (req, res) => {
  const productId = productIdOr404(req)
  const rows = db
    .prepare(
      `SELECT r.id, r.rating, r.comment, r.created_at, r.user_id, u.name AS user_name
       FROM reviews r JOIN users u ON u.id = r.user_id
       WHERE r.product_id = ? ORDER BY r.created_at DESC, r.id DESC`
    )
    .all(productId)
  res.json({
    reviews: rows.map(({ user_id, user_name, ...r }) => ({ ...r, user_name: shortName(user_name), mine: user_id === req.user?.id })),
    canReview: req.user ? hasPurchased(req.user.id, productId) : false,
  })
})

router.post('/:id/reviews', requireAuth, (req, res) => {
  const productId = productIdOr404(req)
  if (!hasPurchased(req.user.id, productId)) {
    throw new HttpError(403, 'Solo podés opinar sobre productos que compraste.')
  }
  const rating = integer(req.body?.rating, 'Elegí una calificación de 1 a 5 estrellas.', { min: 1, max: 5 })
  const comment = optionalText(req.body?.comment, 1000)
  db.prepare(
    `INSERT INTO reviews (product_id, user_id, rating, comment) VALUES (?, ?, ?, ?)
     ON CONFLICT (product_id, user_id) DO UPDATE SET rating = excluded.rating, comment = excluded.comment, created_at = datetime('now')`
  ).run(productId, req.user.id, rating, comment)
  res.status(201).json({ ok: true })
})

// La puede borrar quien la escribió o un administrador.
router.delete('/:id/reviews/:reviewId', requireAuth, (req, res) => {
  const review = db.prepare('SELECT user_id FROM reviews WHERE id = ? AND product_id = ?').get(Number(req.params.reviewId), Number(req.params.id))
  if (!review || (review.user_id !== req.user.id && req.user.role !== 'admin')) throw new HttpError(404, 'Reseña no encontrada.')
  db.prepare('DELETE FROM reviews WHERE id = ?').run(Number(req.params.reviewId))
  res.status(204).end()
})

export default router
