import { useConfig } from '../context/ConfigContext.jsx'

// Franja arriba de todo, por ejemplo para avisar que es una tienda de demostración.
// Se escribe en el panel (Configuración > Aviso arriba de todo). Vacío = no se muestra.
export default function DemoBanner() {
  const { demoBanner, store } = useConfig()
  if (!demoBanner) return null

  const contact = store.whatsapp
    ? { href: `https://wa.me/${store.whatsapp}?text=${encodeURIComponent('Hola, vi la tienda de demostración y quiero una tienda así.')}`, label: 'Escribinos por WhatsApp', icon: 'bi-whatsapp' }
    : store.email
      ? { href: `mailto:${store.email}`, label: 'Escribinos', icon: 'bi-envelope' }
      : null

  return (
    <div className="demo-banner" role="note">
      <i className="bi bi-info-circle me-1"></i>
      <span>{demoBanner}</span>
      {contact && (
        <a href={contact.href} target="_blank" rel="noopener noreferrer" className="demo-banner-link">
          <i className={`bi ${contact.icon} me-1`}></i>
          {contact.label}
        </a>
      )}
    </div>
  )
}
