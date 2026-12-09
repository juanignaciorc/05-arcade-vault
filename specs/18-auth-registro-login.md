# SPEC 18 — Autenticación real: registro, login con email y con Google/GitHub, sesión en el Nav y puntuaciones vinculadas a la cuenta

> **Status:** Implemented
> **Depends on:** SPEC 01, SPEC 04, SPEC 06
> **Date:** 2026-12-06
> **Objective:** Convertir `/auth` en autenticación real con Supabase Auth (registro con alias, email y contraseña confirmado por email, login con contraseña o con Google/GitHub, recuperación de contraseña y cierre de sesión), mostrar la sesión en el Nav y guardar el `user_id` en las puntuaciones de quien juega con sesión iniciada.

## Por qué existe esta spec

SPEC 01 portó la pantalla Auth del template como **solo visual**: el submit y `JUGAR COMO INVITADO` navegan sin guardar nada, y los botones GOOGLE/GITHUB no hacen nada. SPEC 04 instaló `@supabase/ssr` y dejó expresamente para "la spec de auth" el registro, el login, la confirmación de email, la sesión en el Nav, OAuth, `proxy.ts` y el refresco de sesión. SPEC 06 dejó las puntuaciones anónimas "sin esperar a la spec de auth". Esta es esa spec.

El juego sigue siendo arcade y anónimo: ninguna ruta exige sesión. La cuenta agrega identidad (alias en el Nav) y deja registrado a quién pertenece cada puntuación nueva, como base para una futura spec de perfil.

El alcance es grande (email/contraseña + OAuth + recuperación + `user_id` en scores) por decisión del usuario, que eligió incluir OAuth real en esta spec. Para contenerlo, el plan avanza flujo por flujo y cada paso deja la app funcionando.

## Scope

**In:**

- **Registro con email y contraseña** (tab `CREAR CUENTA`): alias + email + contraseña. Exige **confirmación de email**. Tras enviar el formulario se muestra la pantalla `REVISA TU CORREO`. El enlace del correo pasa por `/auth/confirm` y abre `/auth/activate`, donde el botón `ACTIVAR CUENTA` confirma el email, crea la sesión y muestra `¡CUENTA ACTIVADA! YA PUEDES JUGAR`. (Corrección posterior: verificar en el GET hacía que los escáneres de correo y el prefetch consumieran el token antes del clic del jugador, que veía `EL ENLACE NO ES VÁLIDO O YA VENCIÓ` con la cuenta ya confirmada.)
- **Login con email y contraseña** (tab `INICIAR SESIÓN`): email + contraseña. El campo `Usuario` del template desaparece de este tab, porque el login no acepta el alias.
- **OAuth real con Google y GitHub**: los botones `◆ GOOGLE` y `▣ GITHUB` inician el flujo PKCE de Supabase y vuelven por `/auth/callback`.
- **Alias** en una tabla nueva `public.profiles`, creada por un trigger al nacer cada usuario en `auth.users`:
  - Registro con contraseña: el alias que eligió el usuario.
  - OAuth: alias **autogenerado** a partir del nombre de usuario del proveedor o de la parte local del email, normalizado y con un sufijo numérico si ya existe.
