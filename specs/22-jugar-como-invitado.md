# SPEC 22 — Jugar como invitado

> **Status:** Implemented
> **Depends on:** SPEC 18
> **Date:** 2026-12-10
> **Objective:** Permitir que cualquier visitante juegue los juegos del Vault sin iniciar sesión, reservando el guardado de puntuaciones (y el ranking) para quienes tienen cuenta.

## Por qué existe esta spec

SPEC 18 terminó protegiendo `/games/*/play` desde el proxy: sin sesión, `▶ JUGAR AHORA` redirige a `/auth?next=…`. Por eso el commit `4536873` quitó el botón `JUGAR COMO INVITADO` y la pregunta del FAQ que decía que se podía jugar sin cuenta. Exigir cuenta antes de probar un juego es mucha fricción para un arcade.

Esta spec separa **jugar** (público) de **guardar la puntuación** (solo con cuenta). El ranking sigue siendo solo de cuentas. Como los invitados van a llegar al reproductor, la barrera para escribir en `scores` tiene que estar en la base de datos y no solo en la Server Action: hoy la RLS todavía deja insertar a `anon` con `user_id` nulo usando la publishable key.

## Scope

**In:**

- Quitar `"/games/*/play"` de `PROTECTED_ROUTES` en `lib/route-access.ts`: sin sesión, `/games/<id>/play` abre el juego directamente, sin pasar por `/auth`. El mecanismo de rutas protegidas se mantiene (lista vacía).
- La página `app/games/[id]/play/page.tsx` sabe si hay sesión: un Server Component dentro de `Suspense` llama a `getCurrentProfile()` y pasa `signedIn` a `GamePlayer` (mismo patrón que el Nav).
- **Aviso de invitado** en la pantalla de inicio del `GamePlayer` (debajo de `PULSA … PARA EMPEZAR`): `JUGANDO COMO INVITADO — INICIA SESIÓN PARA GUARDAR TU PUNTUACIÓN`. No aparece en el HUD durante la partida.
- **Modal `FIN DEL JUEGO` del invitado:** muestra el puntaje final y el aviso `CREA UNA CUENTA PARA GUARDAR TU PUNTUACIÓN Y ENTRAR AL RANKING`. En lugar del campo de iniciales y `GUARDAR` muestra dos botones: `CREAR CUENTA` → `/auth?mode=signup&next=/games/<id>/play` e `INICIAR SESIÓN` → `/auth?next=/games/<id>/play`. `JUGAR DE NUEVO` y el link a `/games` siguen igual. La puntuación de esa partida no se conserva.
- `/auth?mode=signup` abre el tab `CREAR CUENTA` (`view = "up"`) en `components/AuthForm.tsx`. `mode=forgot` sigue igual; cualquier otro valor abre `INICIAR SESIÓN`.
- **Migración** que quita a `anon` la inserción en `scores`: la política de insert queda solo `to authenticated` y exige `user_id = auth.uid()`.
- `saveScore` no cambia de comportamiento (ya exige sesión); solo se actualiza su comentario, que hoy cita la regla del proxy.
- FAQ de la home (`lib/home.ts`): vuelve `¿NECESITO CREAR CUENTA?` con el texto `No. Puedes jugar como invitado. Para guardar tu puntuación y aparecer en el ranking, crea una cuenta.`
- `CLAUDE.md`: actualizar las líneas que dicen que jugar exige sesión y la descripción de `PROTECTED_ROUTES`/RLS de `scores`.

**Out of scope (for future specs):**

- Guardar la puntuación del invitado después de loguearse (retenerla en `sessionStorage` y ofrecerla al volver).
- Puntuaciones anónimas en el ranking.
- Volver a poner el botón `JUGAR COMO INVITADO` en `/auth` (el acceso es directo, no hace falta).
- Badge `INVITADO` permanente en el HUD.
- Cookie o "cuenta" de invitado, alias temporal, estadísticas o progreso del invitado.
- Cambios en `/hall-of-fame`, el leaderboard o las vistas `leaderboard`/`game_stats`.
- Borrar o migrar las puntuaciones anónimas viejas (`user_id` nulo) que ya existen.

## Modelo de datos

### Props de `GamePlayer`

```ts
// components/GamePlayer.tsx
type GamePlayerProps = {
  game: Game;
  /** true = con sesión, false = invitado, null = todavía no se sabe (fallback de Suspense). */
  signedIn: boolean | null;
};
```

- `signedIn === false` → aviso de invitado en la pantalla de inicio y modal de invitado al terminar.
- `signedIn === true` o `null` → comportamiento de hoy (campo de iniciales + `GUARDAR`). Si con `null` se intenta guardar sin sesión, `saveScore` responde `INICIA SESIÓN PARA GUARDAR TU PUNTUACIÓN`, como hoy.

