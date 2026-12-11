import { useConfig } from '../context/ConfigContext.jsx'

export default function WhatsAppButton() {
  const { store } = useConfig()
  if (!store.whatsapp) return null

  const text = encodeURIComponent(`Hola ${store.name}, tengo una consulta.`)
  return (
    <a
      href={`https://wa.me/${store.whatsapp}?text=${text}`}
      target="_blank"
      rel="noopener noreferrer"
      className="whatsapp-button shadow"
      aria-label="Escribinos por WhatsApp"
      title="Escribinos por WhatsApp"
    >
      <i className="bi bi-whatsapp"></i>
    </a>
  )
}
