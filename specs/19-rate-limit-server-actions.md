# SPEC 19 — Rate limiting propio en las Server Actions de auth y contacto

> **Status:** Approved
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

## Decisiones abiertas (a resolver con `/spec` antes de aprobar)

1. **Dónde guardar los contadores.**
   - **A (recomendada) — Postgres:** tabla `private.rate_limits (bucket text, key text, window_start timestamptz, hits int, primary key (bucket, key, window_start))` en un esquema **no expuesto** por la API, y una función `public.rate_limit_consume(p_bucket text, p_key text, p_max int, p_window_seconds int) returns boolean` `security definer`, `set search_path = ''`. Funciona con varias instancias del servidor. Contra: la función debe ser ejecutable por el rol con el que llama el servidor (hoy `anon`), así que cualquiera podría invocarla vía `/rest/v1/rpc`; como la clave es un HMAC con un secreto de servidor, no puede apuntar a la IP de otro jugador, solo crear filas basura (mitigar con limpieza periódica y límites de longitud). Agregar la excepción al checklist como `aceptado` solo si el usuario la aprueba.
   - **B — memoria del proceso** (`Map` con ventana fija): sin migración ni dependencias, pero cada instancia/región cuenta por separado y se pierde al reiniciar. Aceptable solo si el hosting es un único proceso.
   - **C — servicio externo** (Upstash/Vercel KV): requiere dependencia nueva y permiso del usuario.
2. **Límites iniciales** (propuesta): `signIn` 10 / 5 min por IP y 5 / 5 min por (IP, email); `signUp` 5 / hora por IP; `requestPasswordReset` 3 / hora por IP y por email; contacto 3 / hora por IP.
3. **Origen de la IP:** primer valor de `x-forwarded-for` si el hosting lo fija de forma confiable (p. ej. Vercel), si no `x-real-ip`; sin IP → clave `"unknown"` con un límite más estricto. Documentar la suposición sobre el hosting.
4. **Secreto del HMAC:** variable nueva `RATE_LIMIT_SECRET` (server-only, en `.env.example` sin valor). Sin ella, el limitador falla cerrado con el mensaje genérico o abierto con un `console.error` (decidir).

## Archivos a tocar

- `lib/rate-limit.ts` (nuevo, `import "server-only"`).
- `app/auth/actions.ts`, `app/about/actions.ts`, `lib/contact.ts` (nuevo `reason`), `components/ContactForm.tsx` (texto del nuevo error).
- Si se elige A: `supabase/migrations/<timestamp>_rate_limits.sql` (+ `npm run db:types`).
- `.env.example`, `CLAUDE.md` (sección _Environment_), `references/security/checklist.md`, `references/supabase-auth-setup.md`.

## Criterios de aceptación

- [ ] Con el servidor local, 11 intentos de `signIn` seguidos desde la misma IP devuelven `DEMASIADOS INTENTOS. ESPERA UN MINUTO` a partir del que supera el límite, **sin** llamar a Supabase (verificable con el log de la acción).
- [ ] Un segundo cliente con otra IP (`x-forwarded-for` distinto en un entorno de prueba) sigue pudiendo iniciar sesión.
- [ ] El cuarto envío del formulario de contacto en una hora desde la misma IP muestra el error fijo nuevo y no llama a Resend.
- [ ] Ninguna IP en claro en la base, en los logs ni en la respuesta.
- [ ] Si se elige A: el Security Advisor no reporta lints nuevos salvo la excepción aprobada, y la tabla vive fuera de los esquemas expuestos.
- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` pasan.
- [ ] Recién después de implementada, se aplica el paso manual de bajar _sign-ups and sign-ins_ en el dashboard (o se deja el default como techo global, según se decida).
