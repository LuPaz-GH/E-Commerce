// Conexión a MySQL (en tu compu, tu MySQL; publicado, Aiven u otro MySQL en la nube).
import { AsyncLocalStorage } from 'node:async_hooks'
import mysql from 'mysql2/promise'
import { dbConfig } from './config.js'

const connectionOptions = {
  host: dbConfig.host,
  port: dbConfig.port,
  user: dbConfig.user,
  password: dbConfig.password,
  ssl: dbConfig.ssl,
  charset: 'utf8mb4',
  dateStrings: true, // fechas como texto "2026-01-31 18:30:00" (en UTC)
  decimalNumbers: true, // SUM() y AVG() como números
  connectTimeout: 20000,
}

// Si la base de datos no existe, se crea (en Aiven y en tu compu el usuario tiene permiso).
async function ensureDatabase() {
  const conn = await mysql.createConnection(connectionOptions)
  try {
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${dbConfig.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`)
  } finally {
    await conn.end()
  }
}

export let pool

/** Consultas dentro de una transacción usan la misma conexión (sin tener que pasarla a mano). */
const currentTransaction = new AsyncLocalStorage()
const runner = () => currentTransaction.getStore() ?? pool

/** Devuelve todas las filas. */
export async function all(sql, params = []) {
  const [rows] = await runner().query(sql, params)
  return rows
}

/** Devuelve la primera fila, o null. */
export async function get(sql, params = []) {
  return (await all(sql, params))[0] ?? null
}

/** Para INSERT/UPDATE/DELETE: devuelve { insertId, changes }. */
export async function run(sql, params = []) {
  const [result] = await runner().query(sql, params)
  return { insertId: result.insertId, changes: result.affectedRows }
}

/** Ejecuta fn dentro de una transacción: si algo falla, no se guarda nada. */
export async function transaction(fn) {
  // Si ya hay una transacción abierta, esta operación pasa a ser parte de ella.
  if (currentTransaction.getStore()) return fn()
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const result = await currentTransaction.run(conn, fn)
    await conn.commit()
    return result
  } catch (err) {
    await conn.rollback().catch(() => {})
    throw err
  } finally {
    conn.release()
  }
}

// Todas las tablas tienen clave primaria (Aiven y TiDB lo exigen).
// El comentario /*T![auto_id_cache] ... */ solo lo lee TiDB: hace que los números de pedido sean consecutivos
// (1, 2, 3...). MySQL lo ignora.
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(100) NOT NULL,
    email         VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(100) NOT NULL,
    role          VARCHAR(20) NOT NULL DEFAULT 'customer',
    token_version INT NOT NULL DEFAULT 0,
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) /*T![auto_id_cache] AUTO_ID_CACHE=1 */`,
  `CREATE TABLE IF NOT EXISTS products (
    id               INT AUTO_INCREMENT PRIMARY KEY,
    name             VARCHAR(200) NOT NULL,
    category         VARCHAR(60) NOT NULL,
    price            INT NOT NULL,
    compare_at_price INT NULL,
    stock            INT NOT NULL DEFAULT 0,
    images           TEXT NOT NULL,
    description      TEXT NOT NULL,
    created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX (category)
  ) /*T![auto_id_cache] AUTO_ID_CACHE=1 */`,
  `CREATE TABLE IF NOT EXISTS product_variants (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    product_id INT NOT NULL,
    name       VARCHAR(60) NOT NULL,
    stock      INT NOT NULL DEFAULT 0,
    position   INT NOT NULL DEFAULT 0,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  ) /*T![auto_id_cache] AUTO_ID_CACHE=1 */`,
  `CREATE TABLE IF NOT EXISTS orders (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    user_id         INT NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'pendiente',
    payment_method  VARCHAR(20) NOT NULL,
    payment_id      VARCHAR(40) NULL,
    subtotal        INT NOT NULL,
    discount        INT NOT NULL DEFAULT 0,
    coupon_code     VARCHAR(30) NULL,
    shipping_method VARCHAR(20) NOT NULL DEFAULT 'envio',
    shipping_zone   VARCHAR(60) NULL,
    shipping_cost   INT NOT NULL,
    total           INT NOT NULL,
    ship_name       VARCHAR(200) NOT NULL,
    ship_phone      VARCHAR(40) NOT NULL,
    ship_address    VARCHAR(200) NOT NULL,
    ship_city       VARCHAR(100) NOT NULL,
    ship_zip        VARCHAR(10) NOT NULL,
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  ) /*T![auto_id_cache] AUTO_ID_CACHE=1 */`,
  `CREATE TABLE IF NOT EXISTS order_items (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    order_id     INT NOT NULL,
    product_id   INT NULL,
    variant_id   INT NULL,
    variant_name VARCHAR(60) NULL,
    name         VARCHAR(200) NOT NULL,
    price        INT NOT NULL,
    quantity     INT NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
    FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE SET NULL
  ) /*T![auto_id_cache] AUTO_ID_CACHE=1 */`,
  `CREATE TABLE IF NOT EXISTS coupons (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    code         VARCHAR(30) NOT NULL UNIQUE,
    type         VARCHAR(10) NOT NULL,
    value        INT NOT NULL,
    min_purchase INT NOT NULL DEFAULT 0,
    max_uses     INT NULL,
    uses         INT NOT NULL DEFAULT 0,
    expires_at   DATE NULL,
    active       TINYINT NOT NULL DEFAULT 1,
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) /*T![auto_id_cache] AUTO_ID_CACHE=1 */`,
  `CREATE TABLE IF NOT EXISTS shipping_zones (
    id       INT AUTO_INCREMENT PRIMARY KEY,
    name     VARCHAR(60) NOT NULL,
    zip_from INT NOT NULL,
    zip_to   INT NOT NULL,
    cost     INT NOT NULL,
    days     VARCHAR(60) NOT NULL DEFAULT ''
  ) /*T![auto_id_cache] AUTO_ID_CACHE=1 */`,
  `CREATE TABLE IF NOT EXISTS reviews (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    product_id INT NOT NULL,
    user_id    INT NOT NULL,
    rating     TINYINT NOT NULL,
    comment    TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (product_id, user_id),
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) /*T![auto_id_cache] AUTO_ID_CACHE=1 */`,
  `CREATE TABLE IF NOT EXISTS password_resets (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    user_id    INT NOT NULL,
    token_hash CHAR(64) NOT NULL UNIQUE,
    expires_at DATETIME NOT NULL,
    used       TINYINT NOT NULL DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) /*T![auto_id_cache] AUTO_ID_CACHE=1 */`,
  `CREATE TABLE IF NOT EXISTS withdrawal_requests (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    code         VARCHAR(20) NOT NULL UNIQUE,
    order_number VARCHAR(40) NOT NULL,
    name         VARCHAR(100) NOT NULL,
    email        VARCHAR(190) NOT NULL,
    phone        VARCHAR(40) NOT NULL DEFAULT '',
    reason       TEXT NOT NULL,
    status       VARCHAR(20) NOT NULL DEFAULT 'pendiente',
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) /*T![auto_id_cache] AUTO_ID_CACHE=1 */`,
  `CREATE TABLE IF NOT EXISTS settings (
    name  VARCHAR(60) PRIMARY KEY,
    value TEXT NOT NULL
  ) /*T![auto_id_cache] AUTO_ID_CACHE=1 */`,
]

/** Conecta, crea la base y las tablas si faltan. Se llama una vez al arrancar. */
export async function initDatabase() {
  await ensureDatabase()
  pool = mysql.createPool({ ...connectionOptions, database: dbConfig.database, connectionLimit: 5, enableKeepAlive: true })
  // Todas las fechas se guardan en UTC.
  pool.on('connection', (conn) => conn.query("SET time_zone = '+00:00'"))
  for (const sql of SCHEMA) await pool.query(sql)
}
