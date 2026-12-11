export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export const ars = (value) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(value)

export const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

/** Texto obligatorio (recortado, con largo máximo). */
export function requiredText(value, message, max = 200) {
  const v = String(value ?? '').trim()
  if (!v) throw new HttpError(400, message)
  return v.slice(0, max)
}

export const optionalText = (value, max = 1000) => String(value ?? '').trim().slice(0, max)

/** Número entero dentro de un rango. */
export function integer(value, message, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const n = Number(value)
  if (value === '' || value === null || !Number.isInteger(n) || n < min || n > max) throw new HttpError(400, message)
  return n
}
