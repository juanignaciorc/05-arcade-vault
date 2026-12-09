# SPEC 21 — Donaciones con Mercado Pago

> **Status:** Implemented
> **Depends on:** SPEC 18, SPEC 19
> **Date:** 2026-12-09
> **Objective:** Permitir donar al Vault en pesos argentinos con Mercado Pago Checkout Pro, desde un botón DONAR en el Nav, y registrar cada pago aprobado en Supabase asociado a la cuenta del donante si tenía sesión.

## Por qué existe esta spec

El Vault no tiene forma de recibir aportes. A futuro, los donantes van a tener beneficios: un dashboard de donantes/contribuyentes y un badge visible en el Salón de la Fama. Esos beneficios necesitan saber **quién** donó y **si el pago se aprobó de verdad**. Esta spec construye solo esa base: el flujo de pago y el registro confiable de donaciones. Los beneficios van en specs posteriores, que leerán la tabla `donations`.

## Scope

**In:**

- Botón `DONAR` en el Nav (escritorio y panel móvil) que lleva a `/donar`.
- Página `/donar` (pública, sin sesión obligatoria): tres montos fijos (ARS 2.000 / 5.000 / 10.000) y un monto libre entero entre ARS 1.000 y 1.000.000.
- Server Action `createDonation` que valida el monto, aplica rate limit (SPEC 19), crea una **preferencia de Checkout Pro** con el SDK oficial `mercadopago` y redirige al `init_point`.
- Si hay sesión, el `user_id` (de `getClaims()`, nunca del navegador) viaja en la `metadata` de la preferencia. Sin sesión, la donación es anónima.
- Ruta `POST /api/mercadopago/webhook`: valida la firma `x-signature` (HMAC), vuelve a pedir el pago a la API de Mercado Pago y lo registra en `public.donations` mediante una RPC `security definer` protegida por un secreto compartido.
- Página `/donar/gracias` (`back_urls` de la preferencia): muestra aprobado / pendiente / rechazado consultando el pago a la API de Mercado Pago desde el servidor.
- Tabla `public.donations` sin lectura pública: cada usuario autenticado lee solo sus propias filas.
- Documentación de la configuración manual (app de Mercado Pago, credenciales de prueba y producción, webhook, secreto) en `references/mercadopago-setup.md`.

**Out of scope (for future specs):**

- Dashboard o listado de donantes/contribuyentes.
- Badge o insignia de donante en el Salón de la Fama (ni en ningún otro lado).
- Total recaudado público o metas de recaudación.
- Mensaje o texto libre del donante.
- Botones de donar fuera del Nav (footer, game over, /about, /hall-of-fame).
- Suscripciones o donaciones recurrentes.
- Monedas distintas de ARS y otros medios de pago (PayPal, cripto, etc.).
- Checkout Bricks (formulario embebido).
- Reembolsos iniciados desde el sitio (los hace un humano desde el panel de Mercado Pago; el webhook solo refleja el nuevo estado).
- Reclamar donaciones anónimas para una cuenta creada después.

## Modelo de datos

### Tabla `public.donations` (migración nueva)

```sql
create table public.donations (
  id              uuid primary key default gen_random_uuid(),
  mp_payment_id   bigint not null unique,           -- id del pago en Mercado Pago (clave de idempotencia)
  external_ref    uuid not null,                    -- external_reference de la preferencia
  user_id         uuid null references auth.users on delete set null,
  amount_ars      integer not null check (amount_ars between 1000 and 1000000),
  status          text not null check (status in
                    ('pending','in_process','approved','rejected','cancelled','refunded','charged_back')),
  approved_at     timestamptz null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
```

- RLS activado. Política `select` para `authenticated`: `user_id = (select auth.uid())`. Ninguna política para `insert`/`update`/`delete`: la única forma de escribir es la RPC.
- Grants por columna para `authenticated` (`select`: `id, amount_ars, status, approved_at, created_at`). `anon` no tiene grants.
- "Donante" (para las specs futuras) = existe al menos una fila con `status = 'approved'` y `user_id` no nulo.

### Secreto del webhook: `private.app_secrets`

```sql
create table private.app_secrets (
  name        text primary key,          -- 'donations_webhook'
  secret_hash text not null              -- sha256 hex del secreto; nunca el secreto en claro
);
```

