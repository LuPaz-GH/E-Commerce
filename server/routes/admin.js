import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { Router } from 'express'
import multer from 'multer'
import { v2 as cloudinary } from 'cloudinary'
import { all, get, run } from '../db.js'
import { HttpError, requiredText, optionalText, integer } from '../http.js'
import { requireAdmin } from '../auth.js'
import { ORDER_STATUSES, getOrder, getUser, cancelOrder, prepareImport, runImport, absoluteUrl } from '../services.js'
import { getSettings, parseSettings, saveSettings } from '../settings.js'
import { sendOrderPaid, sendOrderStatus } from '../email.js'
import { UPLOADS_DIR, cloudinaryConfig, cloudinaryEnabled } from '../config.js'

const router = Router()
router.use(requireAdmin)

// ---------- Pedidos ----------
router.get('/orders', async (req, res) => {
  const rows = await all(
    'SELECT o.id, u.name AS customer_name, u.email AS customer_email FROM orders o JOIN users u ON u.id = o.user_id ORDER BY o.id DESC'
  )
  const orders = await Promise.all(
    rows.map(async (r) => ({ ...(await getOrder(r.id)), customer_name: r.customer_name, customer_email: r.customer_email }))
  )
  res.json(orders)
})

router.patch('/orders/:id', async (req, res) => {
  const id = Number(req.params.id)
  const status = req.body?.status
  if (!ORDER_STATUSES.includes(status)) throw new HttpError(400, 'Estado inválido.')
  const order = await getOrder(id)
  if (!order) throw new HttpError(404, 'Pedido no encontrado.')
  if (order.status === status) return res.json(order)
  if (order.status === 'cancelado') throw new HttpError(400, 'Un pedido cancelado no se puede reactivar.')

  if (status === 'cancelado') await cancelOrder(id)
  else await run('UPDATE orders SET status = ? WHERE id = ?', [status, id])

  const updated = await getOrder(id)
  const customer = await getUser(updated.user_id)
  if (status === 'pagado') sendOrderPaid(updated, customer)
  else sendOrderStatus(updated, customer)
  res.json(updated)
})

// ---------- Configuración de la tienda ----------
router.get('/settings', (req, res) => res.json(getSettings()))
router.put('/settings', async (req, res) => res.json(await saveSettings(parseSettings(req.body))))

