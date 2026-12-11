// Rutas públicas: configuración de la tienda, cotización de envío, cupones y botón de arrepentimiento.
import crypto from 'node:crypto'
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { db } from '../db.js'
import { HttpError, isEmail, requiredText, optionalText } from '../http.js'
import { applyCoupon, quoteShipping } from '../services.js'
import { mercadoPagoEnabled } from '../mercadopago.js'
import { sendWithdrawal } from '../email.js'
import { getSettings, getStore } from '../settings.js'

const router = Router()

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Demasiados intentos. Probá de nuevo en unos minutos.' },
})

router.get('/config', (req, res) => {
  const s = getSettings()
  res.json({
    store: getStore(),
    mercadopagoEnabled: mercadoPagoEnabled,
    freeShippingFrom: s.freeShippingFrom,
    pickupAddress: s.pickupAddress,
    transferInfo: s.transferInfo,
    installments: s.installments > 1 ? s.installments : 0,
  })
})

// El monto solo se usa para mostrar si el envío es gratis; al confirmar el pedido se recalcula todo.
router.get('/shipping/quote', (req, res) => {
  res.json(quoteShipping({ method: 'envio', zip: req.query.zip, amount: Number(req.query.amount) || 0 }))
})

router.post('/coupons/validate', limiter, (req, res) => {
  const { coupon, discount } = applyCoupon(req.body?.code, Number(req.body?.subtotal) || 0)
  res.json({ code: coupon.code, type: coupon.type, value: coupon.value, discount })
})

// Botón de arrepentimiento: no requiere cuenta, para que sea tan fácil como comprar.
router.post('/withdrawals', limiter, (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase()
  if (!isEmail(email)) throw new HttpError(400, 'Ingresá un email válido.')
  const request = {
    code: `ARR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    order_number: requiredText(req.body?.orderNumber, 'Ingresá el número de pedido.', 40).replace(/^#/, ''),
    name: requiredText(req.body?.name, 'Ingresá tu nombre.', 100),
    email,
    phone: optionalText(req.body?.phone, 40),
    reason: optionalText(req.body?.reason, 2000),
  }
  db.prepare('INSERT INTO withdrawal_requests (code, order_number, name, email, phone, reason) VALUES (?, ?, ?, ?, ?, ?)')
    .run(request.code, request.order_number, request.name, request.email, request.phone, request.reason)
  sendWithdrawal(request)
  res.status(201).json({ code: request.code })
})

export default router
