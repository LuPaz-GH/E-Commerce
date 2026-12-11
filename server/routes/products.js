import { Router } from 'express'
import { all, get, run, transaction } from '../db.js'
import { HttpError, integer, optionalText } from '../http.js'
import { requireAdmin, requireAuth, optionalAuth } from '../auth.js'
import { listProducts, getProduct, parseProductInput, saveProduct, hasPurchased } from '../services.js'

const router = Router()

router.get('/', async (req, res) => res.json(await listProducts()))

router.get('/:id', async (req, res) => {
  const product = await getProduct(Number(req.params.id))
  if (!product) throw new HttpError(404, 'Producto no encontrado.')
  res.json(product)
})

router.post('/', requireAdmin, async (req, res) => {
  const id = await saveProduct(parseProductInput(req.body))
  res.status(201).json(await getProduct(id))
})

router.put('/:id', requireAdmin, async (req, res) => {
  const id = await saveProduct(parseProductInput(req.body), Number(req.params.id))
  res.json(await getProduct(id))
})

router.delete('/:id', requireAdmin, async (req, res) => {
  const { changes } = await run('DELETE FROM products WHERE id = ?', [Number(req.params.id)])
  if (!changes) throw new HttpError(404, 'Producto no encontrado.')
  res.status(204).end()
})

// ---------- Reseñas ----------

// "Ana García" -> "Ana G."
const shortName = (name) => {
  const [first, last] = String(name).trim().split(/\s+/)
  return last ? `${first} ${last[0].toUpperCase()}.` : first
}

async function productIdOr404(req) {
  const id = Number(req.params.id)
  if (!(await get('SELECT id FROM products WHERE id = ?', [id]))) throw new HttpError(404, 'Producto no encontrado.')
  return id
}

router.get('/:id/reviews', optionalAuth, async (req, res) => {
  const productId = await productIdOr404(req)
  const rows = await all(
    `SELECT r.id, r.rating, r.comment, r.created_at, r.user_id, u.name AS user_name
     FROM reviews r JOIN users u ON u.id = r.user_id
     WHERE r.product_id = ? ORDER BY r.created_at DESC, r.id DESC`,
    [productId]
  )
  res.json({
    reviews: rows.map(({ user_id, user_name, ...r }) => ({ ...r, user_name: shortName(user_name), mine: user_id === req.user?.id })),
    canReview: req.user ? await hasPurchased(req.user.id, productId) : false,
  })
})

router.post('/:id/reviews', requireAuth, async (req, res) => {
  const productId = await productIdOr404(req)
  if (!(await hasPurchased(req.user.id, productId))) {
    throw new HttpError(403, 'Solo podés opinar sobre productos que compraste.')
  }
  const rating = integer(req.body?.rating, 'Elegí una calificación de 1 a 5 estrellas.', { min: 1, max: 5 })
  const comment = optionalText(req.body?.comment, 1000)
  await transaction(async () => {
    const existing = await get('SELECT id FROM reviews WHERE product_id = ? AND user_id = ? FOR UPDATE', [productId, req.user.id])
    if (existing) {
      await run('UPDATE reviews SET rating = ?, comment = ?, created_at = CURRENT_TIMESTAMP WHERE id = ?', [rating, comment, existing.id])
    } else {
      await run('INSERT INTO reviews (product_id, user_id, rating, comment) VALUES (?, ?, ?, ?)', [productId, req.user.id, rating, comment])
    }
  })
  res.status(201).json({ ok: true })
})

// La puede borrar quien la escribió o un administrador.
router.delete('/:id/reviews/:reviewId', requireAuth, async (req, res) => {
  const review = await get('SELECT user_id FROM reviews WHERE id = ? AND product_id = ?', [Number(req.params.reviewId), Number(req.params.id)])
  if (!review || (review.user_id !== req.user.id && req.user.role !== 'admin')) throw new HttpError(404, 'Reseña no encontrada.')
  await run('DELETE FROM reviews WHERE id = ?', [Number(req.params.reviewId)])
  res.status(204).end()
})

export default router
