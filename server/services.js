import { db, transaction } from './db.js'
import { HttpError, ars, requiredText, optionalText, integer } from './http.js'
import { getSettings } from './settings.js'

export const ORDER_STATUSES = ['pendiente', 'pagado', 'enviado', 'entregado', 'cancelado']
export const PAYMENT_METHODS = ['mercadopago', 'transferencia', 'efectivo']
const PAID_STATUSES = ['pagado', 'enviado', 'entregado']

const parseJSON = (s, fallback) => {
  try {
    return JSON.parse(s)
  } catch {
    return fallback
  }
}

// ---------- Productos ----------

/** Agrega fotos, variantes y calificación promedio a filas de la tabla products. */
function hydrateProducts(rows) {
  if (rows.length === 0) return []
  const ids = rows.map((r) => r.id)
  const marks = ids.map(() => '?').join(',')
  const variants = db
    .prepare(`SELECT id, product_id, name, stock FROM product_variants WHERE product_id IN (${marks}) ORDER BY position, id`)
    .all(...ids)
  const ratings = db
    .prepare(`SELECT product_id, ROUND(AVG(rating), 1) AS avg, COUNT(*) AS count FROM reviews WHERE product_id IN (${marks}) GROUP BY product_id`)
    .all(...ids)
  // Unidades vendidas (pedidos no cancelados), para "Más vendidos".
  const sales = db
    .prepare(
      `SELECT oi.product_id, SUM(oi.quantity) AS sold FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE o.status != 'cancelado' AND oi.product_id IN (${marks}) GROUP BY oi.product_id`
    )
    .all(...ids)

  return rows.map((r) => {
    const rating = ratings.find((x) => x.product_id === r.id)
    return {
      ...r,
      sold: sales.find((x) => x.product_id === r.id)?.sold ?? 0,
      images: parseJSON(r.images, []),
      variants: variants.filter((v) => v.product_id === r.id).map(({ id, name, stock }) => ({ id, name, stock })),
      rating: { avg: rating?.avg ?? 0, count: rating?.count ?? 0 },
    }
  })
}

export const listProducts = () => hydrateProducts(db.prepare('SELECT * FROM products ORDER BY id').all())
export const getProduct = (id) => hydrateProducts(db.prepare('SELECT * FROM products WHERE id = ?').all(id))[0] ?? null

export function parseProductInput(body = {}) {
  const images = (Array.isArray(body.images) ? body.images : [])
    .map((s) => String(s).trim())
    .filter(Boolean)
    .slice(0, 10)
  for (const url of images) {
    if (!/^https?:\/\/\S+$/.test(url) && !/^\/uploads\/[\w.-]+$/.test(url)) {
      throw new HttpError(400, 'Hay una imagen con una dirección inválida.')
    }
  }

  const variants = (Array.isArray(body.variants) ? body.variants : []).map((v) => ({
    id: v.id ? Number(v.id) : null,
    name: requiredText(v.name, 'Cada opción necesita un nombre (por ejemplo "Talle M").', 60),
    stock: integer(v.stock, 'El stock de cada opción debe ser un número entero, 0 o mayor.'),
  }))
  const names = variants.map((v) => v.name.toLowerCase())
  if (new Set(names).size !== names.length) throw new HttpError(400, 'Hay opciones con el mismo nombre.')

  const price = integer(body.price, 'El precio debe ser un número entero mayor a 0.', { min: 1 })
  const compare = body.compare_at_price === '' || body.compare_at_price == null || Number(body.compare_at_price) === 0
    ? null
    : integer(body.compare_at_price, 'El precio anterior debe ser un número entero.', { min: 1 })
  if (compare !== null && compare <= price) {
    throw new HttpError(400, 'El precio anterior tiene que ser mayor que el precio actual (o dejalo vacío si no está en oferta).')
  }

  return {
    name: requiredText(body.name, 'El nombre es obligatorio.'),
    category: requiredText(body.category, 'La categoría es obligatoria.', 60),
    price,
    compare_at_price: compare,
    description: optionalText(body.description, 5000),
    images,
    variants,
    stock: variants.length ? 0 : integer(body.stock, 'El stock debe ser un número entero, 0 o mayor.'),
  }
}

/** Si el producto tiene variantes, su stock es la suma del stock de las variantes. */
function syncStock(productId) {
  db.prepare(
    `UPDATE products SET stock = (SELECT SUM(stock) FROM product_variants WHERE product_id = ?)
     WHERE id = ? AND EXISTS (SELECT 1 FROM product_variants WHERE product_id = ?)`
  ).run(productId, productId, productId)
}