### Migración `supabase/migrations/<UTC>_scores_insert_authenticated_only.sql`

```sql
-- SPEC 22: los invitados juegan, pero solo las cuentas escriben en el ranking.
drop policy if exists "scores: inserción en juegos que aceptan puntuaciones" on public.scores;

create policy "scores: inserción en juegos que aceptan puntuaciones"
  on public.scores for insert
  to authenticated
  with check (
    exists (select 1 from public.games g where g.id = game_id and g.accepts_scores)
    and user_id = (select auth.uid())
  );

revoke insert on public.scores from anon;
```

- La lectura por columnas (sin `user_id`) para `anon` y `authenticated` no cambia.
- `authenticated` conserva `insert (game_id, initials, score, user_id)`.
- Las filas existentes con `user_id` nulo se quedan; el `on delete set null` de `user_id` sigue funcionando porque no pasa por la política de insert.

### Sin otros datos nuevos

No hay tablas, columnas ni almacenamiento en el navegador nuevos.

## Implementation plan

1. **`mode=signup` en `/auth`:** en `components/AuthForm.tsx`, `mode === "signup"` inicia en `view = "up"`; actualizar el comentario de la prop `mode`. Manual: `/auth?mode=signup` abre `CREAR CUENTA`; `/auth` y `/auth?mode=forgot` siguen igual.
2. **`signedIn` en `GamePlayer`:** agregar la prop `signedIn: boolean | null` (sin cambiar la UI todavía). En `app/games/[id]/play/page.tsx`, envolver un Server Component nuevo (en el mismo archivo) que llama a `getCurrentProfile()` en `<Suspense fallback={<GamePlayer game={game} signedIn={null} />}>`. Comprobar que `npm run build` pasa y que las 8 páginas de play siguen generándose.
3. **Aviso en la pantalla de inicio:** con `signedIn === false`, mostrar la línea de invitado debajo de `PULSA … PARA EMPEZAR`. Todavía no es visible sin sesión (el proxy sigue redirigiendo); se prueba con sesión que no aparece.
4. **Modal de invitado:** con `signedIn === false`, reemplazar el campo de iniciales y `GUARDAR` por el aviso y los botones `CREAR CUENTA` / `INICIAR SESIÓN` con `next` al juego actual. `JUGAR DE NUEVO` y el link a `/games` se mantienen.
5. **Abrir el juego a invitados:** dejar `PROTECTED_ROUTES` vacío en `lib/route-access.ts` (con un comentario que explique por qué jugar es público) y actualizar el comentario de `saveScore`. Manual: sin sesión, `▶ JUGAR AHORA` abre el juego, se ve el aviso y, al terminar, el modal de invitado.
6. **Migración de RLS:** escribir la migración, aplicarla a dev con `mcp__supabase__apply_migration`, igualar el nombre del archivo con `mcp__supabase__list_migrations`, correr `npm run db:types` y `mcp__supabase__get_advisors` (security).
7. **FAQ y documentación:** restaurar la pregunta en `lib/home.ts` con el texto nuevo y actualizar `CLAUDE.md` (sesión para jugar, `PROTECTED_ROUTES`, RLS de `scores`).

Cada paso pasa por `npm run lint` y la UI se verifica en el navegador (capturas de Playwright en `.playwright/screenshots/`).

## Acceptance criteria

- [ ] Sin sesión, abrir `/games/snake/play` muestra el juego (no redirige a `/auth`).
- [ ] Sin sesión, `▶ JUGAR AHORA` en `/games/rocas` abre `/games/rocas/play`.
- [ ] Sin sesión, la pantalla de inicio muestra `JUGANDO COMO INVITADO — INICIA SESIÓN PARA GUARDAR TU PUNTUACIÓN`; con sesión no aparece.
- [ ] Durante la partida, el HUD no muestra ningún aviso nuevo, con o sin sesión.
- [ ] Sin sesión, el modal `FIN DEL JUEGO` muestra el puntaje, el aviso de cuenta y los botones `CREAR CUENTA` e `INICIAR SESIÓN`, sin campo de iniciales ni `GUARDAR`.
- [ ] `CREAR CUENTA` del modal abre `/auth` en el tab `CREAR CUENTA` con `next=/games/<id>/play`.
- [ ] `INICIAR SESIÓN` del modal, seguido de un login correcto, vuelve a `/games/<id>/play`, y la siguiente partida muestra el campo de iniciales y guarda.
- [ ] Con sesión, guardar una puntuación funciona igual que antes (fila con el `user_id` del usuario).
- [ ] Un `insert` en `scores` con la publishable key y sin sesión (desde la consola del navegador con `lib/supabase/client.ts`) es rechazado por la base de datos.
- [ ] Un `insert` con sesión y `user_id` nulo, o con el `user_id` de otro usuario, es rechazado por la base de datos.
- [ ] El leaderboard de `/games/<id>` y `/hall-of-fame` siguen mostrando las puntuaciones existentes, incluidas las viejas con `user_id` nulo.
- [ ] `/auth?mode=forgot` sigue abriendo la recuperación y `/auth` con sesión sigue redirigiendo a `next` o a `/games`.
- [ ] El FAQ de la home muestra `¿NECESITO CREAR CUENTA?` con el texto nuevo.
- [ ] Los 8 juegos se pueden jugar sin sesión hasta el game over, en escritorio y en 360 px de ancho (aviso y modal sin desborde horizontal).
- [ ] `npm run lint` y `npm run build` pasan, y `mcp__supabase__get_advisors` (security) no muestra warnings nuevos.

