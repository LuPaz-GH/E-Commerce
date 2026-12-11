/** Porcentaje de descuento si el producto tiene precio anterior. */
export const discountPercent = (product) =>
  product.compare_at_price > product.price ? Math.round((1 - product.price / product.compare_at_price) * 100) : 0

/** true si el producto, solo, ya alcanza el envío gratis. */
export const hasFreeShipping = (product, freeShippingFrom) => freeShippingFrom > 0 && product.price >= freeShippingFrom