export function saveProduct(input, id = null) {
  return transaction(() => {
    let productId = id
    const values = [input.name, input.category, input.price, input.compare_at_price ?? null, input.stock, JSON.stringify(input.images), input.description]
    if (id) {
      const { changes } = db
        .prepare('UPDATE products SET name = ?, category = ?, price = ?, compare_at_price = ?, stock = ?, images = ?, description = ? WHERE id = ?')
        .run(...values, id)
      if (!changes) throw new HttpError(404, 'Producto no encontrado.')
    } else {
      const { lastInsertRowid } = db
        .prepare('INSERT INTO products (name, category, price, compare_at_price, stock, images, description) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(...values)
      productId = Number(lastInsertRowid)
    }

    const existing = db.prepare('SELECT id FROM product_variants WHERE product_id = ?').all(productId).map((v) => v.id)
    const kept = new Set()
    input.variants.forEach((v, position) => {
      if (v.id && existing.includes(v.id)) {
        db.prepare('UPDATE product_variants SET name = ?, stock = ?, position = ? WHERE id = ?').run(v.name, v.stock, position, v.id)
        kept.add(v.id)
      } else {
        db.prepare('INSERT INTO product_variants (product_id, name, stock, position) VALUES (?, ?, ?, ?)').run(productId, v.name, v.stock, position)
      }
    })
    for (const variantId of existing) {
      if (!kept.has(variantId)) db.prepare('DELETE FROM product_variants WHERE id = ?').run(variantId)
    }
    syncStock(productId)
    return productId
  })
}

export function hasPurchased(userId, productId) {
  return Boolean(
    db.prepare(
      `SELECT 1 FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE o.user_id = ? AND oi.product_id = ? AND o.status IN (${PAID_STATUSES.map(() => '?').join(',')}) LIMIT 1`
    ).get(userId, productId, ...PAID_STATUSES)
  )
}

// ---------- Cupones ----------

export function applyCoupon(code, subtotal) {
  const coupon = db.prepare('SELECT * FROM coupons WHERE code = ?').get(String(code ?? '').trim())
  if (!coupon || !coupon.active) throw new HttpError(400, 'El cupón no existe o no está activo.')
  if (coupon.expires_at && new Date() > new Date(`${coupon.expires_at}T23:59:59-03:00`)) {
    throw new HttpError(400, 'El cupón está vencido.')
  }
  if (coupon.max_uses != null && coupon.uses >= coupon.max_uses) {
    throw new HttpError(400, 'El cupón ya alcanzó su límite de usos.')
  }
  if (subtotal < coupon.min_purchase) {
    throw new HttpError(400, `El cupón es válido para compras desde ${ars(coupon.min_purchase)}.`)
  }
  const discount = coupon.type === 'percent' ? Math.floor((subtotal * coupon.value) / 100) : Math.min(coupon.value, subtotal)
  return { coupon, discount }
}

// ---------- Envíos ----------

export function parseZip(zip) {
  const match = String(zip ?? '').match(/\d{4}/)
  return match ? Number(match[0]) : null
}

/** Calcula el costo de envío. `amount` es el total de productos (ya con descuento). */
export function quoteShipping({ method, zip, amount }) {
  if (method === 'retiro') {
    if (!getSettings().pickupAddress) throw new HttpError(400, 'El retiro en el local no está disponible.')
    return { cost: 0, zone: 'Retiro en el local', days: '', free: false }
  }
  if (method !== 'envio') throw new HttpError(400, 'Elegí una forma de entrega válida.')

  const zipNumber = parseZip(zip)
  if (zipNumber === null) throw new HttpError(400, 'Ingresá un código postal válido (4 números).')
  const zone = db
    .prepare('SELECT * FROM shipping_zones WHERE ? BETWEEN zip_from AND zip_to ORDER BY (zip_to - zip_from) LIMIT 1')
    .get(zipNumber)
  if (!zone) throw new HttpError(400, 'Por el momento no hacemos envíos a ese código postal.')

  const { freeShippingFrom } = getSettings()
  const free = freeShippingFrom > 0 && amount >= freeShippingFrom
  return { cost: free ? 0 : zone.cost, zone: zone.name, days: zone.days, free }
}

// ---------- Pedidos ----------

export function getOrder(id) {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id)
  if (!order) return null
  return {
    ...order,
    items: db
      .prepare('SELECT product_id, variant_id, variant_name, name, price, quantity FROM order_items WHERE order_id = ? ORDER BY id')
      .all(id),
  }
}

