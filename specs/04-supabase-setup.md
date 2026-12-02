# SPEC 04 — Instalación de Supabase

> **Status:** Implemented
> **Depends on:** SPEC 01
> **Date:** 2026-12-02
> **Objective:** Instalar Supabase en la app de Next.js con clientes tipados para navegador y servidor y la CLI enlazada al proyecto remoto, sin ninguna feature que lo use todavía.

## Por qué existe esta spec

Las cuentas, las puntuaciones y el Salón de la Fama necesitarán un backend, y hoy no hay ninguno. Esta spec solo deja la base instalada y verificada: paquetes, variables, clientes, CLI y tipos. Así, la primera feature que use Supabase parte de algo probado.

El proyecto remoto `vhppaupcvsmnxayomhxg` ya está configurado en `.mcp.json`. Al 2026-12-02 está vacío: no tiene tablas ni migraciones.

## Scope

**In:**

- Dependencias `@supabase/supabase-js` y `@supabase/ssr`, más `supabase` (CLI) como devDependency.
- `lib/supabase/client.ts`: cliente del navegador con `createBrowserClient`.
- `lib/supabase/server.ts`: cliente del servidor con `createServerClient` y `cookies()` de `next/headers`.
- Tipado de ambos clientes con el genérico `Database`.
- Supabase CLI enlazada al proyecto remoto, sin stack local: `supabase/config.jsonc` y `supabase/migrations/` vacía (con `.gitkeep`).
- Script `npm run db:types` y archivo generado `lib/supabase/database.types.ts`.
- Variables `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, documentadas en `.env.example`.

**Out of scope (para specs futuras):**

- Autenticación: registro, login, confirmación de email, sesión en el Nav y OAuth.
- `proxy.ts` y el refresco de sesión, que llegan con la spec de auth.
- Tablas, migraciones con contenido, políticas RLS y seeds.
- Cualquier uso de los clientes desde páginas o componentes.
- Ruta `/api/health` u otro endpoint de verificación.
- Stack local de Supabase con Docker y branching.
- Clave `service_role` y cualquier acceso administrativo desde la app.
- Tests automatizados.

## Data model

Esta spec no crea tablas. El schema `public` del proyecto remoto sigue vacío.

```ts
// lib/supabase/database.types.ts — generado por `npm run db:types`, no se edita a mano
export type Database = { public: { Tables: { [_ in never]: never } /* … */ } };
```

```ts
// lib/supabase/client.ts
export function createClient(): SupabaseClient<Database>; // createBrowserClient

// lib/supabase/server.ts
export async function createClient(): Promise<SupabaseClient<Database>>; // createServerClient + await cookies()
```

Variables de entorno:

| Variable                               | Valor en `.env.example`                    | Uso                                                                 |
| -------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | `https://vhppaupcvsmnxayomhxg.supabase.co` | URL del proyecto                                                    |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | vacío                                      | Clave publicable (`sb_publishable_…`), segura en el cliente con RLS |

Convenciones:

- Los clientes se crean dentro de las funciones, nunca a nivel de módulo. Así `npm run build` no los ejecuta y no necesita las variables.
- Si falta una variable, `createClient()` lanza un `Error` con el nombre de la variable. El mensaje nunca incluye el valor de la clave.
- En `server.ts`, `setAll` de cookies va en un `try/catch` vacío con un comentario: desde un Server Component no se pueden escribir cookies, y el proxy de la spec de auth se encargará de refrescarlas.
- `server.ts` importa `"server-only"` para que un import desde un Client Component falle al compilar.
- Script: `"db:types": "supabase gen types typescript --remote > lib/supabase/database.types.ts"`.

## Estructura de archivos

```
lib/supabase/client.ts           (nuevo: cliente del navegador)
lib/supabase/server.ts           (nuevo: cliente del servidor)
lib/supabase/database.types.ts   (nuevo, generado)
supabase/config.jsonc            (nuevo: supabase init)
supabase/migrations/.gitkeep     (nuevo)
.env.example                     (modificado: variables de Supabase)
package.json                     (modificado: dependencias y script db:types)
package-lock.json                (modificado por npm)
.prettierignore                  (modificado: ignora database.types.ts generado)
```

`.env.local` se completa a mano en cada entorno y no se commitea. `supabase/.temp/` y `supabase/.branches/`, si los crea la CLI, quedan ignorados por el `.gitignore` que genera `supabase init`.

## Implementation plan

