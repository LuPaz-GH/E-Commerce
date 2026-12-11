# MiTienda

Tienda online hecha con React + Bootstrap (tienda) y Node + Express + SQLite (servidor).

## Cómo usarla

```bash
npm install
npm run dev
```

Abrí http://localhost:5180. El comando levanta la tienda y el servidor (puerto 3001) a la vez.

- **Administrador:** `admin@mitienda.com` / `admin123` (o lo que pongas en `.env` en `ADMIN_EMAIL` y `ADMIN_PASSWORD`
  **antes del primer arranque**). El panel está en el menú del usuario → *Panel de administración*.
- **Clientes:** se registran desde *Ingresar → Registrate*.
- **Cupón de prueba:** `BIENVENIDA10` (10% de descuento). Se puede borrar desde el panel.

La base de datos es el archivo `server/tienda.db` y las fotos subidas quedan en `server/uploads/`. Se crean solos la
primera vez, con productos, zonas de envío y un cupón de ejemplo. Para empezar de cero, borralos con el servidor apagado.

## Qué incluye

- Catálogo con buscador, filtros, varias fotos por producto, opciones (talle, color...) con stock propio y reseñas
  (solo de clientes que compraron el producto).
- Carrito, cupones de descuento, envío por código postal o retiro en el local, y pago con Mercado Pago,
  transferencia o efectivo.
- Cuentas de usuario con recuperación de contraseña por email, y página de *Mis pedidos*.
- Emails automáticos: pedido recibido, pago confirmado, pedido enviado, entregado o cancelado, y aviso al administrador
  de cada pedido nuevo.
- Panel de administración: pedidos, productos (con subida de fotos), cupones, zonas de envío y solicitudes de
  arrepentimiento.
- Términos y condiciones, política de privacidad, Botón de arrepentimiento y link a Defensa del Consumidor.
- Botón flotante de WhatsApp.

## Configuración

**Desde el panel** (Panel de administración > Configuración): nombre de la tienda, datos legales (razón social, CUIT,
domicilio), email, teléfono, WhatsApp, envío gratis, retiro en el local, cuotas sin interés y datos para transferencias.
Los cambios se ven al instante.

**En el archivo `.env`** (todo explicado en `.env.example`), lo que usa claves privadas:

| Qué | Variables |
| --- | --- |
| Mercado Pago | `MP_ACCESS_TOKEN` |
| Envío de emails | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `ADMIN_NOTIFY_EMAIL` |
| Seguridad | `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` |

Los datos del negocio del `.env` (`STORE_NAME`, `FREE_SHIPPING_FROM`, etc.) se usan solo como valor inicial.
Después de cambiar el `.env`, reiniciá `npm run dev`.

**Cargar muchos productos:** en la pestaña Productos, "Importar desde Excel". Descargá la planilla modelo, completala
(un producto por fila) y subila: primero muestra qué se va a crear, qué se actualiza (mismo nombre) y qué filas tienen
errores, y recién después importa.

**Emails:** mientras `SMTP_HOST` esté vacío, los emails no se envían: se muestran en la consola donde corre
`npm run dev` (incluido el link para restablecer la contraseña), así se puede probar todo.
Para enviarlos de verdad podés usar la casilla de tu dominio, Gmail con una
[contraseña de aplicación](https://myaccount.google.com/apppasswords), o un servicio como Brevo, Resend o SendGrid.

**Textos legales:** son un modelo basado en la Ley 24.240 de Defensa del Consumidor, la Ley 25.326 de Datos
Personales y la Resolución 424/2020 (Botón de arrepentimiento). Los datos que falten en la pestaña Configuración aparecen resaltados en
amarillo. **Hacelos revisar por un/a profesional antes de publicar.** Están en `src/pages/legal/`.

## Mercado Pago

1. Entrá a https://www.mercadopago.com.ar/developers/panel y creá una aplicación (producto: *Checkout Pro*).
2. Copiá el **Access Token de prueba** en `.env` → `MP_ACCESS_TOKEN=...` y reiniciá `npm run dev`.
3. Para probar pagos, usá las [tarjetas de prueba](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro/additional-content/your-integrations/test/cards)
   e iniciá sesión en Mercado Pago con un **usuario de prueba** comprador.
4. Para cobrar de verdad, reemplazalo por el Access Token de **producción**.

Cuando el cliente vuelve de Mercado Pago, el servidor consulta el pago a Mercado Pago y marca el pedido como *Pagado*.
En producción, poné en `PUBLIC_API_URL` la dirección pública del sitio para que Mercado Pago avise de los pagos
aunque el cliente cierre la ventana antes de volver.

## Publicar

La tienda y el servidor se publican juntos: el servidor entrega la tienda compilada y la API en el mismo puerto.

**Con Docker** (Railway, Render, Fly.io, un VPS...): el `Dockerfile` ya está listo. Hay que:

1. Montar un **disco persistente en `/data`** (ahí quedan la base de datos y las fotos; sin disco se borran en cada
   actualización).
2. Cargar las variables de `.env.example` en el panel del hosting. Obligatorias: `JWT_SECRET` (texto largo al azar),
   `ADMIN_EMAIL`, `ADMIN_PASSWORD`, y `FRONTEND_URL` / `PUBLIC_API_URL` con la dirección https del sitio
   (por ejemplo `https://www.mitienda.com.ar`).
3. Conectar tu dominio y activar https (los hostings mencionados lo hacen solos).

**Sin Docker** (un servidor con Node 22.13 o más nuevo):

```bash
npm ci
npm run build
NODE_ENV=production npm start
```

Antes de abrir la tienda al público:

- [ ] Cambiar la contraseña del administrador (el servidor avisa en la consola si sigue siendo `admin123`).
- [ ] Completar los datos del negocio y revisar los textos legales.
- [ ] Configurar el envío de emails y el Access Token de **producción** de Mercado Pago.
- [ ] Cargar tus productos y fotos, y tus zonas de envío.
- [ ] Hacer una compra de prueba completa.
- [ ] Programar copias de seguridad del disco `/data`.