- **Recuperación de contraseña**: el link `¿OLVIDASTE TU CONTRASEÑA?` del tab `INICIAR SESIÓN` abre una vista que pide el email y envía el enlace. El enlace pasa por `/auth/confirm` (tipo `recovery`) y lleva a `/auth/reset`, donde el botón `CONTINUAR` crea la sesión de recuperación y luego se fija la nueva contraseña (mismo motivo que la activación: el token se usa en el clic, no en el GET).
- **Cierre de sesión**: botón `SALIR` en el Nav, con una Server Action.
- **Nav con sesión**: el botón `Iniciar Sesión` se reemplaza por el alias (`neon-cyan`) y el botón `SALIR`, tanto en la barra como en el panel móvil. Sin menú desplegable.
- **Redirección a la página de origen**: el link `Iniciar Sesión` lleva `?next=<ruta actual>`. Tras el login con contraseña, OAuth o confirmación de email, se vuelve a `next`. `next` solo se acepta si es una ruta interna (empieza con `/` y no con `//`); si no, se usa `/games`. `JUGAR COMO INVITADO` también respeta `next`.
- **`/auth` con sesión** redirige a `next` o, si no hay, a `/games`.
- **`proxy.ts`** en la raíz: refresca la sesión de Supabase en cada request (cookies) y aplica la redirección de `/auth` con sesión.
- **Contraseña**: mínimo 8 caracteres, con al menos una minúscula, una mayúscula, un dígito y un símbolo (los mismos conjuntos ASCII que Supabase). Se valida en el formulario y en la Server Action, y el dashboard tiene el mismo mínimo y la regla "Lowercase, uppercase letters, digits and symbols". _(Cambio del 2026-12-07, checklist de seguridad; antes era sin reglas de composición.)_
- **Emails de auth** (confirmación y recuperación) enviados por el **SMTP de Resend** configurado en Supabase. Plantillas en español con el enlace a `/auth/confirm`.
- **Puntuaciones con `user_id`**: columna nueva `scores.user_id` (nullable, `ON DELETE SET NULL`). `saveScore` la completa si hay sesión. Las 3 iniciales se piden **igual que hoy**, sin prellenado. El leaderboard, el Salón de la Fama y las vistas no cambian.
- **Mensajes de error fijos en español**: nunca se muestra un error crudo de Supabase, igual que en `saveScore`.
- **Configuración manual del dashboard**: proveedores, URLs, SMTP, plantillas y mínimo de contraseña. Se documenta paso a paso en `references/supabase-auth-setup.md`; la hace el usuario.

**Out of scope (for future specs):**

- Página de perfil, editar el alias, cambiar el email y borrar la cuenta desde la UI.
- Mostrar el alias en el leaderboard o en el Salón de la Fama, "mejor puntuación por usuario" e historial de puntuaciones propias.
- Prellenar las iniciales con el alias.
- Rutas protegidas: jugar, ver rankings y todo lo demás sigue público.
- Otros proveedores OAuth (Discord, Apple…), magic link, MFA y CAPTCHA.
- Pantalla "Elegí tu alias" tras el primer login OAuth.
- Vincular las puntuaciones anónimas anteriores a una cuenta.
- El contador `CRÉDITOS · 03` del Nav (sigue decorativo).
- Tests automatizados (no hay test runner).

## Data model

### `public.profiles` (migración nueva)

```sql
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  alias      text not null unique check (alias ~ '^[a-z0-9_]{3,16}$'),
  created_at timestamptz not null default now()
);
```

- **RLS:** activado. Una sola política: `select` para `authenticated` con `id = (select auth.uid())`. Cada usuario lee solo su perfil (el Nav lo necesita).
- **Privilegios:** `revoke all` a `anon`/`authenticated`, y `grant select` a `authenticated`. Nadie inserta ni actualiza desde el cliente: solo el trigger.
- **Trigger `on_auth_user_created`** (`after insert on auth.users`) → función `public.handle_new_user()`, con `security definer` y `set search_path = ''`. Calcula el alias así:
  1. Toma el candidato `raw_user_meta_data->>'alias'` (registro con contraseña). Si no viene, usa `user_name` (GitHub), luego `preferred_username` y por último la parte local del email.
  2. Lo normaliza: minúsculas, todo lo que no sea `[a-z0-9_]` → `_`, recorta a 12 caracteres. Si queda con menos de 3 caracteres, usa `jugador`.
  3. Si el alias ya existe, prueba `<base>_2`, `<base>_3`, … hasta encontrar uno libre (máximo 16 caracteres en total).
  4. Inserta `(id, alias)` en `profiles`.
- **Función `public.is_alias_available(p_alias text) returns boolean`** (`security definer`, `set search_path = ''`, `stable`): devuelve `true` si `p_alias` cumple la regex y no existe. `grant execute` a `anon` y `authenticated`. La usa `signUp` antes de registrar para mostrar `ESE ALIAS YA ESTÁ EN USO`.

### `public.scores` (migración nueva)

```sql
alter table public.scores
  add column user_id uuid null references auth.users (id) on delete set null;
create index scores_user_idx on public.scores (user_id) where user_id is not null;
```

- **Política de inserción** reemplazada, con la misma condición de `accepts_scores` más la del usuario:
  `with check (exists (… accepts_scores) and (user_id is null or user_id = (select auth.uid())))`.
