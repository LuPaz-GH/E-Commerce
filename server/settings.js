// Datos de la tienda que se pueden editar desde el panel (pestaña Configuración).
// Los valores del .env se usan como valor inicial; lo que se guarda desde el panel tiene prioridad.
// Las claves secretas (Mercado Pago, SMTP, JWT) quedan solo en el .env.
import { get, run } from './db.js'
import { HttpError, integer } from './http.js'
import { store, FREE_SHIPPING_FROM, PICKUP_ADDRESS, TRANSFER_INFO, INSTALLMENTS } from './config.js'

const KEY = 'store'

const defaults = () => ({
  name: store.name,
  legalName: store.legalName,
  cuit: store.cuit,
  address: store.address,
  email: store.email,
  phone: store.phone,
  whatsapp: store.whatsapp,
  freeShippingFrom: FREE_SHIPPING_FROM,
  pickupAddress: PICKUP_ADDRESS,
  transferInfo: TRANSFER_INFO,
  installments: INSTALLMENTS > 1 ? INSTALLMENTS : 0,
  // Franja arriba de todo (por ejemplo "Tienda de demostración"). Vacío = no se muestra.
  demoBanner: '',
})

// Se guardan en memoria: se leen de la base al arrancar y se actualizan al guardar desde el panel.
let cache = null

/** Lee los datos guardados. Se llama al arrancar el servidor. */
export async function loadSettings() {
  const row = await get('SELECT value FROM settings WHERE name = ?', [KEY])
  let saved = {}
  try {
    saved = row ? JSON.parse(row.value) : {}
  } catch {
    saved = {}
  }
  cache = { ...defaults(), ...saved }
  return cache
}

export function getSettings() {
  if (!cache) throw new Error('Los datos de la tienda todavía no se cargaron (falta llamar a loadSettings).')
  return cache
}

/** Datos de la tienda con la forma que usan los emails, Mercado Pago y el sitio. */
export const getStore = () => {
  const s = getSettings()
  return { name: s.name, legalName: s.legalName, cuit: s.cuit, address: s.address, email: s.email, phone: s.phone, whatsapp: s.whatsapp }
}

const text = (value, max, message) => {
  const s = String(value ?? '').trim()
  if (s.length > max) throw new HttpError(400, message ?? `Hay un texto demasiado largo (máximo ${max} caracteres).`)
  return s
}

export function parseSettings(body = {}) {
  const name = text(body.name, 60, 'El nombre de la tienda puede tener hasta 60 caracteres.')
  if (!name) throw new HttpError(400, 'El nombre de la tienda es obligatorio.')

  const email = text(body.email, 120)
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'El email de contacto no es válido.')

  const cuit = text(body.cuit, 13)
  if (cuit && !/^\d{2}-?\d{8}-?\d$/.test(cuit)) throw new HttpError(400, 'El CUIT debe tener 11 números (por ejemplo 20-12345678-9).')

  const whatsapp = String(body.whatsapp ?? '').replace(/\D/g, '')
  if (whatsapp && (whatsapp.length < 10 || whatsapp.length > 15)) {
    throw new HttpError(400, 'El WhatsApp debe tener código de país y área, sin el 0 ni el 15 (por ejemplo 5491112345678).')
  }

  return {
    name,
    legalName: text(body.legalName, 120),
    cuit,
    address: text(body.address, 200),
    email,
    phone: text(body.phone, 40),
    whatsapp,
    freeShippingFrom: integer(body.freeShippingFrom || 0, 'El monto para envío gratis debe ser un número entero (0 = sin envío gratis).'),
    pickupAddress: text(body.pickupAddress, 200),
    transferInfo: text(body.transferInfo, 1000),
    installments: integer(body.installments || 0, 'Las cuotas deben ser un número entre 0 y 24.', { max: 24 }),
    demoBanner: text(body.demoBanner, 200, 'El aviso de arriba puede tener hasta 200 caracteres.'),
  }
}

export async function saveSettings(values) {
  await run('REPLACE INTO settings (name, value) VALUES (?, ?)', [KEY, JSON.stringify(values)])
  return loadSettings()
}
