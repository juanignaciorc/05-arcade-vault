# SPEC 20 — Content-Security-Policy

> **Status:** Approved
> **Depends on:** SPEC 18
> **Date:** 2026-12-07
> **Objective:** Enviar una `Content-Security-Policy` que limite de dónde se cargan scripts, estilos, fuentes y conexiones, sin romper Next.js (scripts inline de hidratación), Google Fonts, Supabase ni el flujo OAuth.

## Por qué existe esta spec

Auditoría de `security-guardian` del 2026-12-07 (severidad **medio**): `next.config.ts` envía `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` y (en producción) `Strict-Transport-Security`, pero **no** una CSP. Hoy no hay sinks de XSS conocidos (sin `dangerouslySetInnerHTML`, `innerHTML` ni `eval` en `app/`, `components/` y `lib/`; alias e iniciales se renderizan como texto), así que la CSP es defensa en profundidad: si un día aparece un XSS, limita qué puede cargar o a dónde puede enviar la sesión.

Una CSP no se improvisa en `next.config.ts`: Next inyecta scripts inline (necesitan nonce o `'unsafe-inline'`), hay 49 `style={{…}}` inline en componentes, las fuentes vienen de Google y el navegador habla con Supabase.

## Scope

**In:**

- CSP generada por request en `proxy.ts` (`lib/supabase/proxy.ts`) con un **nonce** para `script-src`, siguiendo la guía de CSP de la versión instalada (`node_modules/next/dist/docs/`), incluido su impacto en el prerender con `cacheComponents`/`partialPrefetching`.
- Fuentes conocidas: `self`; `https://fonts.googleapis.com` (`style-src`); `https://fonts.gstatic.com` (`font-src`); `NEXT_PUBLIC_SUPABASE_URL` (`connect-src`, también `wss:` si se usa Realtime); `frame-ancestors 'none'`; `base-uri 'self'`; `form-action 'self'` más los orígenes que necesite el redirect de OAuth (verificar con el navegador); `object-src 'none'`.
- Despliegue en dos fases: primero `Content-Security-Policy-Report-Only`, revisar violaciones en la consola recorriendo todas las rutas y los 8 juegos; después la cabecera efectiva.

**Nota de SPEC 21 (donaciones, 2026-12-09):** `/donar` envía un formulario a la Server Action `createDonation`, que redirige a Mercado Pago Checkout Pro (`init_point`, dominio `mercadopago.com.ar`). Con JavaScript es una navegación del cliente; sin JavaScript es un 303. Al implementar esta spec, verificar si `form-action` necesita el origen de Mercado Pago (los navegadores aplican `form-action` también a los redirects de un envío de formulario). Recorrer también `/donar` (envío con un monto válido) y `/donar/gracias` en el criterio de violaciones. El sitio no carga scripts de Mercado Pago: no hace falta tocar `script-src` ni `frame-src`.

**Out:** endpoint propio de `report-uri`/`report-to` (spec aparte si se quiere monitoreo), Trusted Types.

## Decisiones abiertas

1. **Nonce vs. `'unsafe-inline'` en `script-src`:** el nonce obliga a renderizado dinámico de las páginas que lo usan; evaluar el costo frente a `cacheComponents` (posible conflicto con el shell estático). Alternativa: hashes o `'strict-dynamic'`.
2. **`style-src`:** los `style={{…}}` de React se aplican vía CSSOM (no los bloquea `style-src` sin `'unsafe-inline'`), pero los `<style>` inline sí: inventariar antes de decidir.
3. **¿Mover las fuentes a `next/font`?** Eliminaría los orígenes de Google, pero CLAUDE.md eligió el `<link>` por fidelidad al template: decisión del usuario.

## Archivos a tocar

`lib/supabase/proxy.ts` (o un helper `lib/csp.ts`), `app/layout.tsx` (nonce si hace falta), `next.config.ts` (comentario), `references/security/checklist.md`.

## Criterios de aceptación

- [ ] `curl -sI http://localhost:3000/` (con `npm run build && npm run start`) muestra la cabecera CSP con un nonce distinto en cada request.
- [ ] Sin violaciones de CSP en la consola en `/`, `/games`, `/games/<id>`, `/games/<id>/play` de los 8 juegos, `/hall-of-fame`, `/about` (envío del formulario), `/auth` (login, registro, OAuth Google/GitHub ida y vuelta), `/auth/reset`.
- [ ] Un `<script>alert(1)</script>` inyectado a mano en el DOM de desarrollo no se ejecuta.
- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` pasan.
