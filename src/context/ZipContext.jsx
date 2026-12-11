import { createContext, useContext, useState } from 'react'

// Código postal del cliente ("Enviar a ..."), para calcular el envío en toda la tienda.
const KEY = 'mitienda-zip'
const ZipContext = createContext(null)

export function ZipProvider({ children }) {
  const [zip, setZipState] = useState(() => localStorage.getItem(KEY) ?? '')
  const [zone, setZone] = useState(() => localStorage.getItem(`${KEY}-zone`) ?? '')

  const setZip = (value, zoneName = '') => {
    setZipState(value)
    setZone(zoneName)
    if (value) {
      localStorage.setItem(KEY, value)
      localStorage.setItem(`${KEY}-zone`, zoneName)
    } else {
      localStorage.removeItem(KEY)
      localStorage.removeItem(`${KEY}-zone`)
    }
  }

  return <ZipContext.Provider value={{ zip, zone, setZip }}>{children}</ZipContext.Provider>
}

export const useZip = () => useContext(ZipContext)
