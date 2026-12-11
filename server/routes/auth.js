import crypto from 'node:crypto'
import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { rateLimit } from 'express-rate-limit'
import { db, transaction } from '../db.js'
import { HttpError, isEmail, requiredText } from '../http.js'
import { signToken, requireAuth, publicUser } from '../auth.js'
import { sendPasswordReset } from '../email.js'
import { FRONTEND_URL } from '../config.js'

const router = Router()

// Limita los intentos por IP para frenar a quien prueba contraseñas al azar.
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Demasiados intentos. Probá de nuevo en unos minutos.' },
})

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex')
const normalizeEmail = (value) => String(value ?? '').trim().toLowerCase()

function checkPassword(password) {
  if (password.length < 6) throw new HttpError(400, 'La contraseña debe tener al menos 6 caracteres.')
  if (password.length > 200) throw new HttpError(400, 'La contraseña es demasiado larga.')
}

router.post('/register', limiter, (req, res) => {
  const name = requiredText(req.body?.name, 'Ingresá tu nombre.', 100)
  const email = normalizeEmail(req.body?.email)
  const password = String(req.body?.password ?? '')
  if (!isEmail(email)) throw new HttpError(400, 'Ingresá un email válido.')
  checkPassword(password)
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
    throw new HttpError(409, 'Ya existe una cuenta con ese email.')
  }

  const { lastInsertRowid } = db
    .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
    .run(name, email, bcrypt.hashSync(password, 10))
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(lastInsertRowid)
  res.status(201).json({ token: signToken(user), user: publicUser(user) })
})

router.post('/login', limiter, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizeEmail(req.body?.email))
  if (!user || !bcrypt.compareSync(String(req.body?.password ?? ''), user.password_hash)) {
    throw new HttpError(401, 'Email o contraseña incorrectos.')
  }
  res.json({ token: signToken(user), user: publicUser(user) })
})

router.get('/me', requireAuth, (req, res) => res.json(req.user))

// Siempre responde lo mismo, exista o no la cuenta, para no revelar qué emails están registrados.
router.post('/forgot', limiter, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizeEmail(req.body?.email))
  if (user) {
    const token = crypto.randomBytes(32).toString('hex')
    db.prepare("INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, datetime('now', '+1 hour'))")
      .run(user.id, sha256(token))
    sendPasswordReset(user, `${FRONTEND_URL}/restablecer?token=${token}`)
  }
  res.json({ ok: true })
})

router.post('/reset', limiter, (req, res) => {
  const password = String(req.body?.password ?? '')
  checkPassword(password)
  const reset = db
    .prepare("SELECT * FROM password_resets WHERE token_hash = ? AND used = 0 AND expires_at > datetime('now')")
    .get(sha256(String(req.body?.token ?? '')))
  if (!reset) throw new HttpError(400, 'El link no es válido o ya venció. Pedí uno nuevo.')

  transaction(() => {
    // Cambiar token_version cierra las sesiones abiertas en otros dispositivos.
    db.prepare('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?')
      .run(bcrypt.hashSync(password, 10), reset.user_id)
    db.prepare('UPDATE password_resets SET used = 1 WHERE user_id = ?').run(reset.user_id)
  })
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(reset.user_id)
  res.json({ token: signToken(user), user: publicUser(user) })
})

export default router
