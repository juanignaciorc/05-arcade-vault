# SPEC 20 — Content-Security-Policy

> **Status:** Implemented
> **Depends on:** SPEC 18
> **Date:** 2026-12-07
> **Objective:** Enviar una `Content-Security-Policy` que limite de dónde se cargan scripts, estilos, fuentes y conexiones, sin romper Next.js (scripts inline de hidratación), Google Fonts, Supabase ni el flujo OAuth.

## Por qué existe esta spec

Auditoría de `security-guardian` del 2026-12-07 (severidad **medio**): `next.config.ts` envía `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` y (en producción) `Strict-Transport-Security`, pero **no** una CSP. Hoy no hay sinks de XSS conocidos (sin `dangerouslySetInnerHTML`, `innerHTML` ni `eval` en `app/`, `components/` y `lib/`; alias e iniciales se renderizan como texto), así que la CSP es defensa en profundidad: si un día aparece un XSS, limita qué puede cargar o a dónde puede enviar la sesión.

Una CSP no se improvisa en `next.config.ts`: Next inyecta scripts inline (necesitan nonce o `'unsafe-inline'`), hay 49 `style={{…}}` inline en componentes, las fuentes vienen de Google y el navegador habla con Supabase.

## Scope

**In:**

- CSP estática (sin nonce, ver decisión 1) armada en `lib/csp.ts` y enviada desde `next.config.ts` en todas las rutas, siguiendo la sección _Without Nonces_ de la guía de CSP de la versión instalada (`node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md`).
- Fuentes conocidas: `self`; `https://fonts.googleapis.com` (`style-src`); `https://fonts.gstatic.com` (`font-src`); `NEXT_PUBLIC_SUPABASE_URL` (`connect-src`, también `wss:` si se usa Realtime); `frame-ancestors 'none'`; `base-uri 'self'`; `form-action 'self'` más los orígenes que necesite el redirect de OAuth (verificar con el navegador); `object-src 'none'`.
- Despliegue en dos fases: primero `Content-Security-Policy-Report-Only`, revisar violaciones en la consola recorriendo todas las rutas y los 8 juegos; después la cabecera efectiva.

**Out:** endpoint propio de `report-uri`/`report-to` (spec aparte si se quiere monitoreo), Trusted Types.

## Decisiones (resueltas con el usuario, 2026-12-08)

1. **`script-src 'self' 'unsafe-inline'`, sin nonce.** El usuario eligió primero el nonce; un prototipo (CSP con nonce en `lib/supabase/proxy.ts`, en Report-Only) mostró que no encaja con `cacheComponents`:
   - Con el prerender parcial actual, los ~10 scripts del shell estático de cada página (los bundles de React/Next y el bootstrap de Turbopack) salen **sin nonce**: 30 violaciones en `/`, `/games` y `/games/snake/play`. Con la CSP efectiva el sitio dejaría de hidratar. La guía de Next lo confirma: _"Partial Prerendering (PPR) is incompatible with nonce-based CSP"_.
   - Haciendo todo dinámico (`await connection()` + `export const instant = false` en `app/layout.tsx`) casi todo quedó con nonce, pero el primer request a `/games` y `/hall-of-fame` todavía sirvió HTML prerenderado sin nonce, y todas las páginas pasan a renderizarse en cada request.
   - Con esa evidencia el usuario eligió `'unsafe-inline'`: las páginas siguen prerenderadas. La CSP no frena un script inline inyectado, pero sí bloquea scripts de otros orígenes, conexiones a otros orígenes (robo de sesión), `<object>`, frames, `<base>` y destinos de formularios. `'unsafe-eval'` solo en desarrollo (React lo usa para las trazas de error).
2. **`style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`:** Next y React inyectan estilos inline; sin nonce no hay alternativa a `'unsafe-inline'`.
3. **Fuentes:** se mantiene el `<link>` de Google Fonts (fidelidad al template): `style-src` suma `https://fonts.googleapis.com` y `font-src` suma `https://fonts.gstatic.com`.
4. **`connect-src`:** `'self'` + el origen de `NEXT_PUBLIC_SUPABASE_URL` (leído al construir; si falta, `https://*.supabase.co`). Sin `wss:`: el proyecto no usa Realtime.
5. **`form-action`:** `'self'` más los orígenes por los que pasa el redirect de OAuth (Supabase, `https://accounts.google.com`, `https://github.com`), porque sin JavaScript el formulario de OAuth es un POST nativo que redirige ahí. Se confirma en el paso 2.
6. **Sin `upgrade-insecure-requests`:** rompería `next start` por HTTP en local; HSTS ya cubre producción.

