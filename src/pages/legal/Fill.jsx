const LABELS = {
  STORE_LEGAL_NAME: 'razón social',
  STORE_CUIT: 'CUIT',
  STORE_ADDRESS: 'domicilio',
  STORE_EMAIL: 'email de contacto',
  STORE_PHONE: 'teléfono',
}

/** Muestra un dato de la tienda o, si falta, un aviso resaltado de qué completar en el panel (pestaña Configuración). */
export default function Fill({ value, env }) {
  if (value) return <>{value}</>
  const label = LABELS[env] ?? env
  return (
    <mark className="bg-warning-subtle" title={`Completá el dato "${label}" en Panel de administración > Configuración`}>
      [completar {label}]
    </mark>
  )
}
