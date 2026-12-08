# SPEC 19 — Rate limiting propio en las Server Actions de auth y contacto

> **Status:** Implemented
> **Depends on:** SPEC 03, SPEC 18
> **Date:** 2026-12-07
> **Objective:** Limitar por IP real del jugador los intentos de login, registro, recuperación de contraseña y envío del formulario de contacto, porque los rate limits de Supabase Auth hoy ven una sola IP (la del servidor Next) para todo el sitio y el contacto no tiene ningún límite.

## Por qué existe esta spec

Hallazgos de la auditoría de `security-guardian` del 2026-12-07 (severidad **medio**):

1. **Los rate limits de Supabase Auth no distinguen jugadores.** Todas las llamadas a Auth salen del servidor (`app/auth/actions.ts`: `signIn`, `signUp`, `requestPasswordReset`, `updatePassword`, con el cliente de `lib/supabase/server.ts`). La documentación de Supabase (_Auth → Rate limits → IP address forwarding_) dice que por defecto se limita por la IP del cliente HTTP —aquí, el servidor Next— y que reenviar la IP del usuario (`Sb-Forwarded-For`) **solo funciona con una secret key**; las publishable keys no están soportadas. El proyecto prohíbe usar `service_role`/secret keys. Consecuencias:
   - Un atacante puede agotar el límite de _sign-ups and sign-ins_ del proyecto entero y bloquear el login de todos los jugadores (DoS).
   - No hay límite efectivo por atacante para probar contraseñas contra una cuenta.
   - El paso manual pendiente "bajar _sign-ups and sign-ins_ a 15 cada 5 min" **empeora** el problema mientras no exista esta spec: serían 15 intentos cada 5 min para todo el sitio.
2. **El formulario de contacto (`app/about/actions.ts`) no tiene límite.** Solo el honeypot. Un bot que lo ignore puede gastar la cuota de Resend y llenar la casilla de `CONTACT_TO_EMAIL`.

## Scope

**In:**

- Un módulo `server-only` `lib/rate-limit.ts` con una función tipo `consume(bucket, key) → { ok: true } | { ok: false }` y una tabla de límites por acción.
- IP del jugador obtenida en servidor (`headers()`), normalizada, y nunca guardada en claro (HMAC con un secreto de servidor).
- Aplicarlo al inicio de `signIn`, `signUp`, `requestPasswordReset` y `sendContactMessage`, antes de llamar a Supabase o Resend.
- Respuesta al superar el límite: el mensaje fijo existente `AUTH_ERRORS.rateLimit` (`DEMASIADOS INTENTOS. ESPERA UN MINUTO`) en auth; en contacto, el estado `error` con un `reason` nuevo `"rate"` y su texto fijo en español.
- Actualizar `references/security/checklist.md` y `references/supabase-auth-setup.md` (el límite de Supabase pasa a ser un techo global, no la defensa por IP).

**Out:**

- Captcha (hCaptcha/Turnstile): spec aparte si el rate limit no alcanza.
- Usar una secret key de Supabase para reenviar la IP (`Sb-Forwarded-For`): descartado por la regla del proyecto de no usar claves privilegiadas.
- Limitar `saveScore` (los puntajes ya están acotados por CHECK y RLS; se puede evaluar después).

## Decisiones (resueltas con el usuario, 2026-12-07)

1. **Contadores en Postgres (opción A).** Tabla `private.rate_limits (bucket text, key text, window_start timestamptz, hits int, primary key (bucket, key, window_start))` en el esquema `private`, que la API no expone. Función `public.rate_limit_consume(p_bucket text, p_key text, p_max int, p_window_seconds int) returns boolean`, `security definer`, `set search_path = ''`: ventana fija, `insert … on conflict do update set hits = hits + 1`, devuelve `hits <= p_max`. Valida longitudes (`bucket` ≤ 32, `key` = 64 hex) y rangos (`p_max` 1–1000, `p_window_seconds` 1–86400), y borra de forma oportunista las filas con ventana vencida hace más de un día. `EXECUTE` solo para `anon` y `authenticated` (el servidor llama con la publishable key). Queda como excepción **aceptada** del advisor: invocarla vía `/rest/v1/rpc` no permite apuntar a la IP de otro jugador (la clave es un HMAC con secreto de servidor).
2. **Límites:** `signIn` 10 / 5 min por IP y 5 / 5 min por (IP, email); `signUp` 5 / hora por IP; `requestPasswordReset` 3 / hora por IP y 3 / hora por email; contacto 3 / hora por IP.
3. **IP:** primer valor de `x-forwarded-for`; si no hay, `x-real-ip`; si tampoco, la clave `"unknown"`, compartida por todos los requests sin IP (por eso más estricta en la práctica). Supone un hosting que fija `x-forwarded-for` (Vercel o un proxy propio): documentado en `CLAUDE.md`.
4. **Secreto:** `RATE_LIMIT_SECRET` (server-only, en `.env.example` sin valor). Si falta, el limitador **falla abierto** (no limita) con un `console.error`. Lo mismo si la llamada RPC falla: se loguea solo el código y se deja pasar, para no tumbar auth/contacto por el limitador.

