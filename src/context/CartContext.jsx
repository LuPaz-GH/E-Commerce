import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { productImage } from '../lib/format.js'

const CartContext = createContext(null)
const STORAGE_KEY = 'mitienda-cart'

// Cada combinación producto + variante (talle, color...) es un renglón distinto del carrito.
const keyOf = (productId, variantId) => `${productId}:${variantId ?? ''}`

function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? []
    return saved.map((i) => ({ variantId: null, variantName: null, ...i, key: i.key ?? keyOf(i.id, i.variantId) }))
  } catch {
    return []
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart)
  // Último producto agregado: se muestra en el panel lateral "Agregaste a tu carrito".
  const [lastAdded, setLastAdded] = useState(null)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  }, [items])

  const addItem = (product, quantity = 1, variant = null, { silent = false } = {}) => {
    const key = keyOf(product.id, variant?.id)
    const stock = variant ? variant.stock : product.stock
    if (!silent) setLastAdded({ product, variant, quantity })
    setItems((prev) => {
      const existing = prev.find((i) => i.key === key)
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, stock, quantity: Math.min(i.quantity + quantity, stock) } : i))
      }
      return [
        ...prev,
        {
          key,
          id: product.id,
          variantId: variant?.id ?? null,
          variantName: variant?.name ?? null,
          name: product.name,
          price: product.price,
          image: productImage(product),
          stock,
          quantity: Math.min(quantity, stock),
        },
      ]
    })
  }

  const updateQuantity = (key, quantity) => {
    setItems((prev) =>
      prev
        .map((i) => (i.key === key ? { ...i, quantity: Math.max(0, Math.min(quantity, i.stock)) } : i))
        .filter((i) => i.quantity > 0)
    )
  }

  const removeItem = (key) => setItems((prev) => prev.filter((i) => i.key !== key))
  const clearCart = () => setItems([])

  const { totalItems, totalPrice } = useMemo(
    () => ({
      totalItems: items.reduce((acc, i) => acc + i.quantity, 0),
      totalPrice: items.reduce((acc, i) => acc + i.quantity * i.price, 0),
    }),
    [items]
  )

  return (
    <CartContext.Provider
      value={{ items, addItem, updateQuantity, removeItem, clearCart, totalItems, totalPrice, lastAdded, clearLastAdded: () => setLastAdded(null) }}
    >
      {children}
    </CartContext.Provider>
  )
}

export const useCart = () => useContext(CartContext)
