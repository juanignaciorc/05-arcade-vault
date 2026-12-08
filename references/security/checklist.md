## Checklist de seguridad básico

- [x] RLS: Row Level Security habilitado en las tablas `games`, `scores` y `profiles` (re-verificado en remoto 2026-12-07: `relrowsecurity = true` en las tres). `leaderboard` y `game_stats` son **vistas**: no llevan RLS propio, se crean con `security_invoker = true` (verificado en `pg_class.reloptions` 2026-12-07) y por eso aplican el RLS de `scores`/`games` con los permisos de quien consulta.
- [x] Minimum password length — mínimo 8 caracteres. Configurado en el dashboard (2026-12-07, confirmado por el usuario) (Authentication → Sign In / Providers → Email). La app ya lo exige (`PASSWORD_MIN` en `lib/auth.ts`) y `supabase/config.jsonc` lo tiene en 8 para el entorno local.
- [x] Password requirements — activado en el dashboard (2026-12-07): `Lowercase, uppercase letters, digits and symbols`. La app aplica la misma regla en `validatePassword` (`lib/auth.ts`), muestra la pista bajo el campo de registro y de nueva contraseña, y `weak_password` se traduce a `LA CONTRASEÑA NECESITA MAYÚSCULA, MINÚSCULA, NÚMERO Y SÍMBOLO`. SPEC 18 actualizada. `supabase/config.jsonc`: `lower_upper_letters_digits_symbols`.
- [ ] Leaked password protection — **manual** en el dashboard (Authentication → Sign In / Providers → Email → _Prevent use of leaked passwords_). Requiere plan Pro. **Diferido** (decisión del usuario, 2026-12-07): no se activa por ahora; el advisor seguirá marcando `auth_leaked_password_protection` y se acepta.
- [x] Max signup rate — resuelto en la app con SPEC 19 (2026-12-07): límites por IP real del jugador en `lib/rate-limit.ts` (`signUp` 5 / hora, `signIn` 10 / 5 min por IP y 5 / 5 min por IP+email, recuperación 3 / hora por IP y por email). El límite _sign-ups and sign-ins_ del dashboard solo ve la IP del servidor Next (la publishable key no reenvía `Sb-Forwarded-For`), así que queda como **techo global**: **no bajarlo** (dejar el default de 30 cada 5 min o subirlo).
- [x] Headers de seguridad en Next.js — `next.config.ts` envía `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` y `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()` en todas las rutas, y `Strict-Transport-Security: max-age=63072000` solo en producción (2026-12-07, verificado con `curl -sI` contra `next start`).
- [x] Content-Security-Policy — SPEC 20 (2026-12-08). Política estática en `lib/csp.ts`, enviada desde `next.config.ts` en todas las rutas. `script-src`/`style-src` con `'unsafe-inline'` **aceptado**: un nonce por request es incompatible con el shell prerenderado de `cacheComponents` (los scripts de Next saldrían sin nonce). Bloquea scripts y conexiones a otros orígenes, `<object>`, frames (`frame-ancestors 'none'`), `<base>` y destinos de formularios. Verificado con Playwright: 0 violaciones en todas las rutas, los 8 juegos, contacto y OAuth (con y sin JS); un script y un `fetch` a otro origen inyectados se bloquean. Origen externo nuevo → agregarlo en `lib/csp.ts`.
- [x] Rate limiting propio en Server Actions (login, registro, recuperación, contacto) — `specs/19-rate-limit-server-actions.md` (2026-12-07). Contadores en `private.rate_limits` vía `rate_limit_consume` (migración `20261208023054_rate_limits.sql`); claves HMAC con `RATE_LIMIT_SECRET`, sin IPs ni emails en claro. Contacto: 3 / hora por IP. Falla abierto si falta el secreto o la RPC falla (se loguea).

Los pasos manuales de Auth también están en `references/supabase-auth-setup.md`. La configuración de Auth del proyecto remoto no se cambia con migraciones ni con el MCP de Supabase.

## Aplicación

