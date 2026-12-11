// Toda la configuración sale de las variables de entorno (archivo .env). Ver .env.example.
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const env = process.env
const text = (name) => (env[name] ?? '').trim()

export const isProduction = env.NODE_ENV === 'production'
export const PORT = Number(env.PORT || 3001)

// Carpeta donde se guardan la base de datos y las imágenes subidas.
export const DATA_DIR = env.DATA_DIR ? path.resolve(env.DATA_DIR) : __dirname
export const DB_PATH = env.DB_PATH || path.join(DATA_DIR, 'tienda.db')
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads')

export const FRONTEND_URL = (text('FRONTEND_URL') || 'http://localhost:5180').replace(/\/$/, '')
export const PUBLIC_API_URL = text('PUBLIC_API_URL').replace(/\/$/, '')

// Cantidad de proxies delante del servidor (Render, Railway, nginx...). Hace falta para limitar intentos por IP.
export const TRUST_PROXY = env.TRUST_PROXY !== undefined ? Number(env.TRUST_PROXY) : isProduction ? 1 : 0

// 0 = sin envío gratis
export const FREE_SHIPPING_FROM = env.FREE_SHIPPING_FROM !== undefined ? Number(env.FREE_SHIPPING_FROM) : 100000

export const store = {
  name: text('STORE_NAME') || 'MiTienda',
  legalName: text('STORE_LEGAL_NAME'),
  cuit: text('STORE_CUIT'),
  address: text('STORE_ADDRESS'),
  email: text('STORE_EMAIL'),
  phone: text('STORE_PHONE'),
  whatsapp: text('WHATSAPP_NUMBER').replace(/\D/g, ''),
}

export const PICKUP_ADDRESS = text('PICKUP_ADDRESS')
export const TRANSFER_INFO = text('TRANSFER_INFO').replace(/\\n/g, '\n')

export const smtp = {
  host: text('SMTP_HOST'),
  port: Number(env.SMTP_PORT || 587),
  user: text('SMTP_USER'),
  pass: env.SMTP_PASS ?? '',
  from: text('SMTP_FROM'),
}
// Si está vacío, se usa el email de contacto de la tienda (pestaña Configuración del panel).
export const ADMIN_NOTIFY_EMAIL = text('ADMIN_NOTIFY_EMAIL')

// Cuotas sin interés que se muestran en los precios (0 o 1 = no se muestran).
// Solo poné un número si realmente ofrecés esas cuotas sin interés (por ejemplo, configurándolas en Mercado Pago).
export const INSTALLMENTS = Number(env.INSTALLMENTS || 0)