- Va en el esquema `private` (SPEC 19), que la API no expone. RLS activado y sin políticas.
- La migración crea la tabla **vacía**. La fila `donations_webhook` se carga a mano en cada proyecto (dev y prod) con el hash de **su** secreto, siguiendo `references/mercadopago-setup.md`. Es la misma categoría que la configuración del dashboard: no puede ser una migración porque el valor difiere por entorno.

### RPC `public.record_donation`

```sql
public.record_donation(
  p_secret text, p_payment_id bigint, p_external_ref uuid, p_user_id uuid,
  p_amount_ars integer, p_status text, p_approved_at timestamptz
) returns void
-- security definer, set search_path = ''
```

- Compara `sha256(p_secret)` con `private.app_secrets.secret_hash`. Si no coincide o no hay fila, lanza un error genérico y no escribe nada.
- Hace upsert por `mp_payment_id`: inserta, o actualiza `status`, `approved_at` y `updated_at`. `user_id`, `amount_ars` y `external_ref` no se pisan en una actualización.
- Si `p_user_id` no existe en `auth.users`, guarda `null`. Nunca falla por eso.
- `execute` solo para `anon` y `authenticated`: el servidor llama con la publishable key. Es la misma excepción aceptada del advisor que `rate_limit_consume`, y aquí la protege el secreto.

### Preferencia de Checkout Pro (lo que crea `createDonation`)

```ts
{
  items: [{ id: "donation", title: "Donación a Arcade Vault", quantity: 1,
            unit_price: amount, currency_id: "ARS" }],
  external_reference: crypto.randomUUID(),
  metadata: { kind: "donation", user_id: userId ?? null },
  back_urls: { success | pending | failure: `${SITE_URL}/donar/gracias` },
  auto_return: "approved",   // solo si SITE_URL es https (ver Decisiones)
  notification_url: `${SITE_URL}/api/mercadopago/webhook`,
}
```

### Constantes (`lib/donations.ts`, sin dependencias de framework)

```ts
export const DONATION_PRESETS_ARS = [2000, 5000, 10000] as const;
export const DONATION_MIN_ARS = 1000;
export const DONATION_MAX_ARS = 1_000_000;
// + validateDonationAmount(), DONATION_ERRORS (mensajes fijos en español)
```

### Variables de entorno nuevas (server-only, en `.env.example` sin valor)

- `MP_ACCESS_TOKEN`: access token de Mercado Pago. En dev, credencial de **prueba** (`TEST-…`).
- `MP_WEBHOOK_SECRET`: clave secreta de la sección Webhooks de la app de Mercado Pago (valida `x-signature`).
- `DONATIONS_WEBHOOK_SECRET`: secreto compartido con la RPC `record_donation`. Su sha256 se carga en `private.app_secrets`.

### Rate limit (SPEC 19)

- Bucket nuevo `donation_ip` en `RATE_LIMITS`: 10 por hora por IP.

## Plan de implementación

