// Copia los datos de la base vieja (SQLite, server/tienda.db) a MySQL.
// Uso:  npm run importar-sqlite -- --confirmar
// OJO: borra lo que haya en la base MySQL configurada en el .env y la reemplaza por los datos de tienda.db.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { initDatabase, all, run, transaction, pool } from '../db.js'
import { dbConfig } from '../config.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SQLITE_PATH = process.env.SQLITE_PATH || path.join(__dirname, '..', 'tienda.db')

// En este orden, para respetar las relaciones entre tablas.
const TABLES = ['users', 'products', 'product_variants', 'orders', 'order_items', 'coupons', 'shipping_zones', 'reviews', 'withdrawal_requests', 'settings']

if (!process.argv.includes('--confirmar')) {
  console.log(`Esto BORRA los datos de la base MySQL "${dbConfig.database}" (${dbConfig.host}) y copia los de ${SQLITE_PATH}.`)
  console.log('Si estás de acuerdo, corré:  npm run importar-sqlite -- --confirmar')
  process.exit(0)
}
if (!fs.existsSync(SQLITE_PATH)) {
  console.error(`No se encontró la base vieja en ${SQLITE_PATH}.`)
  process.exit(1)
}

const sqlite = new DatabaseSync(SQLITE_PATH, { readOnly: true })
const sqliteTables = new Set(sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((t) => t.name))

await initDatabase()
const summary = await transaction(async () => {
  await run('SET FOREIGN_KEY_CHECKS = 0')
  const counts = {}
  for (const table of [...TABLES].reverse()) await run(`DELETE FROM ${table}`)
  for (const table of TABLES) {
    if (!sqliteTables.has(table)) continue
    const columns = new Set((await all(`SHOW COLUMNS FROM ${table}`)).map((c) => c.Field))
    let rows = sqlite.prepare(`SELECT * FROM ${table}`).all()
    // En SQLite la columna se llamaba "key".
    if (table === 'settings') rows = rows.map(({ key, ...r }) => ({ name: key, ...r }))
    for (const row of rows) {
      const cols = Object.keys(row).filter((c) => columns.has(c))
      await run(`INSERT INTO ${table} (${cols.map((c) => `\`${c}\``).join(', ')}) VALUES (?)`, [cols.map((c) => row[c])])
    }
    counts[table] = rows.length
  }
  await run('SET FOREIGN_KEY_CHECKS = 1')
  return counts
})

console.log('Datos copiados a MySQL:')
for (const [table, n] of Object.entries(summary)) console.log(`  ${table}: ${n}`)
console.log('Listo. Ya podés correr npm run dev.')
await pool.end()