## Decisions

- **Yes:** el invitado no guarda puntuación; el modal lo invita a crear cuenta. El ranking sigue siendo solo de cuentas y no hace falta rate limit nuevo en `saveScore`.
- **No:** puntuaciones anónimas (`user_id` nulo). Vuelve el spam de puntajes que SPEC 18 cerró.
- **No:** retener la puntuación y guardarla tras el login. El score viene del navegador y conservarlo entre páginas agrega estado y casos borde; queda para otra spec si se pide.
- **Yes:** acceso directo, quitando la ruta de `PROTECTED_ROUTES`. Es la menor fricción posible, que es el objetivo de jugar como invitado.
- **No:** volver a poner `JUGAR COMO INVITADO` en `/auth` con una cookie de invitado. Agrega un clic y un estado que el proxy tendría que leer, sin beneficio si el acceso ya es directo.
- **Yes:** `PROTECTED_ROUTES` queda vacío pero se conserva. Futuras páginas (perfil, dashboard de donantes) lo van a usar.
- **Yes:** aviso solo en la pantalla de inicio y en el game over. No ensucia el HUD durante la partida.
- **No:** badge `INVITADO` permanente en el HUD. El HUD ya muestra `INVITADO` en `Jugador` mientras no hay iniciales.
- **Yes:** sesión leída en el servidor (`getCurrentProfile()` en `Suspense`), igual que el Nav. Una sola fuente de verdad y el shell estático de la página se mantiene.
- **No:** detectar la sesión en el cliente con `lib/supabase/client.ts`. Suma el cliente de Supabase al bundle del reproductor y duplica la lógica de sesión.
- **Yes:** con `signedIn === null` (fallback) se muestra el comportamiento con cuenta. `saveScore` sigue siendo el chequeo real, así que un invitado nunca guarda aunque vea el formulario por un instante.
- **Yes:** cerrar la inserción de `anon` en la RLS dentro de esta spec. Con invitados en el reproductor, la barrera real tiene que estar en la base de datos.
- **Yes:** dos botones en el modal (`CREAR CUENTA` e `INICIAR SESIÓN`), con `mode=signup` nuevo en `/auth`. Quien no tiene cuenta llega directo al tab correcto.
- **Yes:** restaurar la pregunta del FAQ con texto ajustado. Ahora vuelve a ser cierto que se puede jugar sin cuenta.

## Risks

| Risk                                                                                                      | Mitigation                                                                                                                                                                                                                          |
| --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Al resolverse el `Suspense`, React reemplaza el `GamePlayer` del fallback y reinicia una partida empezada | El fallback solo dura el streaming inicial (milisegundos, como en el Nav). Verificar en el navegador que no se puede empezar a jugar antes de que se resuelva; si pasa, mover el `Suspense` para envolver solo el aviso y el modal. |
| Leer la sesión en la página de play rompe el prerender con `cacheComponents`                              | `getCurrentProfile()` ya usa `await connection()` y va dentro de `Suspense`. El paso 2 comprueba `npm run build` antes de tocar la UI.                                                                                              |
| Un cliente viejo o un script sigue insertando como `anon` después de la migración                         | La DB lo rechaza y `saveScore` ya devolvía el error de sesión. No hay flujo legítimo que dependa de insertar como `anon`.                                                                                                           |
| El invitado pierde una buena puntuación al ir a `/auth`                                                   | Aceptado en esta spec: el aviso de la pantalla de inicio lo avisa antes de jugar. Retenerla es una spec futura.                                                                                                                     |
| La migración se aplica en prod antes del código nuevo                                                     | Sin efecto visible: el código actual ya exige sesión para guardar. El orden de despliegue no importa.                                                                                                                               |

## What is **not** in this spec

- Guardar la puntuación del invitado después de loguearse.
- Puntuaciones anónimas en el ranking.
- Botón `JUGAR COMO INVITADO` en `/auth`, cookie o cuenta temporal de invitado.
- Badge permanente en el HUD.
- Cambios en el leaderboard, el Salón de la Fama o las puntuaciones viejas con `user_id` nulo.

Cada una de esas, si llega, va en su propia spec.
