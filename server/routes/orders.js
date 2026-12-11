import { Router } from 'express'
import { all } from '../db.js'
import { HttpError } from '../http.js'
import { requireAuth } from '../auth.js'
import { createOrder, cancelOrder, getOrder, getUser, applyPayment } from '../services.js'
import { mercadoPagoEnabled, createPaymentLink, fetchPayment } from '../mercadopago.js'
import { sendOrderCreated, sendOrderPaid } from '../email.js'

export const ordersRouter = Router()
export const paymentsRouter = Router()

async function getOwnOrder(req, id) {
  const order = await getOrder(Number(id))
  if (!order || (order.user_id !== req.user.id && req.user.role !== 'admin')) {
    throw new HttpError(404, 'Pedido no encontrado.')
  }
  return order
}

ordersRouter.post('/', requireAuth, async (req, res) => {
  const { items, shipping, shippingMethod, paymentMethod, couponCode } = req.body ?? {}
  if (paymentMethod === 'mercadopago' && !mercadoPagoEnabled) {
    throw new HttpError(400, 'El pago con Mercado Pago no está disponible.')
  }

  const order = await createOrder({ userId: req.user.id, items, shipping, shippingMethod, paymentMethod, couponCode })

  let paymentUrl = null
  if (paymentMethod === 'mercadopago') {
    try {
      paymentUrl = await createPaymentLink(order)
    } catch (err) {
      console.error('Error al crear el pago en Mercado Pago:', err)
      await cancelOrder(order.id)
      throw new HttpError(502, 'No se pudo iniciar el pago con Mercado Pago. Intentá de nuevo en unos minutos.')
    }
  }

  sendOrderCreated(order, req.user)
  res.status(201).json({ order, paymentUrl })
})

ordersRouter.get('/mine', requireAuth, async (req, res) => {
  const ids = await all('SELECT id FROM orders WHERE user_id = ? ORDER BY id DESC', [req.user.id])
  res.json(await Promise.all(ids.map(({ id }) => getOrder(id))))
})

ordersRouter.get('/:id', requireAuth, async (req, res) => {
  res.json(await getOwnOrder(req, req.params.id))
})

// Generar de nuevo el link de pago (si el cliente no terminó de pagar).
ordersRouter.post('/:id/pay', requireAuth, async (req, res) => {
  const order = await getOwnOrder(req, req.params.id)
  if (order.payment_method !== 'mercadopago' || order.status !== 'pendiente' || !mercadoPagoEnabled) {
    throw new HttpError(400, 'Este pedido no se puede pagar con Mercado Pago.')
  }
  res.json({ paymentUrl: await createPaymentLink(order) })
})

async function registerPayment(order, payment) {
  if (await applyPayment(order, payment)) {
    const paid = await getOrder(order.id)
    sendOrderPaid(paid, await getUser(paid.user_id))
  }
}

// Cuando el cliente vuelve de Mercado Pago, verificamos el pago con la API de Mercado Pago.
paymentsRouter.post('/confirm', requireAuth, async (req, res) => {
  const order = await getOwnOrder(req, req.body?.orderId)
  const paymentId = String(req.body?.paymentId ?? '')
  if (mercadoPagoEnabled && /^\d+$/.test(paymentId)) {
    try {
      await registerPayment(order, await fetchPayment(paymentId))
    } catch (err) {
      console.error('No se pudo verificar el pago:', err)
    }
  }
  res.json(await getOrder(order.id))
})

// Aviso automático de Mercado Pago (requiere PUBLIC_API_URL con una dirección pública).
// Siempre volvemos a consultar el pago a Mercado Pago, así un aviso falso no puede marcar nada como pagado.
paymentsRouter.post('/webhook', async (req, res) => {
  const type = req.query.type ?? req.query.topic ?? req.body?.type
  const id = req.query['data.id'] ?? req.body?.data?.id ?? req.query.id
  if (mercadoPagoEnabled && type === 'payment' && /^\d+$/.test(String(id ?? ''))) {
    try {
      const payment = await fetchPayment(String(id))
      const order = await getOrder(Number(payment.external_reference))
      if (order) await registerPayment(order, payment)
    } catch (err) {
      console.error('Error procesando el aviso de Mercado Pago:', err)
    }
  }
  res.sendStatus(200)
})
