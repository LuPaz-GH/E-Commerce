import crypto from 'node:crypto'
import fs from 'node:fs'
import { Router } from 'express'
import multer from 'multer'
import { db } from '../db.js'
import { HttpError, requiredText, optionalText, integer } from '../http.js'
import { requireAdmin } from '../auth.js'
import { ORDER_STATUSES, getOrder, getUser, cancelOrder, prepareImport, runImport } from '../services.js'
import { getSettings, parseSettings, saveSettings } from '../settings.js'
import { sendOrderPaid, sendOrderStatus } from '../email.js'
import { UPLOADS_DIR } from '../config.js'

const router = Router()
router.use(requireAdmin)

// ---------- Pedidos ----------
router.get('/orders', (req, res) => {
  const rows = db
    .prepare('SELECT o.id, u.name AS customer_name, u.email AS customer_email FROM orders o JOIN users u ON u.id = o.user_id ORDER BY o.id DESC')
    .all()
  res.json(rows.map((r) => ({ ...getOrder(r.id), customer_name: r.customer_name, customer_email: r.customer_email })))
})

router.patch('/orders/:id', (req, res) => {
  const id = Number(req.params.id)
  const status = req.body?.status
  if (!ORDER_STATUSES.includes(status)) throw new HttpError(400, 'Estado inválido.')
  const order = getOrder(id)
  if (!order) throw new HttpError(404, 'Pedido no encontrado.')
  if (order.status === status) return res.json(order)
  if (order.status === 'cancelado') throw new HttpError(400, 'Un pedido cancelado no se puede reactivar.')

  if (status === 'cancelado') cancelOrder(id)
  else db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id)

  const updated = getOrder(id)
  const customer = getUser(updated.user_id)
  if (status === 'pagado') sendOrderPaid(updated, customer)
  else sendOrderStatus(updated, customer)
  res.json(updated)
})

// ---------- Configuración de la tienda ----------
router.get('/settings', (req, res) => res.json(getSettings()))
router.put('/settings', (req, res) => res.json(saveSettings(parseSettings(req.body))))

// ---------- Importar productos desde una planilla ----------
// Con dryRun: true solo valida y devuelve qué pasaría con cada fila, sin guardar nada.
router.post('/products/import', (req, res) => {
  const prepared = prepareImport(req.body?.rows)
  const summary = prepared.map(({ row, name, action, error }) => ({ row, name, action, error }))
  if (req.body?.dryRun) return res.json({ rows: summary })
  const result = runImport(prepared)
  res.json({ ...result, failed: prepared.filter((r) => r.error).length, rows: summary })
})

// ---------- Cupones ----------
function parseCoupon(body = {}) {
  const code = requiredText(body.code, 'Ingresá el código del cupón.', 30).toUpperCase()
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) throw new HttpError(400, 'El código solo puede tener letras, números, guiones (mínimo 3 caracteres).')
  const type = body.type === 'fixed' ? 'fixed' : 'percent'
  const value = type === 'percent'
    ? integer(body.value, 'El porcentaje debe ser un número entero entre 1 y 100.', { min: 1, max: 100 })
    : integer(body.value, 'El monto de descuento debe ser un número entero mayor a 0.', { min: 1 })
  const expires = String(body.expires_at ?? '').trim()
  if (expires && !/^\d{4}-\d{2}-\d{2}$/.test(expires)) throw new HttpError(400, 'La fecha de vencimiento es inválida.')
  const maxUses = body.max_uses === '' || body.max_uses == null ? null : integer(body.max_uses, 'El límite de usos debe ser un número entero mayor a 0.', { min: 1 })
  return {
    code,
    type,
    value,
    min_purchase: body.min_purchase === '' || body.min_purchase == null ? 0 : integer(body.min_purchase, 'La compra mínima debe ser un número entero.'),
    max_uses: maxUses,
    expires_at: expires || null,
    active: body.active === false || body.active === 0 ? 0 : 1,
  }
}

function checkCouponCode(code, exceptId = 0) {
  if (db.prepare('SELECT 1 FROM coupons WHERE code = ? AND id != ?').get(code, exceptId)) {
    throw new HttpError(409, 'Ya existe un cupón con ese código.')
  }
}

router.get('/coupons', (req, res) => res.json(db.prepare('SELECT * FROM coupons ORDER BY id DESC').all()))

