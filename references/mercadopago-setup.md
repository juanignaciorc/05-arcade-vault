# Configuración de Mercado Pago (SPEC 21)

Checklist manual para las donaciones con Checkout Pro. Nada de esto vive en migraciones: se hace a mano, una vez **por entorno**. En dev se usa el proyecto Supabase `vhppaupcvsmnxayomhxg` con credenciales de **prueba** de Mercado Pago. En prod se usa el proyecto prod con credenciales **productivas**, y lo configura una persona (Claude no tiene acceso a prod).

Variables que usa la app (todas server-only, en `.env.local` y en el hosting; ver `.env.example`):

| Variable                   | De dónde sale                                                    | Para qué                                                       |
| -------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------- |
| `MP_ACCESS_TOKEN`          | Panel de Mercado Pago → tu aplicación → Credenciales             | Crear preferencias y consultar pagos (SDK `mercadopago`).      |
| `MP_WEBHOOK_SECRET`        | Panel de Mercado Pago → tu aplicación → Webhooks → Clave secreta | Validar la firma `x-signature` de cada notificación.           |
| `DONATIONS_WEBHOOK_SECRET` | Lo generás vos (paso 4)                                          | Autorizar al webhook a escribir con la RPC `record_donation`. |

También se usa `SITE_URL` (ya existente): de ahí salen `back_urls` (`${SITE_URL}/donar/gracias`) y `notification_url` (`${SITE_URL}/api/mercadopago/webhook`).

## 1. Crear la aplicación