1. Consultar la guía de Supabase para Next.js (SSR) con `search_docs` del MCP, y leer `node_modules/next/dist/docs/01-app/02-guides/data-security.md` para el uso de `server-only`. `npm run build` pasa antes de empezar.
2. Ejecutar `npm install @supabase/supabase-js @supabase/ssr server-only` y `npm install -D supabase`. `npx supabase --version` muestra la versión. `npm run build` pasa.
3. Agregar las dos variables a `.env.example`, sin tocar las de Resend. El usuario completa `.env.local` con la clave publicable obtenida con `get_publishable_keys`.
4. Ejecutar `npx supabase init` (sin generar settings de VS Code ni de Deno). Crear `supabase/migrations/.gitkeep`. Ejecutar `npx supabase link --project-ref vhppaupcvsmnxayomhxg`; el usuario introduce la contraseña de la base de datos o hace `npx supabase login` si la CLI lo pide.
5. Agregar el script `db:types` y ejecutarlo. `lib/supabase/database.types.ts` existe y compila.
6. Crear `lib/supabase/client.ts` y `lib/supabase/server.ts` según las convenciones. `npm run build` y `npm run lint` pasan, con y sin las variables en `.env.local`.

## Acceptance criteria

- [ ] `package.json` lista `@supabase/supabase-js`, `@supabase/ssr` y `server-only` en `dependencies`, y `supabase` en `devDependencies`.
- [ ] `npm run build` y `npm run lint` terminan sin errores con las variables de Supabase en `.env.local`.
- [ ] `npm run build` termina sin errores después de quitar temporalmente esas variables de `.env.local`.
- [ ] `npx supabase migration list --remote` se conecta al proyecto remoto y termina sin errores.
- [ ] `npm run db:types` termina sin errores. Volver a ejecutarlo no produce cambios en `git diff`.
- [ ] `lib/supabase/client.ts` y `lib/supabase/server.ts` exportan `createClient` tipado con `Database`.
- [ ] Importar `lib/supabase/server.ts` desde un archivo con `"use client"` hace fallar el build. Se prueba y se revierte.
- [ ] Ninguna página ni componente importa los clientes. `git grep "lib/supabase"` solo devuelve archivos dentro de `lib/supabase/`.
- [ ] La app se ve y funciona igual que antes en `/`, `/games`, `/hall-of-fame`, `/about` y `/auth`.
- [ ] `supabase/config.jsonc` y `supabase/migrations/.gitkeep` están en git. `.env.local` y `supabase/.temp/` no lo están.
- [ ] `.env.example` contiene la URL del proyecto, la clave publicable vacía y ninguna clave `service_role`.

## Decisions

- **Yes:** solo instalación, sin auth. Fue un pedido explícito del usuario. Auth se define en su propia spec.
- **No:** incluir `proxy.ts` y el refresco de sesión. Sin usuarios, no hay sesión que refrescar, y agregaría latencia a cada request.
- **Yes:** `@supabase/ssr` para los clientes. Es el paquete oficial para Next.js y será necesario para la sesión por cookies.
- **Yes:** usar la clave publicable (`sb_publishable_…`). Reemplaza a la `anon` heredada y RLS protege los datos.
- **No:** usar `service_role` en la app. Nada la necesita y su filtración daría acceso total.
- **Yes:** Supabase CLI como devDependency y enlazada al remoto. Las futuras migraciones quedan versionadas en el repo sin requerir Docker.
- **No:** usar un stack local con Docker. Es más pesado para un solo desarrollador; puede llegar en otra spec.
- **No:** aplicar cambios de esquema solo con el MCP o el panel. No serían reproducibles ni revisables en PRs.
- **Yes:** generar tipos ya, aunque el schema esté vacío. Los clientes nacen tipados y el script queda probado.
- **Yes:** verificar con comandos de la CLI y el build. No se agrega código a la app solo para probar la conexión.
- **No:** crear una ruta `/api/health`. Quedaría expuesta sin que ninguna feature la necesite.
- **Yes:** crear los clientes dentro de funciones. El build no depende de las variables de entorno.
- **Yes:** usar `server-only` en `server.ts`. Evita usar el cliente del servidor desde el navegador por error.
- **Yes:** renombrar la spec a `04-supabase-setup.md`. La versión anterior (`04-supabase-auth.md`) incluía auth y nunca se aprobó.

## Risks

| Risk                                                                                                   | Mitigation                                                                                               |
| ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `supabase link` pide la contraseña de la base de datos o un access token                               | El usuario los introduce en el paso 4. No se guardan en el repo.                                         |
| El binario de la CLI no se descarga en Windows durante `npm install`                                   | Ejecutar de nuevo `npm install`. Si sigue fallando, instalar la CLI con Scoop y documentarlo.            |
| La redirección `>` de `db:types` escribe el archivo con otra codificación en algunas shells de Windows | Comprobar que el archivo compila en el paso 5. Si no, usar `--output` si la versión de la CLI lo admite. |
| Sin uso real, un error en `server.ts` podría pasar desapercibido hasta la spec de auth                 | El build y los tipos lo comprueban en compilación. La spec de auth lo prueba en ejecución.               |

## What is **not** in this spec

- Autenticación, `proxy.ts` y la sesión.
- Tablas, migraciones con contenido, RLS y seeds.
- Uso de los clientes en páginas o componentes.
- Endpoint de health check.
- Stack local con Docker y branching.
- Clave `service_role`.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
