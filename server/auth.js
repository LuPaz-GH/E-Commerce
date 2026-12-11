import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import { db } from './db.js'
import { isProduction } from './config.js'

let SECRET = process.env.JWT_SECRET
if (!SECRET) {
  if (isProduction) {
    console.error('Falta JWT_SECRET en las variables de entorno. El servidor no puede arrancar en producción sin ella.')
    process.exit(1)
  }
  console.warn('JWT_SECRET no está definido en .env: las sesiones se cerrarán cada vez que reinicies el servidor.')
  SECRET = crypto.randomBytes(32).toString('hex')
}

export const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role })

// "ver" permite invalidar todas las sesiones de un usuario (por ejemplo, al cambiar la contraseña).
export const signToken = (user) => jwt.sign({ sub: String(user.id), ver: user.token_version }, SECRET, { expiresIn: '7d' })

function userFromRequest(req) {
  const token = req.headers.authorization?.replace(/^Bearer /, '')
  if (!token) return undefined
  try {
    const { sub, ver } = jwt.verify(token, SECRET)
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(sub))
    if (user && (ver ?? 0) === user.token_version) return user
  } catch {
    // token inválido o vencido
  }
  return null
}

export function requireAuth(req, res, next) {
  const user = userFromRequest(req)
  if (user === undefined) return res.status(401).json({ error: 'Tenés que iniciar sesión.' })
  if (!user) return res.status(401).json({ error: 'Tu sesión venció. Iniciá sesión de nuevo.' })
  req.user = publicUser(user)
  next()
}

/** Como requireAuth, pero deja pasar a quien no inició sesión (req.user queda vacío). */
export function optionalAuth(req, res, next) {
  const user = userFromRequest(req)
  if (user) req.user = publicUser(user)
  next()
}

export function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'No tenés permisos de administrador.' })
    next()
  })
}
