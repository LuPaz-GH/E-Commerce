// Datos iniciales: se cargan solo si las tablas están vacías.
import bcrypt from 'bcryptjs'
import { db } from './db.js'
import { saveProduct } from './services.js'
import { sampleImages as img, sampleOffers } from './sampleImages.js'
import { catalog } from './catalog.js'

const sizes = (...pairs) => pairs.map(([name, stock]) => ({ name, stock }))

const products = [
  { name: 'Auriculares Inalámbricos', category: 'Electrónica', price: 45999, stock: 12, images: img.headphones, description: 'Auriculares bluetooth con cancelación de ruido y 30 horas de batería.' },
  { name: 'Reloj Inteligente', category: 'Electrónica', price: 89999, stock: 8, images: img.smartwatch, description: 'Monitorea tu actividad, ritmo cardíaco y sueño. Resistente al agua.' },
  { name: 'Parlante Portátil', category: 'Electrónica', price: 32500, stock: 20, images: img.speaker, description: 'Sonido potente en un formato compacto, ideal para llevar a todos lados.' },
  { name: 'Remera de Algodón', category: 'Ropa', price: 12999, images: img.tshirt, variants: sizes(['S', 8], ['M', 12], ['L', 12], ['XL', 8]), description: 'Remera 100% algodón, corte clásico.' },
  { name: 'Campera de Jean', category: 'Ropa', price: 54999, images: img.jacket, variants: sizes(['S', 2], ['M', 2], ['L', 2]), description: 'Campera de jean clásica, ideal para media estación.' },
  { name: 'Zapatillas Urbanas', category: 'Ropa', price: 74999, images: img.sneakers, variants: sizes(['38', 2], ['39', 2], ['40', 3], ['41', 2], ['42', 1]), description: 'Zapatillas cómodas y livianas para el día a día.' },
  { name: 'Taza de Cerámica', category: 'Hogar', price: 6999, images: img.mug, variants: sizes(['Blanca', 20], ['Negra', 15], ['Verde', 15]), description: 'Taza artesanal de cerámica, apta microondas y lavavajillas.' },
  { name: 'Lámpara de Escritorio', category: 'Hogar', price: 28999, stock: 15, images: img.lamp, description: 'Lámpara LED regulable con tres tonos de luz.' },
  { name: 'Set de Almohadones', category: 'Hogar', price: 19999, stock: 18, images: img.pillows, description: 'Set de 2 almohadones decorativos con funda lavable.' },
  { name: 'Mochila Urbana', category: 'Accesorios', price: 38999, stock: 14, images: img.backpack, description: 'Mochila con compartimento acolchado para notebook de hasta 15".' },
  { name: 'Anteojos de Sol', category: 'Accesorios', price: 24999, stock: 22, images: img.sunglasses, description: 'Anteojos con protección UV400 y marco liviano.' },
  { name: 'Billetera de Cuero', category: 'Accesorios', price: 17999, stock: 30, images: img.wallet, description: 'Billetera de cuero genuino con múltiples compartimentos.' },
]

// Zonas de envío por código postal (se pueden cambiar desde el panel).
// Si un código postal entra en varias zonas, se usa la más específica (el rango más chico).
const zones = [
  { name: 'CABA', zip_from: 1000, zip_to: 1499, cost: 4500, days: '1 a 2 días hábiles' },
  { name: 'Gran Buenos Aires', zip_from: 1600, zip_to: 1899, cost: 6500, days: '2 a 3 días hábiles' },
  { name: 'Resto del país', zip_from: 1000, zip_to: 9999, cost: 9500, days: '3 a 7 días hábiles' },
]

export function seedDatabase() {
  if (db.prepare('SELECT COUNT(*) AS n FROM products').get().n === 0) {
    for (const p of products) saveProduct({ variants: [], stock: 0, compare_at_price: sampleOffers[p.name]?.[1] ?? null, ...p })
    console.log(`Se cargaron ${products.length} productos de ejemplo.`)
  }

  // Catálogo ampliado de ejemplo: se carga una sola vez (si después borrás productos, no vuelven).
  // Para no cargarlo, poné SAMPLE_CATALOG=false en el .env antes del primer arranque.
  if (!db.prepare("SELECT 1 FROM settings WHERE key = 'sample_catalog'").get()) {
    if (process.env.SAMPLE_CATALOG !== 'false') {
      const exists = db.prepare('SELECT 1 FROM products WHERE name = ?')
      let added = 0
      for (const p of catalog) {
        if (exists.get(p.name)) continue
        saveProduct({ variants: [], ...p })
        added++
      }
      if (added) console.log(`Se cargaron ${added} productos del catálogo de ejemplo.`)
    }
    db.prepare("INSERT INTO settings (key, value) VALUES ('sample_catalog', datetime('now'))").run()
  }

  if (db.prepare('SELECT COUNT(*) AS n FROM shipping_zones').get().n === 0) {
    const insert = db.prepare('INSERT INTO shipping_zones (name, zip_from, zip_to, cost, days) VALUES (?, ?, ?, ?, ?)')
    for (const z of zones) insert.run(z.name, z.zip_from, z.zip_to, z.cost, z.days)
  }

  if (db.prepare('SELECT COUNT(*) AS n FROM coupons').get().n === 0) {
    db.prepare("INSERT INTO coupons (code, type, value) VALUES ('BIENVENIDA10', 'percent', 10)").run()
  }

  if (!db.prepare("SELECT 1 FROM users WHERE role = 'admin'").get()) {
    const email = (process.env.ADMIN_EMAIL || 'admin@mitienda.com').trim().toLowerCase()
    const password = process.env.ADMIN_PASSWORD || 'admin123'
    db.prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')").run(
      'Administrador',
      email,
      bcrypt.hashSync(password, 10)
    )
    console.log(`Usuario administrador creado: ${email}`)
  }

  // Aviso si el administrador sigue con la contraseña de ejemplo.
  const admin = db.prepare("SELECT password_hash FROM users WHERE role = 'admin' ORDER BY id LIMIT 1").get()
  if (admin && bcrypt.compareSync('admin123', admin.password_hash)) {
    console.warn('ATENCIÓN: el administrador usa la contraseña de ejemplo "admin123". Cambiala antes de publicar la tienda.')
  }
}