export const getUser = (id) => db.prepare('SELECT id, name, email, role FROM users WHERE id = ?').get(id)

export function createOrder({ userId, items, shipping = {}, shippingMethod, paymentMethod, couponCode }) {
  if (!Array.isArray(items) || items.length === 0) throw new HttpError(400, 'El carrito está vacío.')
  if (items.length > 100) throw new HttpError(400, 'El pedido tiene demasiados productos.')
  if (!PAYMENT_METHODS.includes(paymentMethod)) throw new HttpError(400, 'Elegí un método de pago válido.')

  const pickup = shippingMethod === 'retiro'
  const ship = {
    name: requiredText(shipping.name, 'Ingresá el nombre de quien recibe.'),
    phone: requiredText(shipping.phone, 'Ingresá un teléfono.', 40),
    address: pickup ? '' : requiredText(shipping.address, 'Ingresá la dirección de envío.'),
    city: pickup ? '' : requiredText(shipping.city, 'Ingresá la ciudad.', 100),
    zip: pickup ? '' : requiredText(shipping.zip, 'Ingresá el código postal.', 10),
  }

  // Juntamos cantidades por producto + variante.
  const lines = new Map()
  for (const item of items) {
    const quantity = integer(item?.quantity, 'Hay una cantidad inválida en el carrito.', { min: 1, max: 999 })
    const productId = Number(item.id)
    const variantId = item.variantId ? Number(item.variantId) : null
    const key = `${productId}:${variantId ?? ''}`
    const line = lines.get(key) ?? { productId, variantId, quantity: 0 }
    line.quantity += quantity
    lines.set(key, line)
  }

  // Precios, stock, descuentos y envío salen de la base de datos, nunca del navegador.
  return transaction(() => {
    const resolved = []
    for (const { productId, variantId, quantity } of lines.values()) {
      const product = getProduct(productId)
      if (!product) throw new HttpError(409, 'Un producto de tu carrito ya no está disponible.')
      let variant = null
      if (product.variants.length) {
        if (!variantId) throw new HttpError(400, `Elegí una opción de "${product.name}".`)
        variant = product.variants.find((v) => v.id === variantId)
        if (!variant) throw new HttpError(409, `La opción elegida de "${product.name}" ya no está disponible.`)
      }
      const available = variant ? variant.stock : product.stock
      if (available < quantity) {
        const label = variant ? `${product.name} (${variant.name})` : product.name
        throw new HttpError(409, `No hay stock suficiente de "${label}" (quedan ${available}).`)
      }
      resolved.push({ product, variant, quantity })
    }

    const subtotal = resolved.reduce((acc, l) => acc + l.product.price * l.quantity, 0)
    const { coupon, discount } = couponCode ? applyCoupon(couponCode, subtotal) : { coupon: null, discount: 0 }
    const quote = quoteShipping({ method: shippingMethod, zip: ship.zip, amount: subtotal - discount })
    const total = subtotal - discount + quote.cost

    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO orders (user_id, payment_method, subtotal, discount, coupon_code, shipping_method, shipping_zone,
           shipping_cost, total, ship_name, ship_phone, ship_address, ship_city, ship_zip)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(userId, paymentMethod, subtotal, discount, coupon?.code ?? null, shippingMethod, quote.zone,
        quote.cost, total, ship.name, ship.phone, ship.address, ship.city, ship.zip)
    const orderId = Number(lastInsertRowid)

    for (const { product, variant, quantity } of resolved) {
      db.prepare(
        'INSERT INTO order_items (order_id, product_id, variant_id, variant_name, name, price, quantity) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(orderId, product.id, variant?.id ?? null, variant?.name ?? null, product.name, product.price, quantity)
      if (variant) {
        db.prepare('UPDATE product_variants SET stock = stock - ? WHERE id = ?').run(quantity, variant.id)
        syncStock(product.id)
      } else {
        db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?').run(quantity, product.id)
      }
    }
    if (coupon) db.prepare('UPDATE coupons SET uses = uses + 1 WHERE id = ?').run(coupon.id)

    return getOrder(orderId)
  })
}

/** Cancela un pedido: devuelve el stock y el uso del cupón. Devuelve false si ya estaba cancelado. */
export function cancelOrder(id) {
  return transaction(() => {
    const order = getOrder(id)
    if (!order || order.status === 'cancelado') return false
    for (const item of order.items) {
      if (item.variant_id != null) {
        db.prepare('UPDATE product_variants SET stock = stock + ? WHERE id = ?').run(item.quantity, item.variant_id)
      } else if (item.product_id != null) {
        db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').run(item.quantity, item.product_id)
      }
      if (item.product_id != null) syncStock(item.product_id)
    }
    if (order.coupon_code) {
      db.prepare('UPDATE coupons SET uses = MAX(uses - 1, 0) WHERE code = ?').run(order.coupon_code)
    }
    db.prepare("UPDATE orders SET status = 'cancelado' WHERE id = ?").run(id)
    return true
  })
}

/** Marca el pedido como pagado si Mercado Pago confirma el pago. Devuelve true si cambió. */
export function applyPayment(order, payment) {
  if (String(payment.external_reference) !== String(order.id)) return false
  if (payment.status !== 'approved' || order.status !== 'pendiente') return false
  db.prepare("UPDATE orders SET status = 'pagado', payment_id = ? WHERE id = ?").run(String(payment.id), order.id)
  return true
}

// ---------- Importación de productos (planilla de Excel) ----------

/** "S:4, M:8, L:6" -> [{ name: 'S', stock: 4 }, ...] */
function parseOptions(value) {
  return String(value)
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((part) => {
      const match = part.match(/^(.+?)\s*:\s*(\d+)$/)
      if (!match) throw new HttpError(400, `La opción "${part}" tiene que tener el formato Nombre:stock (por ejemplo M:8).`)
      return { name: match[1].trim(), stock: Number(match[2]) }
    })
}

const blank = (v) => v === undefined || v === null || String(v).trim() === ''

/**
 * Valida las filas de la planilla. Cada fila trae: nombre, categoria, precio, precio_anterior, stock,
 * descripcion, fotos, opciones. Si ya existe un producto con el mismo nombre, se actualiza.
 * Fotos, descripción u opciones vacías mantienen lo que el producto ya tenía.
 */
export function prepareImport(rows) {
  if (!Array.isArray(rows) || rows.length === 0) throw new HttpError(400, 'La planilla no tiene productos.')
  if (rows.length > 2000) throw new HttpError(400, 'Se pueden importar hasta 2000 productos por vez.')

  const byName = new Map(listProducts().map((p) => [p.name.trim().toLowerCase(), p]))
  const seen = new Set()

  return rows.map((raw, i) => {
    const row = raw?.row ?? i + 2
    const name = String(raw?.nombre ?? '').trim()
    const result = { row, name, action: null, error: null, input: null, id: null }
    try {
      const key = name.toLowerCase()
      if (key && seen.has(key)) throw new HttpError(400, 'El nombre está repetido en la planilla.')
      seen.add(key)
      const existing = byName.get(key)

      const images = blank(raw.fotos)
        ? existing?.images ?? []
        : String(raw.fotos).split(/[\s|;]+|,(?=\s*https?:)/).map((s) => s.trim()).filter(Boolean)
      if (images.length > 10) throw new HttpError(400, 'Hay más de 10 fotos.')

      let variants
      if (blank(raw.opciones)) {
        variants = existing?.variants ?? []
      } else {
        variants = parseOptions(raw.opciones).map((v) => ({
          ...v,
          // Si la opción ya existía (mismo nombre), se conserva para no perder la relación con pedidos anteriores.
          id: existing?.variants.find((ev) => ev.name.toLowerCase() === v.name.toLowerCase())?.id ?? null,
        }))
      }

      const toNumber = (v) => (typeof v === 'string' ? v.replace(/[$\s.]/g, '').replace(',', '.') : v)
      result.input = parseProductInput({
        name,
        category: raw.categoria,
        price: toNumber(raw.precio),
        compare_at_price: blank(raw.precio_anterior) ? null : toNumber(raw.precio_anterior),
        stock: variants.length ? 0 : blank(raw.stock) ? (existing ? existing.stock : '') : toNumber(raw.stock),
        description: blank(raw.descripcion) ? existing?.description ?? '' : raw.descripcion,
        images,
        variants,
      })
      result.action = existing ? 'actualizar' : 'crear'
      result.id = existing?.id ?? null
    } catch (err) {
      if (!(err instanceof HttpError)) throw err
      result.error = err.message
    }
    return result
  })
}

/** Guarda las filas válidas, todas juntas (si algo falla, no se guarda ninguna). */
export function runImport(prepared) {
  return transaction(() => {
    let created = 0
    let updated = 0
    for (const r of prepared) {
      if (r.error) continue
      saveProduct(r.input, r.id)
      if (r.id) updated++
      else created++
    }
    return { created, updated }
  })
}
