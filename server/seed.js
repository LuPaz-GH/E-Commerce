// Datos iniciales: se cargan solo si las tablas están vacías.
import bcrypt from 'bcryptjs'
import { get, run, transaction } from './db.js'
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

const count = async (table) => Number((await get(`SELECT COUNT(*) AS n FROM ${table}`)).n)

export async function seedDatabase() {
  if ((await count('products')) === 0) {
    await transaction(async () => {
      for (const p of products) await saveProduct({ variants: [], stock: 0, compare_at_price: sampleOffers[p.name]?.[1] ?? null, ...p })
    })
    console.log(`Se cargaron ${products.length} productos de ejemplo.`)
  }

  // Catálogo ampliado de ejemplo: se carga una sola vez (si después borrás productos, no vuelven).
  // Para no cargarlo, poné SAMPLE_CATALOG=false antes del primer arranque.
  if (!(await get("SELECT name FROM settings WHERE name = 'sample_catalog'"))) {
    if (process.env.SAMPLE_CATALOG !== 'false') {
      console.log('Cargando el catálogo de ejemplo (la primera vez puede tardar un minuto)...')
      const added = await transaction(async () => {
        let n = 0
        for (const p of catalog) {
          if (await get('SELECT id FROM products WHERE name = ?', [p.name])) continue
          await saveProduct({ variants: [], ...p })
          n++
        }
        return n
      })
      if (added) console.log(`Se cargaron ${added} productos del catálogo de ejemplo.`)
    }
    await run("INSERT INTO settings (name, value) VALUES ('sample_catalog', ?)", [new Date().toISOString()])
  }

  if ((await count('shipping_zones')) === 0) {
    for (const z of zones) {
      await run('INSERT INTO shipping_zones (name, zip_from, zip_to, cost, days) VALUES (?, ?, ?, ?, ?)', [z.name, z.zip_from, z.zip_to, z.cost, z.days])
    }
  }

  if ((await count('coupons')) === 0) {
    await run("INSERT INTO coupons (code, type, value) VALUES ('BIENVENIDA10', 'percent', 10)")
  }

  if (!(await get("SELECT id FROM users WHERE role = 'admin'"))) {
    const email = (process.env.ADMIN_EMAIL || 'admin@mitienda.com').trim().toLowerCase()
    const password = process.env.ADMIN_PASSWORD || 'admin123'
    await run("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')", [
      'Administrador',
      email,
      await bcrypt.hash(password, 10),
    ])
    console.log(`Usuario administrador creado: ${email}`)
  }

  // Si el administrador sigue con la contraseña de ejemplo y en el .env (o en Render) hay otra,
  // se cambia sola, junto con el email. Si no hay otra, solo se avisa.
  const admin = await get("SELECT id, password_hash FROM users WHERE role = 'admin' ORDER BY id LIMIT 1")
  if (admin && (await bcrypt.compare('admin123', admin.password_hash))) {
    const newPassword = process.env.ADMIN_PASSWORD ?? ''
    const newEmail = (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase()
    if (newPassword && newPassword !== 'admin123') {
      const taken = newEmail && (await get('SELECT id FROM users WHERE email = ? AND id <> ?', [newEmail, admin.id]))
      await run('UPDATE users SET password_hash = ?, email = COALESCE(?, email), token_version = token_version + 1 WHERE id = ?', [
        await bcrypt.hash(newPassword, 10),
        newEmail && !taken ? newEmail : null,
        admin.id,
      ])
      console.log('Se cambió la contraseña de ejemplo del administrador por la de ADMIN_PASSWORD.')
    } else {
      console.warn('ATENCIÓN: el administrador usa la contraseña de ejemplo "admin123". Cambiala antes de publicar la tienda.')
    }
  }
}
