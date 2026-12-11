import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { DB_PATH } from './config.js'
import { sampleImages, sampleOffers } from './sampleImages.js'

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true })
export const db = new DatabaseSync(DB_PATH)

db.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL DEFAULT 'customer',
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS products (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    category    TEXT NOT NULL,
    price       INTEGER NOT NULL,
    stock       INTEGER NOT NULL DEFAULT 0,
    image       TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS orders (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id        INTEGER NOT NULL REFERENCES users(id),
    status         TEXT NOT NULL DEFAULT 'pendiente',
    payment_method TEXT NOT NULL,
    payment_id     TEXT,
    subtotal       INTEGER NOT NULL,
    shipping_cost  INTEGER NOT NULL,
    total          INTEGER NOT NULL,
    ship_name      TEXT NOT NULL,
    ship_phone     TEXT NOT NULL,
    ship_address   TEXT NOT NULL,
    ship_city      TEXT NOT NULL,
    ship_zip       TEXT NOT NULL,
    created_at     TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
    name       TEXT NOT NULL,
    price      INTEGER NOT NULL,
    quantity   INTEGER NOT NULL
  );
`)

/** Ejecuta fn dentro de una transacción: si algo falla, no se guarda nada. */
let depth = 0

export function transaction(fn) {
  // Si ya hay una transacción abierta, esta operación pasa a ser parte de ella.
  if (depth > 0) return fn()
  depth++
  try {
    return runTransaction(fn)
  } finally {
    depth--
  }
}

function runTransaction(fn) {
  db.exec('BEGIN')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
}

// Migraciones: cada cambio de estructura se aplica una sola vez, en orden,
// así una base de datos existente se actualiza sin perder información.
const migrations = [
  `
  -- Varias fotos por producto
  ALTER TABLE products ADD COLUMN images TEXT NOT NULL DEFAULT '[]';
  UPDATE products SET images = json_array(image) WHERE image != '';
  ALTER TABLE products DROP COLUMN image;

  -- Variantes (talle, color...) con stock propio
  CREATE TABLE product_variants (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    name       TEXT NOT NULL,
    stock      INTEGER NOT NULL DEFAULT 0,
    position   INTEGER NOT NULL DEFAULT 0
  );
  ALTER TABLE order_items ADD COLUMN variant_id INTEGER REFERENCES product_variants(id) ON DELETE SET NULL;
  ALTER TABLE order_items ADD COLUMN variant_name TEXT;

  -- Cupones y forma de entrega en los pedidos
  ALTER TABLE orders ADD COLUMN discount INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE orders ADD COLUMN coupon_code TEXT;
  ALTER TABLE orders ADD COLUMN shipping_method TEXT NOT NULL DEFAULT 'envio';
  ALTER TABLE orders ADD COLUMN shipping_zone TEXT;

  CREATE TABLE coupons (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    code         TEXT NOT NULL UNIQUE COLLATE NOCASE,
    type         TEXT NOT NULL CHECK (type IN ('percent', 'fixed')),
    value        INTEGER NOT NULL,
    min_purchase INTEGER NOT NULL DEFAULT 0,
    max_uses     INTEGER,
    uses         INTEGER NOT NULL DEFAULT 0,
    expires_at   TEXT,
    active       INTEGER NOT NULL DEFAULT 1,
    created_at   TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE shipping_zones (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    name     TEXT NOT NULL,
    zip_from INTEGER NOT NULL,
    zip_to   INTEGER NOT NULL,
    cost     INTEGER NOT NULL,
    days     TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE reviews (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rating     INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment    TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (product_id, user_id)
  );

  -- Recuperación de contraseña
  ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0;
  CREATE TABLE password_resets (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    used       INTEGER NOT NULL DEFAULT 0
  );

  -- Botón de arrepentimiento
  CREATE TABLE withdrawal_requests (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    code         TEXT NOT NULL UNIQUE,
    order_number TEXT NOT NULL,
    name         TEXT NOT NULL,
    email        TEXT NOT NULL,
    phone        TEXT NOT NULL DEFAULT '',
    reason       TEXT NOT NULL DEFAULT '',
    status       TEXT NOT NULL DEFAULT 'pendiente',
    created_at   TEXT NOT NULL DEFAULT (datetime('now'))
  );
  `,

  // Fotos reales para los productos de ejemplo: solo reemplaza las fotos al azar de picsum.photos,
  // así no se pisan fotos que ya hayas cambiado.
  () => {
    const update = db.prepare('UPDATE products SET images = ? WHERE images LIKE ?')
    for (const [seed, urls] of Object.entries(sampleImages)) {
      update.run(JSON.stringify(urls), `%picsum.photos/seed/${seed}/%`)
    }
  },

  // Precio anterior (para mostrar ofertas con precio tachado y % de descuento).
  () => {
    db.exec('ALTER TABLE products ADD COLUMN compare_at_price INTEGER')
    // Ofertas de ejemplo, solo si el producto de ejemplo sigue con su precio original.
    const set = db.prepare('UPDATE products SET compare_at_price = ? WHERE name = ? AND price = ?')
    for (const [name, [price, compare]] of Object.entries(sampleOffers)) set.run(compare, name, price)
  },

  // Ajustes internos (por ejemplo, para saber si ya se cargó el catálogo de ejemplo).
  `CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
]

let version = db.prepare('PRAGMA user_version').get().user_version
for (; version < migrations.length; version++) {
  const migration = migrations[version]
  transaction(() => {
    if (typeof migration === 'function') migration()
    else db.exec(migration)
    db.exec(`PRAGMA user_version = ${version + 1}`)
  })
}