## Plan de implementación

1. **Migración** `supabase/migrations/<timestamp>_rate_limits.sql`: esquema `private` (revoke de `anon`/`authenticated`), tabla `private.rate_limits` con RLS activado y sin políticas, función `public.rate_limit_consume` y sus grants. Aplicarla en remoto y `npm run db:types`.
2. **`lib/rate-limit.ts`** (`import "server-only"`): tabla `RATE_LIMITS` con los límites de la decisión 2, `clientIp()` desde `headers()`, `hashKey()` con HMAC-SHA256 (`node:crypto`) y `RATE_LIMIT_SECRET`, y `rateLimit(bucket, value) → Promise<boolean>` (true = permitido) que llama a la RPC con `createPublicClient()`. Nunca loguea ni devuelve la IP ni el email.
3. **Auth:** al inicio de `signIn` (IP y IP+email), `signUp` (IP) y `requestPasswordReset` (IP y email), después de validar los campos y antes de llamar a Supabase, devolver `AUTH_ERRORS.rateLimit` si se supera el límite.
4. **Contacto:** `ContactState` suma `reason: "rate"`; `sendContactMessage` limita por IP después del honeypot y la validación, antes de Resend; `components/ContactForm.tsx` muestra un texto fijo nuevo.
5. **Entorno y documentación:** `.env.example`, `CLAUDE.md` (_Environment_ y la nota de hosting), `references/security/checklist.md` (excepción aceptada, ítem de rate limiting) y `references/supabase-auth-setup.md` (el límite de Supabase pasa a ser techo global).
6. **Verificación:** criterios de aceptación con el servidor local; lint, tsc y build; Security Advisor.

## Archivos a tocar

- `lib/rate-limit.ts` (nuevo, `import "server-only"`).
- `app/auth/actions.ts`, `app/about/actions.ts`, `lib/contact.ts` (nuevo `reason`), `components/ContactForm.tsx` (texto del nuevo error).
- `supabase/migrations/<timestamp>_rate_limits.sql` (+ `npm run db:types`).
- `.env.example`, `CLAUDE.md` (sección _Environment_), `references/security/checklist.md`, `references/supabase-auth-setup.md`.

## Criterios de aceptación

- [x] Con el servidor local, 11 intentos de `signIn` seguidos desde la misma IP devuelven `DEMASIADOS INTENTOS. ESPERA UN MINUTO` a partir del que supera el límite, **sin** llamar a Supabase (verificable con el log de la acción).
- [x] Un segundo cliente con otra IP (`x-forwarded-for` distinto en un entorno de prueba) sigue pudiendo iniciar sesión.
- [x] El cuarto envío del formulario de contacto en una hora desde la misma IP muestra el error fijo nuevo y no llama a Resend.
- [x] Ninguna IP en claro en la base, en los logs ni en la respuesta.
- [x] El Security Advisor no reporta lints nuevos salvo la excepción aprobada, y la tabla vive fuera de los esquemas expuestos.
- [x] `npm run lint`, `npx tsc --noEmit` y `npm run build` pasan.
- [x] Recién después de implementada, se aplica el paso manual de bajar _sign-ups and sign-ins_ en el dashboard (o se deja el default como techo global, según se decida). Decidido: se deja el default (30 / 5 min) como techo global; no se baja.

## Verificación (2026-12-07)

`next start` local con un `RATE_LIMIT_SECRET` temporal y Resend deshabilitado; Playwright con Chrome y `x-forwarded-for` fijado por contexto:

- IP A, 11 logins con emails distintos: 1–10 → `EMAIL O CONTRASEÑA INCORRECTOS`, 11 → `DEMASIADOS INTENTOS. ESPERA UN MINUTO`. El log muestra 11 `signIn: failed (invalid_credentials)` en total (10 de A + 1 de B): el 11.º de A no llegó a Supabase.
- IP B: `EMAIL O CONTRASEÑA INCORRECTOS` (no bloqueada).
- Contacto, IP C: 1–3 → error de envío (Resend deshabilitado, `Missing environment variables`), 4 → `DEMASIADOS MENSAJES. INTÉNTALO MÁS TARDE.`
- Log del servidor: 0 apariciones de IPs o emails de la prueba; solo `rateLimit: <bucket> limit exceeded`. `private.rate_limits`: todas las claves son hex de 64 caracteres, ninguna en claro. Filas de prueba borradas después.
- Security Advisor: solo las excepciones aceptadas (`rate_limit_consume`, `is_alias_available`, leaked password protection diferida) y el INFO `rls_enabled_no_policy` intencional de `private.rate_limits`.
- `npx tsc --noEmit`, `eslint` (excluyendo `.claude/worktrees/`) y `npm run build` pasan.

**Nota de hosting:** `next start` acepta el `x-forwarded-for` que manda el cliente. Detrás de Vercel o de un proxy que lo reescribe, es la IP real; expuesto directamente a Internet, un atacante puede rotar el header para saltar el límite por IP (el límite por IP+email y el techo global de Supabase siguen aplicando).
