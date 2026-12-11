import { MercadoPagoConfig, Preference, Payment } from 'mercadopago'
import { FRONTEND_URL, PUBLIC_API_URL } from './config.js'
import { getStore } from './settings.js'

const accessToken = process.env.MP_ACCESS_TOKEN?.trim()
const client = accessToken ? new MercadoPagoConfig({ accessToken }) : null

export const mercadoPagoEnabled = Boolean(client)

/**
 * Crea una "preferencia" de Checkout Pro y devuelve el link de pago.
 * Al terminar, Mercado Pago redirige al cliente a /pedido/:id con el resultado.
 */
export async function createPaymentLink(order) {
  const store = getStore()
  // Mercado Pago no acepta ítems con precio negativo: si hay descuento, se cobra el total en un solo ítem.
  const items = order.discount
    ? [{ id: `pedido-${order.id}`, title: `Pedido #${order.id} en ${store.name}`, quantity: 1, unit_price: order.total, currency_id: 'ARS' }]
    : [
        ...order.items.map((i) => ({
          id: String(i.product_id ?? 'producto'),
          title: i.variant_name ? `${i.name} (${i.variant_name})` : i.name,
          quantity: i.quantity,
          unit_price: i.price,
          currency_id: 'ARS',
        })),
        ...(order.shipping_cost > 0
          ? [{ id: 'envio', title: 'Envío', quantity: 1, unit_price: order.shipping_cost, currency_id: 'ARS' }]
          : []),
      ]

  const backUrl = `${FRONTEND_URL}/pedido/${order.id}`
  const preference = await new Preference(client).create({
    body: {
      items,
      external_reference: String(order.id),
      statement_descriptor: store.name.slice(0, 22),
      back_urls: { success: backUrl, failure: backUrl, pending: backUrl },
      // Mercado Pago solo acepta el regreso automático con direcciones https.
      ...(FRONTEND_URL.startsWith('https://') && { auto_return: 'approved' }),
      // El aviso automático (webhook) necesita una dirección pública; en localhost no se usa.
      ...(PUBLIC_API_URL && { notification_url: `${PUBLIC_API_URL}/api/payments/webhook` }),
    },
  })

  return accessToken.startsWith('TEST-') ? preference.sandbox_init_point : preference.init_point
}

/** Consulta un pago directamente a Mercado Pago (no confiamos en lo que manda el navegador). */
export const fetchPayment = (id) => new Payment(client).get({ id })