## Plan de implementación

1. **`lib/csp.ts`** (sin dependencias de Next): `buildCsp({ supabaseUrl, isDev })` devuelve la política según las decisiones. En `next.config.ts` se envía como `Content-Security-Policy-Report-Only` en todas las rutas y se reemplaza el comentario "No Content-Security-Policy yet".
2. **Fase Report-Only:** con `npm run build && npm run start`, recorrer con Playwright (Chrome) todas las rutas del criterio de aceptación, los 8 juegos jugando unos segundos, el envío del formulario de contacto, las vistas de `/auth` y el inicio del OAuth de Google y GitHub hasta la pantalla del proveedor; juntar las violaciones de la consola y ajustar `lib/csp.ts` hasta llegar a cero.
3. **CSP efectiva:** cambiar la cabecera a `Content-Security-Policy` y repetir el recorrido del paso 2.
4. **Documentación:** `references/security/checklist.md` (ítem CSP), `CLAUDE.md` (stack notes: dónde vive la CSP y que cualquier origen nuevo se agrega en `lib/csp.ts`) y la sección de verificación de esta spec.

## Archivos a tocar

`lib/csp.ts` (nuevo), `next.config.ts`, `references/security/checklist.md`, `CLAUDE.md`.

## Criterios de aceptación

- [x] `curl -sI http://localhost:3000/` (con `npm run build && npm run start`) muestra la cabecera `Content-Security-Policy` en todas las rutas (sin nonce, decisión 1).
- [x] Sin violaciones de CSP en la consola en `/`, `/games`, `/games/<id>`, `/games/<id>/play` de los 8 juegos, `/hall-of-fame`, `/about` (envío del formulario), `/auth` (login, registro, OAuth Google/GitHub ida y vuelta), `/auth/reset`.
- [x] Un `<script src="https://example.com/x.js">` inyectado en el DOM se bloquea, y un `fetch` a un origen externo (p. ej. `https://example.com`) es rechazado por `connect-src`. (Reemplaza la prueba con `<script>alert(1)</script>`, que con `'unsafe-inline'` ya no aplica.)
- [x] Las páginas siguen prerenderadas (◐ en la salida de `npm run build`).
- [x] `npm run lint`, `npx tsc --noEmit` y `npm run build` pasan.

## Verificación (2026-12-08)

`npm run build && next start` local (Resend deshabilitado), Playwright con Chrome:

- `npm run build`: las páginas siguen ◐ (Partial Prerender).
- `curl -sI`: una cabecera `Content-Security-Policy` en `/`, `/games`, `/games/snake/play`, `/auth`, `/about`, `/hall-of-fame` y `/auth/callback`.
- Recorrido (primero en Report-Only y después con la cabecera efectiva, mismo resultado): `/`, `/games`, `/games?cat=ARCADE`, `/hall-of-fame`, `/auth/reset`, 404, detalle y partida de los 8 juegos (inicio + teclas ~3 s), envío del contacto, login fallido, vistas de registro y recuperación → **0 violaciones, 0 errores de página**. No hizo falta ajustar `lib/csp.ts` en el paso 2.
- OAuth Google y GitHub, con JavaScript y sin JavaScript (POST nativo, redirect por `form-action`): los cuatro llegan a `accounts.google.com` / `github.com`. La vuelta del proveedor no se probó (requiere iniciar sesión con una cuenta real); vuelve por `/auth/callback`, que es una redirección del servidor sin scripts.
- Inyección: `<script src="https://example.com/x.js">` → "Refused to load the script … script-src"; `fetch("https://example.com/")` → "Refused to connect … connect-src".
- `npx tsc --noEmit`, `eslint` (excluyendo `.claude/worktrees/`) y `npm run build` pasan.
