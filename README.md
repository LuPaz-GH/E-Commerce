# MiTienda

Tienda online hecha con React + Bootstrap (tienda) y Node + Express + MySQL (servidor).

## Cómo usarla

Necesitás **MySQL** instalado en tu compu. Copiá `.env.example` como `.env` (si no lo tenés) y completá
`DB_PASSWORD` con la contraseña de tu MySQL. La base `mitienda` se crea sola.

```bash
npm install
npm run dev
```

Abrí http://localhost:5180. El comando levanta la tienda y el servidor (puerto 3001) a la vez.

- **Administrador:** `admin@mitienda.com` / `admin123` (o lo que pongas en `.env` en `ADMIN_EMAIL` y `ADMIN_PASSWORD`
  **antes del primer arranque**). El panel está en el menú del usuario → *Panel de administración*.
- **Clientes:** se registran desde *Ingresar → Registrate*.
- **Cupón de prueba:** `BIENVENIDA10` (10% de descuento). Se puede borrar desde el panel.

La primera vez se cargan productos, zonas de envío y un cupón de ejemplo. Las fotos que subís desde el panel van a
Cloudinary si está configurado, o a `server/uploads/` si no.

**¿Venías usando la versión con SQLite (`server/tienda.db`)?** Para pasar esos datos a MySQL:
`npm run importar-sqlite -- --confirmar` (reemplaza lo que haya en la base MySQL).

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
| Base de datos MySQL | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL`, `DB_CA_CERT` |
| Fotos (Cloudinary) | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` |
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

## Publicar (gratis): Netlify + Render + Aiven + Cloudinary

| Parte | Dónde | Archivo |
| --- | --- | --- |
| La tienda (lo que se ve) | Netlify | `netlify.toml` |
| El servidor (la API) | Render | `render.yaml` |
| La base de datos | Aiven (MySQL gratis) | — |
| Las fotos | Cloudinary | — |

1. **Aiven:** creá un servicio MySQL gratis. De "Connection information" anotá host, puerto, usuario y contraseña, y
   descargá el **CA certificate**.
2. **Cloudinary:** de tu cuenta anotá *Cloud name*, *API Key* y *API Secret*.
3. **Render:** *New > Blueprint*, elegí este repositorio (usa `render.yaml`). Completá las variables que pide:
   los datos de Aiven (`DB_...`, el certificado completo en `DB_CA_CERT`), los de Cloudinary, `ADMIN_EMAIL` /
   `ADMIN_PASSWORD` (¡no uses admin123!), y por ahora `FRONTEND_URL` y `PUBLIC_API_URL` con cualquier valor.
   Cuando termine, copiá la dirección que te da Render (ej. `https://mitienda-api.onrender.com`).
4. **Netlify:** importá el mismo repositorio. En `netlify.toml` (o en *Environment variables* de Netlify) poné
   `VITE_API_URL` = la dirección de Render. Publicá y copiá la dirección de Netlify.
5. **De vuelta en Render:** `FRONTEND_URL` = la dirección de Netlify y `PUBLIC_API_URL` = la de Render. Guardá
   (Render reinicia solo).

En el plan gratis de Render el servidor "se duerme" tras 15 minutos sin visitas: la primera visita después tarda
cerca de un minuto. Para vender de verdad conviene un plan pago (los datos ya están en Aiven y Cloudinary, no hay que
mover nada).

**Con Docker** (Railway, Fly.io, un VPS...): el `Dockerfile` también sirve; hace falta un MySQL y las mismas variables.

Antes de abrir la tienda al público:

- [ ] Cambiar la contraseña del administrador (el servidor avisa en la consola si sigue siendo `admin123`).
- [ ] Completar los datos del negocio y revisar los textos legales.
- [ ] Configurar el envío de emails y el Access Token de **producción** de Mercado Pago.
- [ ] Cargar tus productos y fotos, y tus zonas de envío.
- [ ] Hacer una compra de prueba completa.
- [ ] Programar copias de seguridad de la base de datos (Aiven tiene backups automáticos; revisá cuántos días guarda tu plan).