1. **Migración** `supabase/migrations/<timestamp>_donations.sql`: tabla `public.donations` con checks, RLS, política y grants por columna; tabla `private.app_secrets` (RLS, sin políticas, sin grants); función `public.record_donation` y sus grants. Aplicarla en dev siguiendo el flujo de CLAUDE.md (apply → list_migrations → renombrar si hace falta), ejecutar `npm run db:types` y revisar el Security Advisor.
2. **Configuración manual en dev** (documentada en `references/mercadopago-setup.md`, nuevo): crear la app de Mercado Pago, las credenciales de prueba y los usuarios de prueba comprador/vendedor; configurar el webhook (evento `payment`, URL pública de dev mediante un túnel) y copiar su clave secreta; generar `DONATIONS_WEBHOOK_SECRET` y cargar su hash en `private.app_secrets` del proyecto dev. Agregar las tres variables a `.env.example`.
3. **Dominio**: `lib/donations.ts` (constantes, validación, mensajes fijos) y el bucket `donation_ip` en `lib/rate-limit.ts`.
4. **Cliente de Mercado Pago**: `npm install mercadopago`; crear `lib/mercadopago.ts` (`server-only`), que construye el cliente leyendo `MP_ACCESS_TOKEN` dentro de la función (así el build funciona sin variables) y expone `createDonationPreference()` y `getDonationPayment(id)`. `getDonationPayment(id)` devuelve `null` si el pago no tiene `metadata.kind === "donation"`. Antes de escribir, consultar con `ctx7` la doc vigente del SDK.
5. **Server Action** `app/donar/actions.ts` → `createDonation`: valida el monto; aplica `rateLimit("donation_ip", ip)`; lee `user_id` con `getClaims()` si hay sesión; crea la preferencia; hace `redirect(init_point)`. Ante cualquier error devuelve solo mensajes fijos en español, nunca el error de Mercado Pago.
6. **Página `/donar`** (`app/donar/page.tsx` + un formulario cliente): tres botones de monto fijo, campo de monto libre y botón `DONAR CON MERCADO PAGO`; estados de envío y error. Usar `/frontend-design` con la estética del Vault.
7. **Webhook** `app/api/mercadopago/webhook/route.ts`: valida `x-signature` con `MP_WEBHOOK_SECRET` (si falla, responde 401); ignora los tópicos que no sean `payment` (responde 200); pide el pago con `getDonationPayment`; llama a `record_donation` con `createPublicClient()` y `DONATIONS_WEBHOOK_SECRET`; responde 200. Si falla la escritura, responde 500 para que Mercado Pago reintente. Nunca loguea tokens, emails ni datos del pagador. Verificar que `proxy.ts` no redirija ni altere esta ruta.
8. **Página `/donar/gracias`**: lee `payment_id` de la query; con `getDonationPayment` en el servidor muestra `¡GRACIAS!` (approved), `PAGO PENDIENTE` (pending / in_process) o `EL PAGO NO SE COMPLETÓ` (el resto). Si el id no existe o no es una donación, muestra un mensaje genérico. Envuelve en `Suspense` lo que lee `searchParams` (por `cacheComponents`).
9. **Nav**: link `DONAR` en `components/NavView.tsx` (barra y panel móvil), con estado activo en `/donar*`.
10. **Documentación**: `CLAUDE.md` (ruta, variables de entorno, tabla, RPC y `lib/donations.ts`/`lib/mercadopago.ts`), `references/security/checklist.md` (nueva excepción aceptada `record_donation` y el ítem del webhook) y una nota en `specs/20-content-security-policy.md` sobre el redirect a Mercado Pago.

## Archivos a tocar

- Nuevos: `supabase/migrations/<timestamp>_donations.sql`, `lib/donations.ts`, `lib/mercadopago.ts`, `app/donar/page.tsx`, `app/donar/actions.ts`, `app/donar/gracias/page.tsx`, `components/DonationForm.tsx`, `app/api/mercadopago/webhook/route.ts`, `references/mercadopago-setup.md`.
- Modificados: `lib/rate-limit.ts`, `lib/supabase/database.types.ts` (generado), `components/NavView.tsx`, `app/globals.css` (si hacen falta estilos), `.env.example`, `package.json`/`package-lock.json`, `CLAUDE.md`, `references/security/checklist.md`, `specs/20-content-security-policy.md`.

## Criterios de aceptación

- [x] El Nav muestra `DONAR` en escritorio y en el panel móvil, y lleva a `/donar` con el link activo.
- [x] `/donar` funciona sin sesión y con sesión.
- [x] Elegir ARS 5.000 redirige a Mercado Pago (sandbox) con ese monto en ARS.
- [x] Un monto libre de 999, de 1.000.001 o no entero muestra un error fijo en español y no crea preferencia.
- [x] Un pago aprobado con un usuario de prueba **con sesión** crea una fila en `donations` con `status = 'approved'`, el monto correcto y `user_id` de esa cuenta.
- [x] Un pago aprobado **sin sesión** crea la fila con `user_id` nulo.
- [ ] Un pago rechazado con la tarjeta de prueba correspondiente queda registrado como `rejected`, y `/donar/gracias` muestra `EL PAGO NO SE COMPLETÓ`. **Pendiente de producción:** en sandbox, las tarjetas quedaron en `in_process` (`deferred_retry`) aun con titular `OTHE`. Se verifica con el reembolso del smoke test de producción (estado `refunded`).
- [x] Reenviar la misma notificación no duplica la fila (sigue una sola por `mp_payment_id`).
- [x] Un POST al webhook con `x-signature` inválida responde 401 y no escribe nada.
- [x] Llamar a `/rest/v1/rpc/record_donation` con la publishable key y un secreto incorrecto falla y no escribe nada.
- [x] Con la publishable key, `anon` no puede leer `donations`; un usuario autenticado solo ve sus filas y nunca `mp_payment_id` ni `external_ref`.
- [x] La 11.ª llamada a `createDonation` en una hora desde la misma IP devuelve el mensaje de límite y no llama a Mercado Pago.
- [x] Ningún token, secreto, email ni dato del pagador aparece en los logs ni en las respuestas.
- [x] El Security Advisor no reporta lints nuevos salvo la excepción documentada `record_donation` (y el INFO de `private.app_secrets` sin políticas).
- [x] `npm run lint`, `npx tsc --noEmit` y `npm run build` pasan (el build, sin las variables de Mercado Pago).
- [ ] ~~`security-guardian` revisa la rama antes del merge sin hallazgos altos.~~ Omitido por decisión del usuario (2026-12-09) para salir a producción; ver Decisiones.

