import nodemailer from 'nodemailer'
import { smtp, ADMIN_NOTIFY_EMAIL, FRONTEND_URL } from './config.js'
import { getSettings, getStore } from './settings.js'

const adminEmail = () => ADMIN_NOTIFY_EMAIL || getSettings().email
import { ars } from './http.js'

const transporter = smtp.host
  ? nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined,
    })
  : null

export const emailEnabled = Boolean(transporter)

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

const htmlToText = (html) =>
  html
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g, '$2 ($1)')
    .replace(/<(br|\/p|\/tr|\/h\d|\/div|hr)[^>]*>/g, '\n')
    .replace(/<\/td>/g, '  ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\n\s*\n\s*\n+/g, '\n\n')
    .trim()

function layout(title, body) {
  const store = getStore()
  const footer = [store.legalName || store.name, store.cuit && `CUIT ${store.cuit}`, store.address].filter(Boolean).map(esc).join(' · ')
  return `<!doctype html><html><body style="margin:0;font-family:Arial,Helvetica,sans-serif;background:#f4f5f7;padding:24px;color:#212529">
<div style="max-width:560px;margin:auto;background:#fff;border-radius:8px;padding:28px">
<div style="font-size:20px;font-weight:bold;color:#d4163c;margin-bottom:16px">${esc(store.name)}</div>
<h2 style="font-size:18px;margin:0 0 16px">${esc(title)}</h2>
${body}
<hr style="border:none;border-top:1px solid #e9ecef;margin:28px 0 12px">
<p style="color:#868e96;font-size:12px;margin:0">${footer}</p>
</div></body></html>`
}

const button = (href, label) =>
  `<p style="margin:24px 0"><a href="${esc(href)}" style="background:#d4163c;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;display:inline-block">${esc(label)}</a></p>`

function orderTable(order) {
  const row = (label, value, bold = false) =>
    `<tr><td style="padding:6px 0;${bold ? 'font-weight:bold' : ''}">${label}</td><td style="padding:6px 0;text-align:right;${bold ? 'font-weight:bold' : ''}">${value}</td></tr>`
  const items = order.items
    .map((i) => row(`${esc(i.name)}${i.variant_name ? ` (${esc(i.variant_name)})` : ''} × ${i.quantity}`, ars(i.price * i.quantity)))
    .join('')
  return `<table style="width:100%;border-collapse:collapse;font-size:14px">${items}
${order.discount ? row(`Descuento (${esc(order.coupon_code)})`, `-${ars(order.discount)}`) : ''}
${row(order.shipping_method === 'retiro' ? 'Retiro en el local' : 'Envío', order.shipping_cost ? ars(order.shipping_cost) : 'Gratis')}
${row('Total', ars(order.total), true)}</table>`
}

const orderLink = (order) => `${FRONTEND_URL}/pedido/${order.id}`

async function send({ to, subject, html }) {
  if (!to) return
  const text = htmlToText(html)
  if (!transporter) {
    console.log(`\n----- Email (no enviado: falta configurar SMTP en .env) -----\nPara: ${to}\nAsunto: ${subject}\n\n${text}\n-------------------------------------------------------------\n`)
    return
  }
  await transporter.sendMail({ from: smtp.from || smtp.user, to, subject, html, text })
}

// Envía sin frenar la respuesta al cliente; si falla, queda registrado en el log.
const fire = (message) => {
  send(message).catch((err) => console.error(`No se pudo enviar el email "${message.subject}":`, err.message))
}

function paymentInstructions(order) {
  if (order.payment_method === 'mercadopago') {
    return order.status === 'pagado'
      ? '<p>Tu pago con Mercado Pago fue aprobado.</p>'
      : `<p>Si todavía no completaste el pago, podés hacerlo desde tu pedido.</p>`
  }
  if (order.payment_method === 'transferencia') {
    const { transferInfo } = getSettings()
    return transferInfo
      ? `<p><strong>Datos para la transferencia:</strong><br>${esc(transferInfo).replace(/\n/g, '<br>')}</p><p>Indicá el número de pedido <strong>#${order.id}</strong> en el concepto.</p>`
      : '<p>Te vamos a contactar con los datos para hacer la transferencia.</p>'
  }
  return order.shipping_method === 'retiro' ? '<p>Pagás en efectivo al retirar.</p>' : '<p>Pagás en efectivo al recibir el pedido.</p>'
}

function deliveryInfo(order) {
  if (order.shipping_method === 'retiro') {
    return `<p><strong>Retiro en:</strong> ${esc(getSettings().pickupAddress)}</p>`
  }
  return `<p><strong>Envío a:</strong> ${esc(order.ship_name)}, ${esc(order.ship_address)}, ${esc(order.ship_city)} (${esc(order.ship_zip)})</p>`
}

export function sendOrderCreated(order, user) {
  fire({
    to: user.email,
    subject: `Recibimos tu pedido #${order.id}`,
    html: layout(`¡Gracias por tu compra, ${user.name}!`, `
      <p>Recibimos tu pedido <strong>#${order.id}</strong>.</p>
      ${orderTable(order)}
      ${paymentInstructions(order)}
      ${deliveryInfo(order)}
      ${button(orderLink(order), 'Ver mi pedido')}`),
  })
  fire({
    to: adminEmail(),
    subject: `Nuevo pedido #${order.id} (${ars(order.total)})`,
    html: layout(`Nuevo pedido #${order.id}`, `
      <p><strong>Cliente:</strong> ${esc(user.name)} (${esc(user.email)}) · Tel: ${esc(order.ship_phone)}</p>
      <p><strong>Pago:</strong> ${esc(order.payment_method)}</p>
      ${orderTable(order)}
      ${deliveryInfo(order)}
      ${button(`${FRONTEND_URL}/admin`, 'Abrir el panel')}`),
  })
}

export function sendOrderPaid(order, user) {
  fire({
    to: user.email,
    subject: `Pago confirmado – pedido #${order.id}`,
    html: layout('¡Recibimos tu pago!', `
      <p>Confirmamos el pago de tu pedido <strong>#${order.id}</strong>. Ya lo estamos preparando.</p>
      ${orderTable(order)}
      ${button(orderLink(order), 'Ver mi pedido')}`),
  })
  fire({
    to: adminEmail(),
    subject: `Pedido #${order.id} pagado`,
    html: layout(`Pedido #${order.id} pagado`, `<p>El pedido de ${esc(user.name)} por ${ars(order.total)} quedó pagado.</p>`),
  })
}

const STATUS_MESSAGES = {
  enviado: ['Tu pedido está en camino', (o) => o.shipping_method === 'retiro'
    ? '<p>Tu pedido está listo para retirar.</p>'
    : '<p>Despachamos tu pedido. ¡Pronto lo vas a recibir!</p>'],
  entregado: ['Tu pedido fue entregado', () => '<p>¡Esperamos que lo disfrutes! Si querés, contanos qué te pareció dejando una reseña.</p>'],
  cancelado: ['Tu pedido fue cancelado', () => '<p>Si tenés alguna duda, respondé este email y te ayudamos.</p>'],
}

export function sendOrderStatus(order, user) {
  const message = STATUS_MESSAGES[order.status]
  if (!message) return
  const [title, body] = message
  fire({
    to: user.email,
    subject: `${title} – pedido #${order.id}`,
    html: layout(title, `${body(order)}${button(orderLink(order), 'Ver mi pedido')}`),
  })
}

export function sendPasswordReset(user, link) {
  fire({
    to: user.email,
    subject: 'Restablecé tu contraseña',
    html: layout('Restablecer contraseña', `
      <p>Hola ${esc(user.name)}, recibimos un pedido para cambiar tu contraseña.</p>
      ${button(link, 'Elegir una contraseña nueva')}
      <p style="color:#868e96;font-size:13px">El link vence en 1 hora. Si no fuiste vos, ignorá este email: tu contraseña no cambia.</p>`),
  })
}

export function sendWithdrawal(request) {
  const details = `
    <p><strong>Código de arrepentimiento:</strong> ${esc(request.code)}</p>
    <p><strong>Pedido:</strong> ${esc(request.order_number)}<br><strong>Nombre:</strong> ${esc(request.name)}<br>
    <strong>Email:</strong> ${esc(request.email)}${request.phone ? `<br><strong>Teléfono:</strong> ${esc(request.phone)}` : ''}</p>
    ${request.reason ? `<p><strong>Motivo:</strong> ${esc(request.reason)}</p>` : ''}`
  fire({
    to: request.email,
    subject: `Solicitud de arrepentimiento ${request.code}`,
    html: layout('Recibimos tu solicitud de arrepentimiento', `
      <p>Registramos tu pedido para revocar la compra. Guardá este código para cualquier consulta.</p>
      ${details}
      <p>Nos vamos a comunicar con vos para coordinar la devolución. Los costos de devolución están a nuestro cargo.</p>`),
  })
  fire({
    to: adminEmail(),
    subject: `Nueva solicitud de arrepentimiento ${request.code}`,
    html: layout('Nueva solicitud de arrepentimiento', `${details}${button(`${FRONTEND_URL}/admin`, 'Abrir el panel')}`),
  })
}