- [x] Open redirect — `safeNext` (`lib/auth.ts`) rechaza además caracteres de control y espacios y exige que el destino resuelva al mismo origen (2026-12-07). Antes aceptaba `/\t/evil.com` y `/\n/evil.com`, que `new URL()` y el navegador convierten en `//evil.com` (afectaba `/auth/confirm`, `/auth/callback`, las Server Actions de auth y `JUGAR COMO INVITADO`). Probado contra `//`, `/\`, `/%2F%2F`, `https:`, `javascript:`, `\t`, `\n`, `\r\n`, NBSP, U+2028.
- [x] Server Actions — `saveScore`, las 6 acciones de auth y `sendContactMessage` validan en servidor, devuelven solo mensajes fijos y toman `user_id` solo de `getClaims()` (2026-12-07). Contacto: honeypot, límites de longitud, sin saltos de línea en asunto ni `replyTo`.
- [x] Límite servidor/cliente — `server-only` en `lib/catalog.ts`, `lib/scores.ts`, `lib/session.ts`, `lib/supabase/server.ts`, `lib/supabase/public.ts`; dentro de `'use cache'` solo se usa `lib/supabase/public.ts` (2026-12-07).
- [x] XSS — sin `dangerouslySetInnerHTML`, `innerHTML`, `eval` ni `new Function` en `app/`, `components/`, `lib/` (2026-12-07).
- [x] Dependencias — `npm audit --omit=dev`: 0 vulnerabilidades (2026-12-07).

## Por el lado de Supabase

- [x] Security Advisor revisado (2026-12-07, tras recrear la base):
  - `rls_auto_enable()` (función `SECURITY DEFINER` del event trigger `ensure_rls` que activa RLS en tablas nuevas de `public`) no es ejecutable por `anon`/`authenticated` (revocado en `20261207233624_revoke_rls_auto_enable_execute.sql`; `has_function_privilege` = false).
  - `is_alias_available(text)` sigue ejecutable por `anon` y `authenticated`: **es intencional** (el formulario de registro chequea el alias antes de crear la cuenta). Solo devuelve un booleano.
  - `rate_limit_consume(text, text, integer, integer)` ejecutable por `anon` y `authenticated` (lints 0028/0029): **aceptado** por el usuario (SPEC 19, 2026-12-07). El servidor la llama con la publishable key; las claves son HMAC con secreto de servidor, así que no permite apuntar a otro jugador, solo sumar filas propias (con validación de formato y limpieza oportunista).
  - `rls_enabled_no_policy` (INFO) en `private.rate_limits`: **intencional**; solo la escribe la función `security definer` y el esquema no está expuesto.
  - `auth_leaked_password_protection`: se resuelve con el paso manual de arriba.
- [x] Deriva repo ↔ remoto — `rls_auto_enable()` y el event trigger `ensure_rls` existen en remoto pero en ninguna migración. Migración `20261208015224_codify_rls_auto_enable.sql` aplicada en remoto (2026-12-07). Las 15 migraciones del repo coinciden con `supabase_migrations` en versión y nombre.
- [x] Privilegios por defecto — `scores_id_seq` tenía `USAGE/SELECT/UPDATE` para `anon`/`authenticated`, y los default privileges de `postgres` en `public` dan `ALL`/`EXECUTE` a los roles de la API en cada objeto nuevo. Migración `20261208015225_harden_default_privileges.sql` aplicada en remoto (2026-12-07): `anon` ya no tiene `UPDATE` sobre `scores_id_seq` y los default privileges de `postgres` en `public` no incluyen a `anon`/`authenticated`.
- [x] Sin `service_role` ni claves hardcodeadas en el código versionado (`git grep`, 2026-12-07); `.env*` ignorado y nunca commiteado salvo `.env.example`.
- [x] Lectura de `scores` concedida por columna, sin `user_id` (`column_privileges` 2026-12-07: `id, game_id, initials, score, created_at`). Insert: `game_id, initials, score` (+ `user_id` solo `authenticated`). Sin update/delete.
- [x] Constraints: `initials ^[A-Z0-9]{3}$`, `score` 0–9,999,999, `alias ^[a-z0-9_]{3,16}$` único, FK `scores.user_id → auth.users on delete set null` (2026-12-07).

## Auditoría repetible

El agente `security-guardian` (`.claude/agents/security-guardian.md`) audita la base de datos y la aplicación contra este checklist, corrige lo acotado, escribe migraciones (sin aplicarlas) y mantiene este archivo al día. Su memoria está en `.claude/agent-memory/security-guardian/MEMORY.md`.