## Verificación (2026-12-09)

Dev (`vhppaupcvsmnxayomhxg`) con credenciales de prueba de Mercado Pago y comprador de prueba:

- Pagos de sandbox reales: aprobado con dinero en cuenta sin sesión y con sesión, y dos pagos con tarjeta que quedaron `in_process`. `/donar/gracias` mostró `¡GRACIAS!` con el monto, y `PAGO PENDIENTE`, consultando la API.
- Webhook: sin túnel, se simularon notificaciones firmadas (HMAC con un `MP_WEBHOOK_SECRET` local) para esos ids reales. El webhook pidió cada pago a la API real y lo grabó con `record_donation`: filas `approved`/`in_process` con `user_id` nulo o de la cuenta (`qwerty`). Repetir la notificación no duplicó la fila. Un id inexistente respondió 500 (`MPNotFoundError`). Firma inválida, ausente o vieja → 401.
- RLS/grants: `qwerty` lee solo su fila, otro usuario 0 filas, `anon` sin `select`. Nadie tiene `insert`/`update`/`delete` ni acceso a `mp_payment_id`/`external_ref`.
- Rate limit: intentos 1–10 desde una IP redirigen a Mercado Pago, el 11.º muestra `DEMASIADOS INTENTOS. INTÉNTALO MÁS TARDE`. Log del servidor sin IPs, tokens, emails ni alias.
- Nav: sin desborde ni texto partido en 960–1920px, con y sin sesión (alias de 16 caracteres).
- `eslint .`, `tsc --noEmit` y `npm run build` (sin variables de Mercado Pago) pasan. `npm audit --omit=dev`: 0.
- Pendiente de producción: entrega real del webhook desde Mercado Pago, regreso automático (`auto_return`) con `https` y el caso no aprobado (reembolso del smoke test). Pasos en `references/mercadopago-setup.md` › Prod.

## Decisiones

