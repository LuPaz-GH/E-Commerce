import { Link } from 'react-router-dom'
import { Container } from 'react-bootstrap'
import { useConfig } from '../../context/ConfigContext.jsx'
import Fill from './Fill.jsx'

// MODELO DE REFERENCIA: revisalo con un/a profesional antes de publicar la tienda.
export default function Terms() {
  const { store, pickupAddress } = useConfig()

  return (
    <Container className="py-5 legal-page">
      <h1 className="h2 mb-4">Términos y condiciones</h1>

      <h2>1. Quiénes somos</h2>
      <p>
        Este sitio es operado por <Fill value={store.legalName} env="STORE_LEGAL_NAME" />, CUIT{' '}
        <Fill value={store.cuit} env="STORE_CUIT" />, con domicilio en <Fill value={store.address} env="STORE_ADDRESS" />{' '}
        (en adelante, “{store.name}”). Contacto: <Fill value={store.email} env="STORE_EMAIL" />.
      </p>
      <p>
        Al usar el sitio y realizar compras, aceptás estos términos y condiciones. Se aplican las disposiciones de la
        Ley 24.240 de Defensa del Consumidor y del Código Civil y Comercial de la Nación.
      </p>

      <h2>2. Cuenta de usuario</h2>
      <p>
        Para comprar es necesario crear una cuenta con datos verdaderos. Sos responsable de mantener la confidencialidad de
        tu contraseña. Podés pedirnos la baja de tu cuenta en cualquier momento.
      </p>

      <h2>3. Productos, precios y stock</h2>
      <p>
        Los precios están expresados en pesos argentinos e incluyen IVA. Los precios y promociones vigentes son los
        publicados al momento de confirmar la compra. Las imágenes son ilustrativas. Las ventas están sujetas a
        disponibilidad de stock: si un producto no estuviera disponible por un error del sistema, te avisaremos y te
        devolveremos el importe abonado.
      </p>

      <h2>4. Medios de pago</h2>
      <p>
        Aceptamos los medios de pago indicados al finalizar la compra. Los pagos con tarjeta y dinero en cuenta se procesan a
        través de Mercado Pago; {store.name} no almacena datos de tarjetas. Los pedidos con transferencia bancaria se
        reservan hasta que se acredite el pago y pueden cancelarse si no se recibe en un plazo razonable.
      </p>

      <h2>5. Cupones de descuento</h2>
      <p>
        Los cupones tienen las condiciones indicadas en cada caso (vencimiento, monto mínimo, cantidad de usos), no son
        acumulables entre sí salvo indicación expresa y no pueden canjearse por dinero.
      </p>

      <h2>6. Envíos y entregas</h2>
      <p>
        El costo y el plazo estimado de envío se informan antes de confirmar la compra, según el código postal de entrega.
        Los plazos se cuentan en días hábiles desde la acreditación del pago.
        {pickupAddress && <> También podés retirar tu compra sin cargo en {pickupAddress}.</>}
      </p>

      <h2>7. Derecho de arrepentimiento</h2>
      <p>
        Podés revocar la compra dentro de los <strong>10 (diez) días corridos</strong> contados desde que recibiste el
        producto o desde la celebración del contrato, lo último que ocurra, sin necesidad de explicar el motivo y sin costo
        (art. 34 de la Ley 24.240 y art. 1110 del Código Civil y Comercial). El producto debe devolverse en el mismo
        estado en que fue recibido. Los gastos de devolución están a nuestro cargo. Para hacerlo, usá el{' '}
        <Link to="/arrepentimiento">Botón de arrepentimiento</Link>.
      </p>

      <h2>8. Garantía</h2>
      <p>
        Los productos nuevos cuentan con la garantía legal de 6 (seis) meses por defectos de fabricación o funcionamiento
        (art. 11 de la Ley 24.240), sin perjuicio de garantías mayores que ofrezca el fabricante. Para hacer un reclamo,
        escribinos a <Fill value={store.email} env="STORE_EMAIL" />.
      </p>

      <h2>9. Privacidad</h2>
      <p>
        El tratamiento de tus datos personales se rige por nuestra <Link to="/privacidad">Política de privacidad</Link>.
      </p>

      <h2>10. Reclamos</h2>
      <p>
        Ante cualquier inconveniente, contactanos primero para resolverlo. También podés hacer un reclamo ante la autoridad
        de aplicación en{' '}
        <a href="https://www.argentina.gob.ar/produccion/defensadelconsumidor/formulario" target="_blank" rel="noopener noreferrer">
          Defensa de las y los consumidores
        </a>.
      </p>

      <h2>11. Cambios en estos términos</h2>
      <p>
        Podemos actualizar estos términos. Los cambios no afectan las compras ya confirmadas, que se rigen por los términos
        vigentes al momento de la compra.
      </p>
    </Container>
  )
}