- **Privilegios de columna:**
  - `grant insert (user_id) on public.scores to authenticated`. `anon` no puede fijarla.
  - `select` sobre `scores` pasa a ser por columnas: `(id, game_id, initials, score, created_at)`, **sin `user_id`**, para no exponer quién hizo cada puntuación. `leaderboard` y `game_stats` no usan `user_id` y siguen funcionando igual.
- `lib/supabase/database.types.ts` se regenera con `npm run db:types` tras cada migración.

### Constantes y validación (`lib/auth.ts`, nuevo)

```ts
export const ALIAS_RE = /^[a-z0-9_]{3,16}$/;
export const PASSWORD_MIN = 8;
export const DEFAULT_NEXT = "/games";
export type OAuthProvider = "google" | "github";
export function safeNext(next: unknown): string; // ruta interna válida o DEFAULT_NEXT
export const AUTH_ERRORS = { … } as const;        // mensajes fijos, ver tabla
export type AuthResult = { ok: true; notice?: string } | { ok: false; error: string; field?: "alias" | "email" | "password" };
```

### Mensajes fijos (`AUTH_ERRORS` y avisos)

| Caso                                                                            | Mensaje                                                          |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Alias que no cumple la regex                                                    | `ALIAS: 3 A 16 CARACTERES, MINÚSCULAS, NÚMEROS O _`              |
| Alias ocupado                                                                   | `ESE ALIAS YA ESTÁ EN USO`                                       |
| Email inválido                                                                  | `EMAIL INVÁLIDO`                                                 |
| Contraseña corta                                                                | `LA CONTRASEÑA DEBE TENER AL MENOS 8 CARACTERES`                 |
| Contraseña sin mayúscula, minúscula, número o símbolo (también `weak_password`) | `LA CONTRASEÑA NECESITA MAYÚSCULA, MINÚSCULA, NÚMERO Y SÍMBOLO`  |
| `invalid_credentials`                                                           | `EMAIL O CONTRASEÑA INCORRECTOS`                                 |
| `email_not_confirmed`                                                           | `CONFIRMA TU EMAIL ANTES DE ENTRAR`                              |
| `over_email_send_rate_limit`, `over_request_rate_limit`                         | `DEMASIADOS INTENTOS. ESPERA UN MINUTO`                          |
| Enlace de confirmación/recuperación inválido o vencido                          | `EL ENLACE NO ES VÁLIDO O YA VENCIÓ`                             |
| OAuth cancelado o fallido                                                       | `NO SE PUDO ENTRAR CON GOOGLE/GITHUB`                            |
| Cualquier otro error                                                            | `NO SE PUDO CONECTAR. INTÉNTALO DE NUEVO`                        |
| Aviso tras registrarse (también si el email ya existía)                         | `REVISA TU CORREO: TE ENVIAMOS UN ENLACE PARA ACTIVAR LA CUENTA` |
| Aviso tras pedir la recuperación (exista o no el email)                         | `SI EL EMAIL ESTÁ REGISTRADO, TE ENVIAMOS UN ENLACE`             |
| Aviso tras fijar la nueva contraseña                                            | `CONTRASEÑA ACTUALIZADA`                                         |

Los errores de `verifyOtp` y `exchangeCodeForSession` llegan a `/auth` como `?error=link` o `?error=oauth` y el formulario los muestra con el mensaje de la tabla.

### Variables de entorno

- `SITE_URL` (nueva, solo servidor, p. ej. `http://localhost:3000`): base para `emailRedirectTo`, `redirectTo` de OAuth y de recuperación. Se agrega a `.env.example` con comentario. Si falta, las acciones que la necesitan devuelven el error genérico y registran el motivo en `console.error`.

## Rutas y archivos

