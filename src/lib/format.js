export const formatPrice = (value) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(value)

// SQLite guarda las fechas en UTC sin zona horaria.
export const formatDate = (value) =>
  new Date(value.replace(' ', 'T') + 'Z').toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })

export const ORDER_STATUS = {
  pendiente: { label: 'Pendiente', bg: 'warning' },
  pagado: { label: 'Pagado', bg: 'success' },
  enviado: { label: 'Enviado', bg: 'info' },
  entregado: { label: 'Entregado', bg: 'primary' },
  cancelado: { label: 'Cancelado', bg: 'secondary' },
}

export const WITHDRAWAL_STATUS = {
  pendiente: { label: 'Pendiente', bg: 'warning' },
  en_proceso: { label: 'En proceso', bg: 'info' },
  resuelto: { label: 'Resuelto', bg: 'success' },
}

export const PAYMENT_METHODS = {
  mercadopago: 'Mercado Pago',
  transferencia: 'Transferencia bancaria',
  efectivo: 'Efectivo',
}

export const PLACEHOLDER_IMG =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="100%" height="100%" fill="#17171a"/><text x="50%" y="50%" fill="#4a4a52" font-family="Arial" font-size="40" text-anchor="middle" dominant-baseline="middle">Sin imagen</text></svg>'
  )

/** Texto en minúsculas y sin acentos, para buscar ("lampara" encuentra "Lámpara"). */
export const normalize = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export const productImage =(product) => product?.images?.[0] || product?.image || PLACEHOLDER_IMG
