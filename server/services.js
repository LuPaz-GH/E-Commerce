import { all, get, run, transaction } from './db.js'
import { HttpError, ars, requiredText, optionalText, integer } from './http.js'
import { getSettings } from './settings.js'
import { PUBLIC_API_URL } from './config.js'

/** "/uploads/foto.jpg" -> "https://mi-api.onrender.com/uploads/foto.jpg" (si la tienda está en otra dirección). */
export const absoluteUrl = (url) => (PUBLIC_API_URL && url.startsWith('/uploads/') ? PUBLIC_API_URL + url : url)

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

/** Agrega fotos, variantes, unidades vendidas y calificación promedio a filas de la tabla products. */
async function hydrateProducts(rows) {
  if (rows.length === 0) return []
  const ids = rows.map((r) => r.id)
  const [variants, ratings, sales] = await Promise.all([
    all('SELECT id, product_id, name, stock FROM product_variants WHERE product_id IN (?) ORDER BY position, id', [ids]),
    all('SELECT product_id, ROUND(AVG(rating), 1) AS avg, COUNT(*) AS count FROM reviews WHERE product_id IN (?) GROUP BY product_id', [ids]),
    // Unidades vendidas (pedidos no cancelados), para "Más vendidos".
    all(
      `SELECT oi.product_id, SUM(oi.quantity) AS sold FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE o.status != 'cancelado' AND oi.product_id IN (?) GROUP BY oi.product_id`,
      [ids]
    ),
  ])

  return rows.map((r) => {
    const rating = ratings.find((x) => x.product_id === r.id)
    return {
      ...r,
      sold: Number(sales.find((x) => x.product_id === r.id)?.sold ?? 0),
      images: parseJSON(r.images, []).map(absoluteUrl),
      variants: variants.filter((v) => v.product_id === r.id).map(({ id, name, stock }) => ({ id, name, stock })),
      rating: { avg: Number(rating?.avg ?? 0), count: Number(rating?.count ?? 0) },
    }
  })
}

export const listProducts = async () => hydrateProducts(await all('SELECT * FROM products ORDER BY id'))
export const getProduct = async (id) => (await hydrateProducts(await all('SELECT * FROM products WHERE id = ?', [id])))[0] ?? null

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
async function syncStock(productId) {
  const row = await get('SELECT COUNT(*) AS n, COALESCE(SUM(stock), 0) AS total FROM product_variants WHERE product_id = ?', [productId])
  if (Number(row.n) > 0) await run('UPDATE products SET stock = ? WHERE id = ?', [Number(row.total), productId])
}

export function saveProduct(input, id = null) {
  return transaction(async () => {
    let productId = id
    const values = [input.name, input.category, input.price, input.compare_at_price ?? null, input.stock, JSON.stringify(input.images), input.description]
    if (id) {
      const exists = await get('SELECT id FROM products WHERE id = ?', [id])
      if (!exists) throw new HttpError(404, 'Producto no encontrado.')
      await run('UPDATE products SET name = ?, category = ?, price = ?, compare_at_price = ?, stock = ?, images = ?, description = ? WHERE id = ?', [...values, id])
    } else {
      const { insertId } = await run(
        'INSERT INTO products (name, category, price, compare_at_price, stock, images, description) VALUES (?, ?, ?, ?, ?, ?, ?)',
        values
      )
      productId = insertId
    }

    const existing = (await all('SELECT id FROM product_variants WHERE product_id = ?', [productId])).map((v) => v.id)
    const kept = new Set()
    for (const [position, v] of input.variants.entries()) {
      if (v.id && existing.includes(v.id)) {
        await run('UPDATE product_variants SET name = ?, stock = ?, position = ? WHERE id = ?', [v.name, v.stock, position, v.id])
        kept.add(v.id)
      } else {
        await run('INSERT INTO product_variants (product_id, name, stock, position) VALUES (?, ?, ?, ?)', [productId, v.name, v.stock, position])
      }
    }
    const removed = existing.filter((variantId) => !kept.has(variantId))
    if (removed.length) await run('DELETE FROM product_variants WHERE id IN (?)', [removed])
    await syncStock(productId)
    return productId
  })
}

export async function hasPurchased(userId, productId) {
  const row = await get(
    `SELECT 1 AS ok FROM order_items oi JOIN orders o ON o.id = oi.order_id
     WHERE o.user_id = ? AND oi.product_id = ? AND o.status IN (?) LIMIT 1`,
    [userId, productId, PAID_STATUSES]
  )
  return Boolean(row)
}

// ---------- Cupones ----------