```
proxy.ts                              nuevo — llama a updateSession; matcher excluye _next/static, _next/image, favicon e imágenes
lib/supabase/proxy.ts                 nuevo — updateSession(request): cliente SSR sobre request/response, getClaims(), redirección de /auth con sesión
lib/supabase/server.ts                solo actualiza el comentario de setAll (el proxy ya existe)
lib/auth.ts                           nuevo — constantes, safeNext, AUTH_ERRORS, mapeo de códigos de error
lib/session.ts                        nuevo — "server-only"; getCurrentProfile(): { alias } | null (getClaims + select en profiles), sin 'use cache'
app/auth/actions.ts                   nuevo — signIn, signUp, signInWithOAuth, requestPasswordReset, updatePassword, signOut
app/auth/page.tsx                     AuthForm dentro de <Suspense> (lee ?next, ?error y ?mode con useSearchParams)
app/auth/confirm/route.ts             nuevo — GET: verifyOtp({ token_hash, type }) → redirect a next (recovery → /auth/reset)
app/auth/callback/route.ts            nuevo — GET: exchangeCodeForSession(code) → redirect a next; error → /auth?error=oauth
app/auth/reset/page.tsx               nuevo — sin sesión: mensaje + link a /auth?mode=forgot; con sesión: ResetPasswordForm
components/AuthForm.tsx               vistas in / up / forgot / sent, useActionState, estados de carga y error
components/ResetPasswordForm.tsx      nuevo — nueva contraseña + repetir, updatePassword
components/Nav.tsx                    Nav pasa a Server Component async (getCurrentProfile) → NavClient (usePathname) → NavView({ pathname, alias })
app/games/[id]/play/actions.ts        saveScore agrega user_id si hay sesión
supabase/migrations/<ts>_auth_profiles.sql       nuevo
supabase/migrations/<ts>_scores_user_id.sql      nuevo
lib/supabase/database.types.ts        regenerado
references/supabase-auth-setup.md     nuevo — checklist del dashboard
.env.example                          + SITE_URL
CLAUDE.md                             auth deja de ser "visual only"
```

### Comportamiento por pantalla

- **`/auth`, tab `INICIAR SESIÓN`:** email + contraseña + `ENTRAR AL VAULT`, link `¿OLVIDASTE TU CONTRASEÑA?`, `JUGAR COMO INVITADO`, divisor y botones `◆ GOOGLE` / `▣ GITHUB`.
- **`/auth`, tab `CREAR CUENTA`:** `Usuario` (alias, placeholder `px_kai`) + email + contraseña + `CREAR Y JUGAR`. Al terminar se pasa a la vista `sent` con el aviso `REVISA TU CORREO` y el botón `VOLVER A INICIAR SESIÓN`.
- **Vista `forgot`** (`?mode=forgot` o el link): email + `ENVIAR ENLACE` + `VOLVER`. Al terminar, vista `sent` con el aviso de recuperación.
- **Mientras se envía:** el botón principal queda `disabled` con el texto `CONECTANDO…`, y los demás botones también quedan deshabilitados.
- **Con error:** mensaje en `--neon-magenta` sobre el botón, con `role="alert"`; el campo afectado recibe `aria-invalid`. Los valores escritos se conservan, salvo la contraseña.
- **`/auth/reset`:** `Nueva contraseña` + `Repetir contraseña` + `GUARDAR CONTRASEÑA`. Si no coinciden: `LAS CONTRASEÑAS NO COINCIDEN`. Al terminar, redirige a `/games` con la sesión activa.
- **Nav con sesión:** el alias se trunca con `…` si no entra, junto al botón `SALIR` (`btn ghost`). `SALIR` cierra la sesión y recarga la ruta actual sin sesión.
- **Fallback del Nav** (Suspense en `app/layout.tsx`): `NavView` con `pathname={null}` y `alias={null}`.

## Implementation plan

1. **Configuración manual del dashboard.** Escribir `references/supabase-auth-setup.md` con el checklist:
   - URL Configuration: Site URL y Redirect URLs (`http://localhost:3000/**` y el dominio de producción).
   - Email provider: `Confirm email` activado y contraseña mínima de 8.
   - SMTP de Resend: `smtp.resend.com`, puerto 465, usuario `resend`, la API key como contraseña y un remitente en un dominio verificado.
   - Plantillas `Confirm signup` y `Reset password` en español: `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email` y `…&type=recovery`.
   - Apps OAuth de Google y GitHub con callback `https://vhppaupcvsmnxayomhxg.supabase.co/auth/v1/callback`, y sus credenciales cargadas en Supabase.

   Agregar `SITE_URL` a `.env.example`. El usuario completa la configuración. La app no cambia.

