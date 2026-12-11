// Toda la configuración sale de las variables de entorno (archivo .env). Ver .env.example.
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const env = process.env
const text = (name) => (env[name] ?? '').trim()

export const isProduction = env.NODE_ENV === 'production'
export const PORT = Number(env.PORT || 3001)

// ---------- Base de datos MySQL ----------
// En tu compu: tu MySQL local. Publicado: Aiven (o cualquier MySQL en la nube).
const sslEnabled = ['true', '1', 'required'].includes(text('DB_SSL').toLowerCase())
// En los paneles de hosting el certificado a veces queda en una sola línea con "\n" escritos: se convierten en saltos de línea.
const caCert = text('DB_CA_CERT').replace(/\\n/g, '\n')
export const dbConfig = {
  host: text('DB_HOST') || 'localhost',
  port: Number(env.DB_PORT || 3306),
  user: text('DB_USER') || 'root',
  password: env.DB_PASSWORD ?? '',
  database: text('DB_NAME') || 'mitienda',
  // Aiven exige conexión segura: pegá su "CA certificate" en DB_CA_CERT.
  ssl: sslEnabled ? (caCert ? { ca: caCert } : { rejectUnauthorized: false }) : undefined,
}
if (sslEnabled && !caCert) {
  console.warn('DB_SSL está activado pero falta DB_CA_CERT: la conexión se cifra, pero sin verificar el certificado del servidor.')
}

// ---------- Fotos ----------
// Las fotos subidas desde el panel van a Cloudinary si está configurado; si no, a una carpeta local (solo para desarrollo:
// en Render gratis esa carpeta se borra en cada reinicio).
export const cloudinaryConfig = {
  cloud_name: text('CLOUDINARY_CLOUD_NAME'),
  api_key: text('CLOUDINARY_API_KEY'),
  api_secret: text('CLOUDINARY_API_SECRET'),
}
export const cloudinaryEnabled = Boolean(cloudinaryConfig.cloud_name && cloudinaryConfig.api_key && cloudinaryConfig.api_secret)
export const DATA_DIR = env.DATA_DIR ? path.resolve(env.DATA_DIR) : __dirname
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads')

// ---------- Direcciones ----------
// Dirección de la tienda (Netlify): a dónde vuelven los clientes desde Mercado Pago y los links de los emails.
export const FRONTEND_URL = (text('FRONTEND_URL') || 'http://localhost:5180').replace(/\/$/, '')
// Dirección pública de este servidor (Render), para los avisos de pago de Mercado Pago.
export const PUBLIC_API_URL = text('PUBLIC_API_URL').replace(/\/$/, '')
// Sitios que pueden usar la API. Además de FRONTEND_URL, se pueden agregar otros separados por coma.
export const CORS_ORIGINS = [FRONTEND_URL, ...text('CORS_ORIGINS').split(',')]
  .map((s) => s.trim().replace(/\/$/, ''))
  .filter(Boolean)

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