export async function applyCoupon(code, subtotal) {
  const coupon = await get('SELECT * FROM coupons WHERE code = ?', [String(code ?? '').trim()])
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
export async function quoteShipping({ method, zip, amount }) {
  if (method === 'retiro') {
    if (!getSettings().pickupAddress) throw new HttpError(400, 'El retiro en el local no está disponible.')
    return { cost: 0, zone: 'Retiro en el local', days: '', free: false }
  }
  if (method !== 'envio') throw new HttpError(400, 'Elegí una forma de entrega válida.')

  const zipNumber = parseZip(zip)
  if (zipNumber === null) throw new HttpError(400, 'Ingresá un código postal válido (4 números).')
  const zone = await get('SELECT * FROM shipping_zones WHERE ? BETWEEN zip_from AND zip_to ORDER BY (zip_to - zip_from) LIMIT 1', [zipNumber])
  if (!zone) throw new HttpError(400, 'Por el momento no hacemos envíos a ese código postal.')

  const { freeShippingFrom } = getSettings()
  const free = freeShippingFrom > 0 && amount >= freeShippingFrom
  return { cost: free ? 0 : zone.cost, zone: zone.name, days: zone.days, free }
}

// ---------- Pedidos ----------

export async function getOrder(id) {
  const order = await get('SELECT * FROM orders WHERE id = ?', [id])
  if (!order) return null
  return {
    ...order,
    items: await all('SELECT product_id, variant_id, variant_name, name, price, quantity FROM order_items WHERE order_id = ? ORDER BY id', [id]),
  }
}

export const getUser = (id) => get('SELECT id, name, email, role FROM users WHERE id = ?', [id])

export async function createOrder({ userId, items, shipping = {}, shippingMethod, paymentMethod, couponCode }) {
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
  return transaction(async () => {
    // Bloquea el stock de estos productos hasta terminar, así dos compras simultáneas no venden la misma unidad.
    const productIds = [...new Set([...lines.values()].map((l) => l.productId))]
    await all('SELECT id FROM products WHERE id IN (?) FOR UPDATE', [productIds])
    await all('SELECT id FROM product_variants WHERE product_id IN (?) FOR UPDATE', [productIds])

    const resolved = []
    for (const { productId, variantId, quantity } of lines.values()) {
      const product = await getProduct(productId)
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
    const { coupon, discount } = couponCode ? await applyCoupon(couponCode, subtotal) : { coupon: null, discount: 0 }
    const quote = await quoteShipping({ method: shippingMethod, zip: ship.zip, amount: subtotal - discount })
    const total = subtotal - discount + quote.cost

    const { insertId: orderId } = await run(
      `INSERT INTO orders (user_id, payment_method, subtotal, discount, coupon_code, shipping_method, shipping_zone,
         shipping_cost, total, ship_name, ship_phone, ship_address, ship_city, ship_zip)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, paymentMethod, subtotal, discount, coupon?.code ?? null, shippingMethod, quote.zone,
        quote.cost, total, ship.name, ship.phone, ship.address, ship.city, ship.zip]
    )

    for (const { product, variant, quantity } of resolved) {
      await run(
        'INSERT INTO order_items (order_id, product_id, variant_id, variant_name, name, price, quantity) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [orderId, product.id, variant?.id ?? null, variant?.name ?? null, product.name, product.price, quantity]
      )
      if (variant) {
        await run('UPDATE product_variants SET stock = stock - ? WHERE id = ?', [quantity, variant.id])
        await syncStock(product.id)
      } else {
        await run('UPDATE products SET stock = stock - ? WHERE id = ?', [quantity, product.id])
      }
    }
    if (coupon) await run('UPDATE coupons SET uses = uses + 1 WHERE id = ?', [coupon.id])

    return getOrder(orderId)
  })
}

/** Cancela un pedido: devuelve el stock y el uso del cupón. Devuelve false si ya estaba cancelado. */
export function cancelOrder(id) {
  return transaction(async () => {
    const order = await get('SELECT * FROM orders WHERE id = ? FOR UPDATE', [id])
    if (!order || order.status === 'cancelado') return false
    const items = await all('SELECT product_id, variant_id, quantity FROM order_items WHERE order_id = ?', [id])
    for (const item of items) {
      if (item.variant_id != null) {
        await run('UPDATE product_variants SET stock = stock + ? WHERE id = ?', [item.quantity, item.variant_id])
      } else if (item.product_id != null) {
        await run('UPDATE products SET stock = stock + ? WHERE id = ?', [item.quantity, item.product_id])
      }
      if (item.product_id != null) await syncStock(item.product_id)
    }
    if (order.coupon_code) {
      await run('UPDATE coupons SET uses = GREATEST(uses - 1, 0) WHERE code = ?', [order.coupon_code])
    }
    await run("UPDATE orders SET status = 'cancelado' WHERE id = ?", [id])
    return true
  })
}

/** Marca el pedido como pagado si Mercado Pago confirma el pago. Devuelve true si cambió. */
export async function applyPayment(order, payment) {
  if (String(payment.external_reference) !== String(order.id)) return false
  if (payment.status !== 'approved') return false
  // Solo si sigue pendiente (si llegan dos avisos a la vez, lo marca uno solo).
  const { changes } = await run("UPDATE orders SET status = 'pagado', payment_id = ? WHERE id = ? AND status = 'pendiente'", [
    String(payment.id),
    order.id,
  ])
  return changes > 0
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
export async function prepareImport(rows) {
  if (!Array.isArray(rows) || rows.length === 0) throw new HttpError(400, 'La planilla no tiene productos.')
  if (rows.length > 2000) throw new HttpError(400, 'Se pueden importar hasta 2000 productos por vez.')

  const byName = new Map((await listProducts()).map((p) => [p.name.trim().toLowerCase(), p]))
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
  return transaction(async () => {
    let created = 0
    let updated = 0
    for (const r of prepared) {
      if (r.error) continue
      await saveProduct(r.input, r.id)
      if (r.id) updated++
      else created++
    }
    return { created, updated }
  })
}