[Tus integraciones](https://www.mercadopago.com.ar/developers/panel/app) → **Crear aplicación**.

- [ ] Tipo de solución: **Pagos online**, con **Checkout Pro**.
- [ ] Nombre: `Arcade Vault` (u otro que identifique el sitio).

## 2. Credenciales

### Dev (prueba)

- [ ] En la aplicación (panel en **ambiente de prueba**) → **Credenciales de prueba**, copiar el **Access Token**, no la Public Key, a `MP_ACCESS_TOKEN` en `.env.local`. En el panel actual empieza con `APP_USR-`, aunque sea de prueba.
- [ ] En **Cuentas de prueba**, crear dos: un **vendedor** y un **comprador** (país Argentina). El pago se hace logueado en Mercado Pago con el comprador de prueba, nunca con una cuenta real, en una ventana de incógnito. Si Mercado Pago pide un código de verificación, es el que muestra el panel para esa cuenta (los últimos 6 dígitos del User ID).
- [ ] Pagar con **dinero en cuenta** del comprador de prueba da `approved` al instante. Con tarjetas de prueba, el sandbox suele dejar el pago en `in_process` (`deferred_retry`), aun con el titular `APRO`/`OTHE`.
- [ ] Para probar sin el comprador de prueba se usan las tarjetas de prueba de la doc de Checkout Pro. El **nombre del titular** decide el resultado: `APRO` aprueba y `OTHE` rechaza (ver la lista vigente en la doc de Mercado Pago).

### Prod

- [ ] **Credenciales de producción** (requiere completar los datos del negocio en el panel). El Access Token productivo va **solo** en las variables del hosting, nunca en `.env.local` ni en el repo.

## 3. Webhook (notificaciones de pago)

En la aplicación → **Webhooks** → **Configurar notificaciones**.

- [ ] **URL**: `https://<dominio>/api/mercadopago/webhook`. Hay una URL para modo prueba y otra para modo productivo.
- [ ] **Eventos**: solo **Pagos** (`payment`).
- [ ] Guardar y copiar la **Clave secreta** a `MP_WEBHOOK_SECRET`. Si se regenera en el panel, hay que actualizar la variable.

### Dev: exponer localhost

Mercado Pago no puede llamar a `http://localhost`. Para recibir notificaciones en dev:

1. Abrir un túnel `https` al servidor local, por ejemplo `cloudflared tunnel --url http://localhost:3000` o `ngrok http 3000`.
2. Poner la URL pública del túnel en `SITE_URL` (sin barra final) y reiniciar `npm run dev`. Así `notification_url` y `back_urls` apuntan al túnel.
3. Cargar `https://<túnel>/api/mercadopago/webhook` como URL de **modo prueba** en el panel.
4. Desde el panel se puede **Simular notificación** para probar la firma sin hacer un pago.

Sin túnel, `SITE_URL` queda en `http://localhost:3000`. La app omite `auto_return`, porque Mercado Pago lo rechaza con `back_urls` en `http`, y el donante vuelve con el botón de Mercado Pago o entrando a `/donar/gracias?payment_id=<id>`. Para probar el webhook sin túnel se puede firmar una notificación a mano, con el mismo HMAC que valida la ruta (`id:<data.id>;request-id:<x-request-id>;ts:<ts>;`), contra un id de pago real del sandbox.

El túnel cambia de URL en cada arranque (salvo que tenga un nombre fijo), así que hay que repetir los pasos 2 y 3 cada vez. `/donar/gracias` muestra el estado del pago aunque el webhook no llegue.

## 4. Secreto de la RPC `record_donation`

El webhook escribe en `public.donations` llamando a `public.record_donation` con la publishable key. La función solo acepta la llamada si recibe un secreto cuyo sha256 coincide con la fila `donations_webhook` de `private.app_secrets`. Esa fila **no** es una migración: el valor difiere por entorno y un secreto no va al repo. Es la excepción documentada a "todo cambio en la base es una migración" (SPEC 21).

1. Generar un secreto nuevo **por entorno** (dev y prod distintos):

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

2. Guardarlo en `DONATIONS_WEBHOOK_SECRET` (`.env.local` en dev, variables del hosting en prod).

3. Calcular su sha256 (hex en minúsculas):

   ```bash
   node -e "console.log(require('crypto').createHash('sha256').update(process.argv[1]).digest('hex'))" "<secreto>"
   ```

4. En el **SQL Editor** del proyecto Supabase de ese entorno, cargar **solo el hash**:

   ```sql
   insert into private.app_secrets (name, secret_hash)
   values ('donations_webhook', '<sha256-hex>')
   on conflict (name) do update set secret_hash = excluded.secret_hash;
   ```

5. Verificar que la fila existe sin mostrar el hash:

   ```sql
   select name, length(secret_hash) as len from private.app_secrets;
   -- donations_webhook | 64
   ```

Sin la fila, `record_donation` rechaza toda llamada (`42501 not allowed`) y el webhook responde 500. Mercado Pago reintenta, así que no se pierden pagos mientras se corrige.

### Rotación

Si el secreto se filtra o hay dudas:

1. Generar uno nuevo y repetir los pasos 2–4 del entorno afectado. El `on conflict` reemplaza el hash.
2. Reiniciar o redeployar la app para que lea la variable nueva.
3. Las notificaciones que fallen mientras tanto se reintentan solas.

Un secreto filtrado solo permite escribir filas falsas en `donations`, no leer datos. Si se sospecha de filas falsas, se pueden contrastar con los pagos reales del panel de Mercado Pago por `mp_payment_id`.

## 5. Checklist por entorno

### Dev

- [ ] App creada, credenciales de prueba en `.env.local` (`MP_ACCESS_TOKEN`).
- [ ] Cuentas de prueba vendedor y comprador creadas.
- [ ] Webhook de modo prueba apuntando al túnel, evento Pagos, `MP_WEBHOOK_SECRET` copiado.
- [ ] `DONATIONS_WEBHOOK_SECRET` generado y su hash cargado en `private.app_secrets` del proyecto dev.

### Prod (lo hace una persona)

- [ ] Migración `donations` aplicada con `supabase db push` (fase 2 de `references/production-deploy.md`).
- [ ] Credenciales productivas en las variables del hosting: `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `DONATIONS_WEBHOOK_SECRET`.
- [ ] `SITE_URL` del hosting es el dominio **`https://`** de producción. Con `https`, la preferencia incluye `auto_return` y el donante vuelve solo a `/donar/gracias`.
- [ ] Webhook de modo productivo: `https://<dominio-prod>/api/mercadopago/webhook`, evento Pagos.
- [ ] Hash de `DONATIONS_WEBHOOK_SECRET` de **prod** cargado en `private.app_secrets` del proyecto prod.
- [ ] Smoke test: una donación real mínima (ARS 1.000) aparece como `approved` en `public.donations` y después se reembolsa desde el panel. El estado pasa a `refunded`.