- **Sí:** solo donaciones en esta spec. El dashboard y el badge leen `donations` en specs futuras. Mezclarlo todo tocaba pagos, base, Salón de la Fama y una página nueva a la vez.
- **Sí:** Checkout Pro (redirect). Los datos de tarjeta nunca pasan por el sitio y la CSP (SPEC 20) no necesita el SDK de Mercado Pago en el navegador.
- **No:** Checkout Bricks. Exige cargar un script de terceros (choca con la CSP) y más trabajo, sin beneficio para una donación.
- **No:** link de pago fijo creado a mano. No permite saber quién donó, y entonces no habría beneficios.
- **Sí:** cualquiera puede donar; la donación se asocia al `user_id` solo si hay sesión. Exigir cuenta agregaba fricción a quien solo quiere aportar.
- **Sí:** el `user_id` viaja en la `metadata` de la preferencia y se lee del pago pedido a la API de Mercado Pago. Es confiable porque solo nuestro servidor, con el access token, crea preferencias.
- **Sí:** no se inserta una fila "pendiente" al crear la preferencia. La fila nace en el webhook, así que no hace falta permitir inserts desde `anon` ni que existan filas basura de preferencias abandonadas.
- **Sí:** el webhook revalida pidiendo el pago a Mercado Pago (no confía en el cuerpo de la notificación), además de validar `x-signature`.
- **Sí:** se escribe con una RPC `security definer` y un secreto compartido cuyo hash vive en `private.app_secrets`, siguiendo el patrón de SPEC 19.
- **No:** `service_role` ni secret key de Supabase en el webhook, por la regla del proyecto.
- **No:** Edge Function de Supabase. Se despliega por fuera de las migraciones y suma un paso manual más en producción.
- **Sí:** la fila del hash se carga a mano por entorno, como excepción documentada a "todo cambio es migración". El valor es distinto en dev y prod, y un secreto no puede ir al repo.
- **Sí:** `/donar/gracias` consulta el estado a la API de Mercado Pago, no a la base. Funciona también para donantes anónimos (la tabla no tiene lectura pública) y no depende de que el webhook ya haya llegado.
- **No:** confiar en `status` de la query de `back_urls`, porque el usuario puede editarlo.
- **Sí:** montos fijos ARS 2.000 / 5.000 / 10.000 y libre entero entre 1.000 y 1.000.000. El CHECK de la base repite el rango.
- **Sí:** SDK oficial `mercadopago`. Trae los tipos, la creación de preferencias y la consulta de pagos.
- **Sí:** solo el monto, sin mensaje. Así no hay texto libre que moderar ni sanitizar.
- **Sí:** nada público por ahora (ni total ni listado). Lo que se muestre públicamente se decide en la spec del dashboard.
- **Sí:** rate limit `donation_ip` (10/hora), para que nadie use el sitio como generador masivo de preferencias.
- **Sí:** botón solo en el Nav, por decisión del usuario. Otras ubicaciones quedan para después.
- **Sí (implementación):** `auto_return` solo se envía si `SITE_URL` es `https`. Mercado Pago rechaza la preferencia con `back_urls` en `http://localhost` (`auto_return invalid`). En dev el donante vuelve con el botón de Mercado Pago.
- **Sí (implementación):** el corte del Nav a hamburguesa pasa de 960px a 1180px, y el contador decorativo `CRÉDITOS` se oculta por debajo de 1481px. Con DONAR, la barra necesita ~1177px en una línea. Además corrige el texto partido que ya había entre 961 y ~1300px.
- **Sí (implementación):** `authorized` → `pending` e `in_mediation` → `in_process` al guardar, para respetar el CHECK de estados.
- **No:** revisión de `security-guardian` antes del merge. El usuario la omitió (2026-12-09) para salir a producción. Las verificaciones de seguridad de esta spec se hicieron a mano (ver Verificación) y quedaron en `references/security/checklist.md`.

## Riesgos

| Riesgo                                                        | Mitigación                                                                                                                                                                                                                    |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| El webhook no llega en dev (localhost no es público)          | Túnel (cloudflared/ngrok) y "Simular notificación" del panel de Mercado Pago, documentados en `references/mercadopago-setup.md`. `/donar/gracias` no depende del webhook.                                                     |
| `auto_return` rechazado con `back_urls` en `http://localhost` | En dev, probar a través del túnel `https`. Si Mercado Pago lo rechaza igual, omitir `auto_return` en dev (el usuario vuelve con el botón de Mercado Pago).                                                                    |
| Se filtra `DONATIONS_WEBHOOK_SECRET`                          | Solo permitiría escribir filas falsas en `donations`, no leer datos. Rotación: nuevo secreto y nuevo hash en `private.app_secrets` (procedimiento en el setup). Las specs de beneficios pueden revalidar contra Mercado Pago. |
| Credenciales de producción usadas en dev por error            | Dev usa solo `TEST-…`. Prod lo configura un humano (variables en el hosting, webhook de producción, hash en el proyecto prod), según `references/production-deploy.md` + el setup nuevo.                                      |
| Notificaciones duplicadas o fuera de orden                    | Upsert por `mp_payment_id`; el estado siempre se toma del pago consultado a la API al momento de procesar.                                                                                                                    |
| SPEC 20 (CSP) se implementa después y rompe el redirect       | Nota en SPEC 20: verificar el redirect de la Server Action a `mercadopago.com.ar` y la vuelta a `/donar/gracias` sin violaciones.                                                                                             |
| Contracargos o reembolsos de un donante con beneficios        | El estado pasa a `refunded`/`charged_back` vía webhook. Las specs de beneficios cuentan solo `approved`.                                                                                                                      |

## Lo que **no** está en esta spec

- Dashboard de donantes/contribuyentes.
- Badge o insignia de donante en el Salón de la Fama.
- Total recaudado público, metas, mensajes de donantes.
- Botones de donar fuera del Nav.
- Donaciones recurrentes, otras monedas u otros medios de pago, Checkout Bricks.
- Reembolsos desde el sitio y reclamar donaciones anónimas.

Cada uno de esos, si llega, va en su propia spec.