2. **Migración `auth_profiles`:** tabla `profiles`, RLS, privilegios, `handle_new_user` + trigger, `is_alias_available`. Aplicarla y correr `npm run db:types`. Verificar con SQL que crear un usuario de prueba genera su perfil, y después borrarlo.
3. **Migración `scores_user_id`:** columna, índice, política de inserción nueva y privilegios por columna. Aplicarla y correr `npm run db:types`. Verificar que `/games/rocas`, el Salón de la Fama y guardar una puntuación anónima siguen funcionando, y que ningún código lee `scores.user_id` ni hace `select *` sobre `scores`.
4. **`lib/auth.ts`:** constantes, `safeNext`, `AUTH_ERRORS` y el mapeo de códigos de error de Supabase a mensajes. Sin uso todavía.
5. **Sesión en el servidor:** crear `lib/supabase/proxy.ts` y `proxy.ts` con el refresco de sesión y la redirección de `/auth` con sesión, y actualizar el comentario de `lib/supabase/server.ts`. Sin usuarios todavía, todo se ve igual. Comprobar que `npm run build` pasa.
6. **Nav con sesión:** crear `lib/session.ts` y dividir `Nav` en Server Component → `NavClient` → `NavView({ pathname, alias })`. Agregar `signOut` en `app/auth/actions.ts`, el botón `SALIR` y `?next=` en los links `Iniciar Sesión`. Sin sesión, el Nav se ve igual que hoy.
7. **Login con contraseña:** acción `signIn`. `AuthForm` pasa a `useActionState` en el tab `INICIAR SESIÓN` (sin el campo `Usuario`), con los estados de carga y error. `app/auth/page.tsx` envuelve el formulario en `Suspense`. Probar con un usuario creado desde el dashboard.
8. **Registro + confirmación:** acción `signUp` (valida, llama a `is_alias_available`, `signUp` con `options.data.alias` y `emailRedirectTo = SITE_URL/auth/confirm?next=…`). Agregar la vista `sent` y `app/auth/confirm/route.ts`. Probar el ciclo completo con un email real.
9. **OAuth:** acción `signInWithOAuth(provider, next)`, que hace `redirect` a la URL del proveedor, y `app/auth/callback/route.ts`. Conectar los botones GOOGLE/GITHUB. Probar los dos proveedores, el alias autogenerado y la cancelación (`?error=oauth`).
10. **Recuperación de contraseña:** acciones `requestPasswordReset` (`redirectTo = SITE_URL/auth/confirm?next=/auth/reset`) y `updatePassword`. Agregar la vista `forgot` en `AuthForm`, `app/auth/reset/page.tsx` y `components/ResetPasswordForm.tsx`.
11. **Puntuaciones con `user_id`:** en `saveScore`, si hay sesión (`getClaims` del cliente de `server.ts`), insertar con ese cliente y `user_id`; si no, seguir con `createPublicClient()` como hoy. Validaciones, mensajes y `updateTag` sin cambios.
12. **Docs:** actualizar `CLAUDE.md`. Auth deja de ser "visual only" y se describen `proxy.ts`, `lib/session.ts`, `profiles` y `scores.user_id`.

Cada paso pasa por `npm run lint`, y la UI se verifica en el navegador (capturas de Playwright en `.playwright/screenshots/`).

## Acceptance criteria

