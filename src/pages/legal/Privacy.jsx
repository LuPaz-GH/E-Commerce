import { Container } from 'react-bootstrap'
import { useConfig } from '../../context/ConfigContext.jsx'
import Fill from './Fill.jsx'

// MODELO DE REFERENCIA: revisalo con un/a profesional antes de publicar la tienda.
export default function Privacy() {
  const { store } = useConfig()

  return (
    <Container className="py-5 legal-page">
      <h1 className="h2 mb-4">Política de privacidad</h1>

      <h2>1. Responsable de los datos</h2>
      <p>
        El responsable de la base de datos es <Fill value={store.legalName} env="STORE_LEGAL_NAME" />, CUIT{' '}
        <Fill value={store.cuit} env="STORE_CUIT" />, con domicilio en <Fill value={store.address} env="STORE_ADDRESS" />.
        Tratamos tus datos de acuerdo con la Ley 25.326 de Protección de los Datos Personales.
      </p>

      <h2>2. Qué datos recolectamos</h2>
      <ul>
        <li>Datos de tu cuenta: nombre, email y contraseña (guardada cifrada; nadie puede verla).</li>
        <li>Datos de tus pedidos: productos, dirección de entrega, teléfono y forma de pago.</li>
        <li>Opiniones que publiques sobre productos (se muestran con tu nombre y la inicial de tu apellido).</li>
        <li>Solicitudes de arrepentimiento y consultas que nos envíes.</li>
      </ul>
      <p>
        No recibimos ni guardamos datos de tarjetas: los pagos se hacen directamente en Mercado Pago, que tiene su propia
        política de privacidad.
      </p>

      <h2>3. Para qué los usamos</h2>
      <p>
        Para procesar y entregar tus compras, enviarte avisos sobre tus pedidos, atender consultas y reclamos, y cumplir
        obligaciones legales y fiscales. No vendemos ni cedemos tus datos a terceros. Solo los compartimos con quienes
        necesitamos para prestar el servicio (procesamiento de pagos, transporte y envío de emails), y únicamente en la medida
        necesaria.
      </p>

      <h2>4. Datos guardados en tu navegador</h2>
      <p>
        El sitio guarda en tu navegador el contenido del carrito y tu sesión iniciada. No usamos cookies de publicidad
        ni de seguimiento.
      </p>

      <h2>5. Tus derechos</h2>
      <p>
        Podés pedir acceso a tus datos, rectificarlos, actualizarlos o suprimirlos escribiendo a{' '}
        <Fill value={store.email} env="STORE_EMAIL" />. El derecho de acceso puede ejercerse en forma gratuita a intervalos
        no inferiores a seis meses, salvo que se acredite un interés legítimo (art. 14, inc. 3 de la Ley 25.326).
      </p>
      <p className="small rounded p-3 legal-box">
        La AGENCIA DE ACCESO A LA INFORMACIÓN PÚBLICA, en su carácter de Órgano de Control de la Ley N° 25.326, tiene la
        atribución de atender las denuncias y reclamos que interpongan quienes resulten afectados en sus derechos por
        incumplimiento de las normas vigentes en materia de protección de datos personales.
      </p>

      <h2>6. Seguridad</h2>
      <p>
        Aplicamos medidas técnicas razonables para proteger tus datos, como el cifrado de contraseñas y conexiones
        seguras (https).
      </p>

      <h2>7. Cambios</h2>
      <p>Podemos actualizar esta política. Publicaremos la versión vigente en esta página.</p>
    </Container>
  )
}