router.post('/coupons', (req, res) => {
  const c = parseCoupon(req.body)
  checkCouponCode(c.code)
  const { lastInsertRowid } = db
    .prepare('INSERT INTO coupons (code, type, value, min_purchase, max_uses, expires_at, active) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(c.code, c.type, c.value, c.min_purchase, c.max_uses, c.expires_at, c.active)
  res.status(201).json(db.prepare('SELECT * FROM coupons WHERE id = ?').get(lastInsertRowid))
})

router.put('/coupons/:id', (req, res) => {
  const id = Number(req.params.id)
  const c = parseCoupon(req.body)
  checkCouponCode(c.code, id)
  const { changes } = db
    .prepare('UPDATE coupons SET code = ?, type = ?, value = ?, min_purchase = ?, max_uses = ?, expires_at = ?, active = ? WHERE id = ?')
    .run(c.code, c.type, c.value, c.min_purchase, c.max_uses, c.expires_at, c.active, id)
  if (!changes) throw new HttpError(404, 'Cupón no encontrado.')
  res.json(db.prepare('SELECT * FROM coupons WHERE id = ?').get(id))
})

router.delete('/coupons/:id', (req, res) => {
  db.prepare('DELETE FROM coupons WHERE id = ?').run(Number(req.params.id))
  res.status(204).end()
})

// ---------- Zonas de envío ----------
function parseZone(body = {}) {
  const zone = {
    name: requiredText(body.name, 'Ingresá el nombre de la zona.', 60),
    zip_from: integer(body.zip_from, 'El código postal "desde" debe tener 4 números.', { min: 1000, max: 9999 }),
    zip_to: integer(body.zip_to, 'El código postal "hasta" debe tener 4 números.', { min: 1000, max: 9999 }),
    cost: integer(body.cost, 'El costo debe ser un número entero, 0 o mayor.'),
    days: optionalText(body.days, 60),
  }
  if (zone.zip_from > zone.zip_to) throw new HttpError(400, 'El código postal "desde" debe ser menor o igual que "hasta".')
  return zone
}

router.get('/shipping-zones', (req, res) => res.json(db.prepare('SELECT * FROM shipping_zones ORDER BY zip_to - zip_from, zip_from').all()))

router.post('/shipping-zones', (req, res) => {
  const z = parseZone(req.body)
  const { lastInsertRowid } = db
    .prepare('INSERT INTO shipping_zones (name, zip_from, zip_to, cost, days) VALUES (?, ?, ?, ?, ?)')
    .run(z.name, z.zip_from, z.zip_to, z.cost, z.days)
  res.status(201).json(db.prepare('SELECT * FROM shipping_zones WHERE id = ?').get(lastInsertRowid))
})

router.put('/shipping-zones/:id', (req, res) => {
  const id = Number(req.params.id)
  const z = parseZone(req.body)
  const { changes } = db
    .prepare('UPDATE shipping_zones SET name = ?, zip_from = ?, zip_to = ?, cost = ?, days = ? WHERE id = ?')
    .run(z.name, z.zip_from, z.zip_to, z.cost, z.days, id)
  if (!changes) throw new HttpError(404, 'Zona no encontrada.')
  res.json(db.prepare('SELECT * FROM shipping_zones WHERE id = ?').get(id))
})

router.delete('/shipping-zones/:id', (req, res) => {
  db.prepare('DELETE FROM shipping_zones WHERE id = ?').run(Number(req.params.id))
  res.status(204).end()
})

// ---------- Botón de arrepentimiento ----------
const WITHDRAWAL_STATUSES = ['pendiente', 'en_proceso', 'resuelto']

router.get('/withdrawals', (req, res) => res.json(db.prepare('SELECT * FROM withdrawal_requests ORDER BY id DESC').all()))

router.patch('/withdrawals/:id', (req, res) => {
  const status = req.body?.status
  if (!WITHDRAWAL_STATUSES.includes(status)) throw new HttpError(400, 'Estado inválido.')
  const { changes } = db.prepare('UPDATE withdrawal_requests SET status = ? WHERE id = ?').run(status, Number(req.params.id))
  if (!changes) throw new HttpError(404, 'Solicitud no encontrada.')
  res.json(db.prepare('SELECT * FROM withdrawal_requests WHERE id = ?').get(Number(req.params.id)))
})

// ---------- Subida de imágenes ----------
fs.mkdirSync(UPLOADS_DIR, { recursive: true })
const EXTENSIONS = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' }

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${EXTENSIONS[file.mimetype]}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) =>
    EXTENSIONS[file.mimetype] ? cb(null, true) : cb(new HttpError(400, 'Solo se permiten imágenes JPG, PNG, WEBP o GIF.')),
})

router.post('/uploads', upload.array('images', 10), (req, res) => {
  if (!req.files?.length) throw new HttpError(400, 'No se recibió ninguna imagen.')
  res.status(201).json({ urls: req.files.map((f) => `/uploads/${f.filename}`) })
})

export default router