- [ ] Registrarse con alias `test_px`, un email real y una contraseña de 8 caracteres muestra `REVISA TU CORREO` y no crea sesión.
- [ ] El email de confirmación llega desde el remitente de Resend, en español. Su enlace abre `/auth/confirm`, crea la sesión y redirige a `next` (o a `/games`).
- [ ] Tras confirmar, `profiles` tiene una fila con `alias = 'test_px'` para ese usuario.
- [ ] Registrarse con un alias ya usado muestra `ESE ALIAS YA ESTÁ EN USO` y no envía email.
- [ ] Registrarse con una contraseña de 7 caracteres muestra `LA CONTRASEÑA DEBE TENER AL MENOS 8 CARACTERES` sin llamar a Supabase.
- [ ] Registrarse con `abcdefgh1` (sin mayúscula ni símbolo) muestra `LA CONTRASEÑA NECESITA MAYÚSCULA, MINÚSCULA, NÚMERO Y SÍMBOLO` sin llamar a Supabase.
- [ ] Entrar con la contraseña incorrecta muestra `EMAIL O CONTRASEÑA INCORRECTOS`; con la correcta, el Nav muestra el alias y `SALIR`.
- [ ] Entrar con un usuario sin confirmar muestra `CONFIRMA TU EMAIL ANTES DE ENTRAR`.
- [ ] Los botones `◆ GOOGLE` y `▣ GITHUB` completan el login y vuelven a `next`. El usuario nuevo recibe un alias autogenerado que cumple `^[a-z0-9_]{3,16}$`.
- [ ] Cancelar en la pantalla del proveedor vuelve a `/auth` con `NO SE PUDO ENTRAR CON GOOGLE/GITHUB`.
- [ ] `¿OLVIDASTE TU CONTRASEÑA?` → email → enlace → `/auth/reset` permite fijar una nueva contraseña, y con ella se puede entrar.
- [ ] `/auth/reset` sin sesión muestra el mensaje con el link a `/auth?mode=forgot` y no el formulario.
- [ ] Un enlace de confirmación o de recuperación ya usado lleva a `/auth` con `EL ENLACE NO ES VÁLIDO O YA VENCIÓ`.
- [ ] `SALIR` cierra la sesión: el Nav vuelve a mostrar `Iniciar Sesión` y recargar no la restaura.
- [ ] Abrir `/auth` con sesión redirige a `/games`. Abrir `/auth?next=/games/rocas` con sesión redirige a `/games/rocas`.
- [ ] `Iniciar Sesión` desde `/games/tetris` y luego un login correcto vuelve a `/games/tetris`.
- [ ] `/auth?next=https://evil.example` y `/auth?next=//evil.example` redirigen a `/games` tras el login.
- [ ] Con sesión, guardar una puntuación en ROCAS crea la fila con el `user_id` del usuario y las iniciales escritas a mano; sin sesión, `user_id` queda `null`.
- [ ] Un `insert` directo con la clave publicable y un `user_id` ajeno es rechazado por RLS.
- [ ] `select user_id from scores` con la clave publicable falla por permisos; `/games/[id]` y `/hall-of-fame` muestran lo mismo que antes.
- [ ] Ningún mensaje visible contiene texto crudo de Supabase/Postgres.
- [ ] La sesión sigue activa tras pasar más de una hora navegando (el refresco del proxy funciona).
- [ ] El Nav con sesión se ve bien en 360 px de ancho (panel móvil con alias y `SALIR`), sin desborde horizontal.
- [ ] `npm run lint` y `npm run build` pasan sin errores.

## Decisions

- **Yes:** email + contraseña **y** OAuth con Google y GitHub en esta misma spec. Fue una elección explícita del usuario, aun sabiendo que duplica el alcance. Para contenerlo, el plan va flujo por flujo.
- **No:** magic link. Cambia el diseño del template y cada login depende de un email.
- **Yes:** alias en `public.profiles` creado por trigger. Login solo con email, porque resolver alias → email abriría la enumeración de cuentas.
- **Yes:** alias autogenerado para OAuth, con sufijo numérico si choca. Sin pantallas extra; editarlo queda para la spec de perfil.
- **No:** pantalla "Elegí tu alias". Agrega un estado de "perfil incompleto" y lógica en el proxy.
- **Yes:** `is_alias_available` como `security definer`. Da el error `ESE ALIAS YA ESTÁ EN USO` antes de enviar el email. Los alias no son secretos.
- **Yes:** el trigger nunca falla por un alias repetido; agrega un sufijo. Si dos registros compiten por el mismo alias, gana uno y el otro recibe `<alias>_2` en lugar de quedarse sin cuenta.
- **Yes:** confirmación de email obligatoria. Evita cuentas con emails ajenos.
- **Yes:** SMTP de Resend en el dashboard. El SMTP por defecto de Supabase permite muy pocos envíos por hora y solo a miembros del proyecto. Resend ya se usa en el formulario de contacto.
- **Yes:** registro y recuperación responden igual exista o no el email (comportamiento de Supabase con confirmación activa). Así no se pueden enumerar cuentas.
- **Yes:** `user_id` opcional en `scores` con `ON DELETE SET NULL`. Al borrar una cuenta, sus puntuaciones quedan anónimas y el leaderboard no cambia.
- **Yes:** las iniciales se piden igual que hoy, sin prellenado. Fue la elección del usuario.
- **No:** mostrar el alias en el leaderboard. Cambiaría la vista, `Leaderboard`/`HallOfFame` y la regla de 3 caracteres; va en otra spec.
- **Yes:** `select` por columnas en `scores`, sin `user_id`. Que la columna exista no debe exponer qué cuenta hizo cada puntuación.
- **Yes:** con sesión, `saveScore` inserta con el cliente de `server.ts` para que RLS compruebe `user_id = auth.uid()`; sin sesión, sigue con `createPublicClient()`. El `user_id` nunca llega desde el navegador.
- **Yes:** `proxy.ts` con `getClaims()` para refrescar la sesión. Es el patrón de `@supabase/ssr` y lo que SPEC 04 reservó. La redirección de `/auth` es un chequeo optimista; los datos los protege RLS.
- **No:** rutas protegidas. Todo sigue público, como pidió el usuario; la sesión solo agrega identidad.
- **Yes:** `next` validado (empieza con `/` y no con `//`). Evita las redirecciones abiertas.
- **Yes:** `SITE_URL` como variable solo de servidor. Es más confiable que derivar el origen de los headers detrás de un proxy, y coincide con la lista de Redirect URLs del dashboard.
- **Yes:** contraseña mínima de 8 con minúscula, mayúscula, dígito y símbolo. Al principio se eligió sin reglas de composición; el usuario la endureció el 2026-12-07 al aplicar la checklist de seguridad.
- **Yes:** `Nav` pasa a Server Component que lee el perfil y delega en un cliente. `getCurrentProfile` no usa `'use cache'` porque depende de las cookies; el `Suspense` de `app/layout.tsx` ya existe.
- **No:** prellenar las iniciales, perfil, borrar cuenta, más proveedores, MFA y CAPTCHA. Cada uno va en su propia spec.

