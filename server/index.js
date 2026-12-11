import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import multer from 'multer'
import { PORT, UPLOADS_DIR, TRUST_PROXY, CORS_ORIGINS, isProduction, cloudinaryEnabled, dbConfig } from './config.js'
import { initDatabase } from './db.js'
import { loadSettings } from './settings.js'
import { HttpError } from './http.js'
import { seedDatabase } from './seed.js'
import { mercadoPagoEnabled } from './mercadopago.js'
import { emailEnabled } from './email.js'
import shopRouter from './routes/shop.js'
import authRouter from './routes/auth.js'
import productsRouter from './routes/products.js'
import { ordersRouter, paymentsRouter } from './routes/orders.js'
import adminRouter from './routes/admin.js'

// Conexión a MySQL, datos de la tienda y datos iniciales, antes de aceptar visitas.
try {
  await initDatabase()
} catch (err) {
  console.error(`No se pudo conectar a MySQL (${dbConfig.user}@${dbConfig.host}:${dbConfig.port}): ${err.message}`)
  console.error('Revisá DB_HOST, DB_PORT, DB_USER, DB_PASSWORD y DB_NAME en el .env (o en las variables de Render).')
  process.exit(1)
}
await loadSettings()
await seedDatabase()

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()
app.set('trust proxy', TRUST_PROXY)

// La tienda (Netlify) y la API (Render) están en direcciones distintas: se habilita solo la de la tienda.
app.use(cors({ origin: CORS_ORIGINS, maxAge: 86400 }))

// Cabeceras de seguridad. Se permiten imágenes de cualquier sitio https (para fotos por link).
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        'img-src': ["'self'", 'data:', 'https:'],
        'style-src': ["'self'", "'unsafe-inline'"],
        'upgrade-insecure-requests': isProduction ? [] : null,
      },
    },
    // Permite que la tienda en otra dirección muestre las fotos guardadas en este servidor.
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
)
// Las planillas de productos pueden ser grandes.
app.use('/api/admin/products/import', express.json({ limit: '5mb' }))
app.use(express.json({ limit: '200kb' }))

app.use('/api', shopRouter)
app.use('/api/auth', authRouter)
app.use('/api/products', productsRouter)
app.use('/api/orders', ordersRouter)
app.use('/api/payments', paymentsRouter)
app.use('/api/admin', adminRouter)
app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '30d' }))

// Sitio compilado (producción): el mismo servidor entrega la tienda.
const distDir = path.join(__dirname, '..', 'dist')
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir))
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next()
    res.sendFile(path.join(distDir, 'index.html'))
  })
}

app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }))

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'Cada imagen puede pesar hasta 5 MB.' : 'No se pudieron subir las imágenes.'
    return res.status(400).json({ error: message })
  }
  if (err instanceof HttpError || (err.status && err.status < 500)) {
    return res.status(err.status).json({ error: err.message })
  }
  console.error(err)
  res.status(500).json({ error: 'Error interno del servidor.' })
})

app.listen(PORT, () => {
  console.log(`API escuchando en http://localhost:${PORT}`)
  console.log(mercadoPagoEnabled ? 'Mercado Pago: activado' : 'Mercado Pago: desactivado (falta MP_ACCESS_TOKEN en .env)')
  console.log(emailEnabled ? 'Emails: activados' : 'Emails: se muestran en esta consola (falta configurar SMTP en .env)')
  console.log(cloudinaryEnabled ? 'Fotos: se suben a Cloudinary' : 'Fotos: se guardan en server/uploads (configurá Cloudinary para publicar)')
  console.log(`Base de datos: MySQL ${dbConfig.database} en ${dbConfig.host}`)
})