// ---------- Importar productos desde una planilla ----------
// Con dryRun: true solo valida y devuelve qué pasaría con cada fila, sin guardar nada.
router.post('/products/import', async (req, res) => {
  const prepared = await prepareImport(req.body?.rows)
  const summary = prepared.map(({ row, name, action, error }) => ({ row, name, action, error }))
  if (req.body?.dryRun) return res.json({ rows: summary })
  const result = await runImport(prepared)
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

async function checkCouponCode(code, exceptId = 0) {
  if (await get('SELECT 1 AS ok FROM coupons WHERE code = ? AND id != ?', [code, exceptId])) {
    throw new HttpError(409, 'Ya existe un cupón con ese código.')
  }
}

router.get('/coupons', async (req, res) => res.json(await all('SELECT * FROM coupons ORDER BY id DESC')))

router.post('/coupons', async (req, res) => {
  const c = parseCoupon(req.body)
  await checkCouponCode(c.code)
  const { insertId } = await run(
    'INSERT INTO coupons (code, type, value, min_purchase, max_uses, expires_at, active) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [c.code, c.type, c.value, c.min_purchase, c.max_uses, c.expires_at, c.active]
  )
  res.status(201).json(await get('SELECT * FROM coupons WHERE id = ?', [insertId]))
})

router.put('/coupons/:id', async (req, res) => {
  const id = Number(req.params.id)
  const c = parseCoupon(req.body)
  await checkCouponCode(c.code, id)
  if (!(await get('SELECT id FROM coupons WHERE id = ?', [id]))) throw new HttpError(404, 'Cupón no encontrado.')
  await run(
    'UPDATE coupons SET code = ?, type = ?, value = ?, min_purchase = ?, max_uses = ?, expires_at = ?, active = ? WHERE id = ?',
    [c.code, c.type, c.value, c.min_purchase, c.max_uses, c.expires_at, c.active, id]
  )
  res.json(await get('SELECT * FROM coupons WHERE id = ?', [id]))
})

router.delete('/coupons/:id', async (req, res) => {
  await run('DELETE FROM coupons WHERE id = ?', [Number(req.params.id)])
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

router.get('/shipping-zones', async (req, res) => res.json(await all('SELECT * FROM shipping_zones ORDER BY zip_to - zip_from, zip_from')))

router.post('/shipping-zones', async (req, res) => {
  const z = parseZone(req.body)
  const { insertId } = await run('INSERT INTO shipping_zones (name, zip_from, zip_to, cost, days) VALUES (?, ?, ?, ?, ?)', [
    z.name, z.zip_from, z.zip_to, z.cost, z.days,
  ])
  res.status(201).json(await get('SELECT * FROM shipping_zones WHERE id = ?', [insertId]))
})

router.put('/shipping-zones/:id', async (req, res) => {
  const id = Number(req.params.id)
  const z = parseZone(req.body)
  if (!(await get('SELECT id FROM shipping_zones WHERE id = ?', [id]))) throw new HttpError(404, 'Zona no encontrada.')
  await run('UPDATE shipping_zones SET name = ?, zip_from = ?, zip_to = ?, cost = ?, days = ? WHERE id = ?', [
    z.name, z.zip_from, z.zip_to, z.cost, z.days, id,
  ])
  res.json(await get('SELECT * FROM shipping_zones WHERE id = ?', [id]))
})

router.delete('/shipping-zones/:id', async (req, res) => {
  await run('DELETE FROM shipping_zones WHERE id = ?', [Number(req.params.id)])
  res.status(204).end()
})

// ---------- Botón de arrepentimiento ----------
const WITHDRAWAL_STATUSES = ['pendiente', 'en_proceso', 'resuelto']

router.get('/withdrawals', async (req, res) => res.json(await all('SELECT * FROM withdrawal_requests ORDER BY id DESC')))

router.patch('/withdrawals/:id', async (req, res) => {
  const id = Number(req.params.id)
  const status = req.body?.status
  if (!WITHDRAWAL_STATUSES.includes(status)) throw new HttpError(400, 'Estado inválido.')
  if (!(await get('SELECT id FROM withdrawal_requests WHERE id = ?', [id]))) throw new HttpError(404, 'Solicitud no encontrada.')
  await run('UPDATE withdrawal_requests SET status = ? WHERE id = ?', [status, id])
  res.json(await get('SELECT * FROM withdrawal_requests WHERE id = ?', [id]))
})

// ---------- Subida de imágenes ----------
// Con Cloudinary configurado las fotos quedan en la nube (no se pierden al reiniciar Render).
// Sin Cloudinary se guardan en la carpeta uploads (sirve para probar en tu compu).
const EXTENSIONS = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' }

if (cloudinaryEnabled) cloudinary.config({ ...cloudinaryConfig, secure: true })
else fs.mkdirSync(UPLOADS_DIR, { recursive: true })

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) =>
    EXTENSIONS[file.mimetype] ? cb(null, true) : cb(new HttpError(400, 'Solo se permiten imágenes JPG, PNG, WEBP o GIF.')),
})

function uploadToCloudinary(file) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ folder: 'mitienda/productos', resource_type: 'image' }, (err, result) =>
      err ? reject(err) : resolve(result.secure_url)
    )
    stream.end(file.buffer)
  })
}

async function saveLocally(file) {
  const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${EXTENSIONS[file.mimetype]}`
  await fs.promises.writeFile(path.join(UPLOADS_DIR, filename), file.buffer)
  return `/uploads/${filename}`
}

router.post('/uploads', upload.array('images', 10), async (req, res) => {
  if (!req.files?.length) throw new HttpError(400, 'No se recibió ninguna imagen.')
  let urls
  try {
    urls = await Promise.all(req.files.map((f) => (cloudinaryEnabled ? uploadToCloudinary(f) : saveLocally(f))))
  } catch (err) {
    console.error('Error al subir imágenes:', err)
    throw new HttpError(502, 'No se pudieron subir las imágenes. Probá de nuevo en un rato.')
  }
  res.status(201).json({ urls: urls.map(absoluteUrl) })
})

export default router