## Risks

| Risk                                                                                                                       | Mitigation                                                                                                                                     |
| -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| La configuración manual del dashboard (OAuth, SMTP, plantillas, URLs) queda incompleta o distinta entre local y producción | Checklist en `references/supabase-auth-setup.md`. Los pasos 8–10 no se dan por terminados sin probar el flujo real.                            |
| Resend exige un dominio verificado; con el remitente sandbox solo llegan correos al dueño de la cuenta                     | Documentado en el checklist. Hasta verificar el dominio, el registro solo se puede probar con el email de la cuenta de Resend.                 |
| Un email registrado con contraseña entra luego con Google con el mismo email                                               | Supabase vincula identidades con el mismo email verificado al mismo usuario, así que no se crea un segundo perfil. Se verifica en el paso 9.   |
| Durante el fallback de `Suspense` un usuario con sesión ve `Iniciar Sesión` un instante                                    | Aceptado: el fallback ya existe por `cacheComponents` y dura solo el streaming inicial.                                                        |
| El `select` por columnas en `scores` rompe una consulta que use `select *`                                                 | El paso 3 revisa `lib/scores.ts`, `lib/catalog.ts` y las vistas antes de aplicar la migración.                                                 |
| El proxy agrega latencia a cada request                                                                                    | El `matcher` excluye estáticos e imágenes, y `getClaims()` valida el JWT localmente si el proyecto usa claves asimétricas.                     |
| Un bug en `handle_new_user` bloquea todos los registros (el `insert` en `auth.users` falla)                                | El trigger nunca lanza error por el alias (sufijo, y `jugador` como base de respaldo). Se prueba con SQL en el paso 2 antes de conectar la UI. |
| Límites de envío de emails de Supabase Auth (rate limit)                                                                   | Mensaje `DEMASIADOS INTENTOS. ESPERA UN MINUTO`. El límite se ajusta en el dashboard al configurar el SMTP.                                    |

## What is **not** in this spec

- Página de perfil, edición de alias o email y borrado de cuenta.
- Alias en el leaderboard o el Salón de la Fama, mejor puntuación por usuario e historial propio.
- Prellenar las iniciales con el alias.
- Rutas que exijan sesión.
- Otros proveedores OAuth, magic link, MFA y CAPTCHA.
- Pantalla "Elegí tu alias" tras OAuth.
- Reclamar puntuaciones anónimas anteriores.
- El contador `CRÉDITOS · 03`.

Cada uno de esos, si llega, va en su propia spec.
