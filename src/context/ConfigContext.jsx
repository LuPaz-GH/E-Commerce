import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api.js'
import Loading from '../components/Loading.jsx'

// Datos de la tienda que vienen del servidor (nombre, WhatsApp, medios de pago, envío...).
const FALLBACK = {
  store: { name: 'MiTienda', legalName: '', cuit: '', address: '', email: '', phone: '', whatsapp: '' },
  mercadopagoEnabled: false,
  freeShippingFrom: 0,
  pickupAddress: '',
  transferInfo: '',
  installments: 0,
  demoBanner: '',
}

const ConfigContext = createContext(FALLBACK)

export function ConfigProvider({ children }) {
  const [config, setConfig] = useState(null)

  // Se vuelve a pedir después de guardar cambios en la pestaña Configuración del panel.
  const reload = useCallback(
    () =>
      api('/config')
        .then(setConfig)
        .catch(() => setConfig((current) => current ?? FALLBACK)),
    []
  )

  useEffect(() => {
    reload()
  }, [reload])

  const value = useMemo(() => (config ? { ...config, reload } : null), [config, reload])

  useEffect(() => {
    if (config) document.title = config.store.name
  }, [config])

  if (!value) return <Loading />
  return <ConfigContext.Provider value={value}>{children}</ConfigContext.Provider>
}

export const useConfig = () => useContext(ConfigContext)
