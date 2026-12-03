# SPEC 06 — Catálogo en Supabase y leaderboard real

> **Status:** Implemented
> **Depends on:** SPEC 01, SPEC 04, SPEC 05
> **Date:** 2026-12-03
> **Objective:** Mover el catálogo de juegos a una tabla `games` de Supabase y reemplazar los rankings simulados por una tabla `scores` real, donde ROCAS guarda puntuaciones anónimas con iniciales desde una Server Action.

## Por qué existe esta spec

Hoy todo lo que se ve como "dato" es falso:

- El catálogo es un array hardcodeado en `lib/games.ts` (`GAMES`).
- `best` ("Mejor global") y `plays` ("Partidas") son números inventados.
- El `Leaderboard` de `/games/[id]` y el `HallOfFame` salen de `seededScores()`.
- `GUARDAR PUNTUACIÓN` en el modal de `GamePlayer` es solo visual.

SPEC 04 dejó Supabase instalado con el schema `public` vacío. SPEC 05 dejó ROCAS como primer juego real. Esta spec conecta ambas cosas: el catálogo y las puntuaciones pasan a vivir en Postgres, y ROCAS puede guardar puntuaciones de verdad.

No hay auth. Las puntuaciones son anónimas, estilo arcade: 3 iniciales y un número. Se acepta que alguien pueda enviar una puntuación inventada dentro del rango válido.

## Scope

**In:**

- Migración `supabase/migrations/<timestamp>_games_and_scores.sql` con:
  - Tabla `games` con los campos del catálogo, `accepts_scores` y `sort_order`.
  - Seed de los 8 juegos actuales con los mismos textos, covers y colores. Solo `rocas` tiene `accepts_scores = true`.
  - Tabla `scores` (`game_id`, `initials`, `score`, `created_at`) con `CHECK` de iniciales y rango.
  - Vista `leaderboard` con el rango calculado por juego.
  - Vista `game_stats` con mejor puntuación y cantidad de puntuaciones por juego.
  - RLS: lectura pública de todo; inserción anónima en `scores` solo para juegos con `accepts_scores`; ninguna otra escritura.
- Tipos regenerados con `npm run db:types`.
- `lib/supabase/public.ts`: cliente de servidor sin cookies, usable dentro de `'use cache'`.
- Capa de datos de servidor con `'use cache'`, `cacheTag` y `cacheLife`:
  - `lib/catalog.ts`: `getGames()`, `getGame(id)`.
  - `lib/scores.ts`: `getTopScores(gameId, limit)`, `getHallOfFameScores(limit)`.
- Server Action `saveScore` en `app/games/[id]/play/actions.ts`: valida, inserta e invalida los tags del juego.
- Todas las páginas leen el catálogo desde Supabase: `/`, `/games`, `/games/[id]`, `/games/[id]/play`, `/hall-of-fame`.
- `generateStaticParams` de `/games/[id]` y `/games/[id]/play` lee los ids desde `getGames()`.
- `Leaderboard` (top 10) y `HallOfFame` (top 12, las 8 pestañas) muestran puntuaciones reales.
- "Mejor global" pasa a ser la mejor puntuación real. "Partidas" se renombra a "Puntuaciones" y muestra la cantidad de puntuaciones guardadas.
- Estados vacíos:
  - `Leaderboard` sin filas: `SIN PUNTUACIONES TODAVÍA`.
  - `HallOfFame` sin filas: podio con `---` en los tres puestos y la tabla con `SIN PUNTUACIONES TODAVÍA`. Con 1 o 2 filas, los puestos que faltan muestran `---`.
  - "Mejor global" sin puntuaciones: `—`. "Puntuaciones": `0`.
- Modal de fin en `GamePlayer`:
  - Juegos con juego real (registro de SPEC 05): input de 3 caracteres `A-Z0-9` y `GUARDAR PUNTUACIÓN` conectado a `saveScore`.
  - Estados del botón: deshabilitado hasta tener 3 caracteres, `GUARDANDO…` mientras corre, error en rojo bajo el input si falla (el botón vuelve a estar disponible), `▸ PUNTUACIÓN GUARDADA_` si sale bien.
  - Juegos simulados: sin input ni botón. Muestra `MODO DEMO · ESTA PUNTUACIÓN NO SE GUARDA`.
- Eliminar de `lib/games.ts` el array `GAMES`, `PLAYERS`, `getGame` y `seededScores`. `lib/games.ts` queda solo con tipos y `CATS`.

**Out of scope (para specs futuras):**

- Autenticación y asociar puntuaciones a usuarios.
- Rate limiting, captcha, detección de trampas o validación de la partida en el servidor.
- Moderación o borrado de puntuaciones desde la app, y filtro de iniciales ofensivas.
- Panel de administración del catálogo. El catálogo solo cambia con migraciones.
- Contar partidas jugadas (se guarden o no).
- Ranking "mejor por iniciales" o rankings por período (diario, semanal).
- Paginación del ranking más allá del top 10 / top 12.
- Actualización en tiempo real (Realtime) de los rankings.
- Port de más juegos reales. Cuando lleguen, su spec pone `accepts_scores = true` con una migración.
- Corregir el texto de ROCAS que menciona OVNIs.
- Stack local de Supabase y `seed.sql`.
- Tests automatizados.

## Data model

```sql
-- supabase/migrations/<timestamp>_games_and_scores.sql (resumen)
create table public.games (
  id             text primary key check (id ~ '^[a-z0-9-]+$'),
  title          text not null,
  short          text not null,
  long           text not null,
  cat            text not null check (cat in ('ARCADE','PUZZLE','SHOOTER','VERSUS')),
  cover          text not null,          -- clase CSS: "cover-rocas"
  color          text not null check (color in ('cyan','magenta','yellow','green')),
  accepts_scores boolean not null default false,
  sort_order     smallint not null unique, -- orden actual de GAMES: 1..8
  created_at     timestamptz not null default now()
);

create table public.scores (
  id         bigint generated always as identity primary key,
  game_id    text not null references public.games(id) on delete cascade,
  initials   text not null check (initials ~ '^[A-Z0-9]{3}$'),
  score      integer not null check (score between 0 and 9999999),
  created_at timestamptz not null default now()
);
create index scores_game_rank_idx on public.scores (game_id, score desc, created_at asc);

-- rango por juego; empate: gana la más antigua
create view public.leaderboard with (security_invoker = true) as
  select s.id, s.game_id, s.initials, s.score, s.created_at,
         row_number() over (partition by s.game_id order by s.score desc, s.created_at asc, s.id asc) as rank
  from public.scores s;

create view public.game_stats with (security_invoker = true) as
  select g.id as game_id, max(s.score) as best, count(s.id)::int as score_count
  from public.games g left join public.scores s on s.game_id = g.id
  group by g.id;
```

RLS y permisos:

| Tabla    | `select`                | `insert`                                                                                          | `update` / `delete` |
| -------- | ----------------------- | ------------------------------------------------------------------------------------------------- | ------------------- |
| `games`  | `anon`, `authenticated` | nadie                                                                                             | nadie               |
| `scores` | `anon`, `authenticated` | `anon`, `authenticated`, con `exists (select 1 from games where id = game_id and accepts_scores)` | nadie               |

- Se revoca `insert` en `scores` y se concede solo sobre las columnas `(game_id, initials, score)`. El cliente no puede fijar `id` ni `created_at`.

```ts
// lib/games.ts — queda solo con tipos y CATS
export interface Game {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: GameCategory;
  cover: string;
  color: GameColor;
  acceptsScores: boolean;
  best: number | null; // de game_stats; null si no hay puntuaciones
  scoreCount: number; // de game_stats
}

export interface ScoreRow {
  rank: number;
  name: string; // initials
  score: number;
  date: string; // "DD/MM/YYYY", formateado en UTC en el servidor
}
```

```ts
// lib/supabase/public.ts — "server-only"; createClient de supabase-js con la clave publicable, sin cookies ni sesión
export function createPublicClient(): SupabaseClient<Database>;

// lib/catalog.ts — "server-only"
export async function getGames(): Promise<Game[]>; // 'use cache'; cacheTag("games", "scores"); ordenado por sort_order
export async function getGame(id: string): Promise<Game | null>; // 'use cache'; cacheTag("games", `scores:${id}`)

// lib/scores.ts — "server-only"
export async function getTopScores(
  gameId: string,
  limit: number,
): Promise<ScoreRow[]>; // cacheTag(`scores:${gameId}`)
export async function getHallOfFameScores(
  limit: number,
): Promise<Record<string, ScoreRow[]>>; // cacheTag("scores"); una sola consulta a leaderboard con rank <= limit

// app/games/[id]/play/actions.ts — "use server"
export type SaveScoreResult = { ok: true } | { ok: false; error: string };
export async function saveScore(input: {
  gameId: string;
  initials: string;
  score: number;
}): Promise<SaveScoreResult>;
```

Convenciones:

- `saveScore` valida antes de insertar: `initials` cumple `^[A-Z0-9]{3}$`, `score` es entero entre 0 y 9.999.999, y el juego existe con `acceptsScores`. Si algo falla devuelve `{ ok: false, error }` y no lanza.
- Los mensajes de error para el jugador son fijos y en español: `INICIALES INVÁLIDAS`, `PUNTUACIÓN INVÁLIDA`, `ESTE JUEGO NO GUARDA PUNTUACIONES`, `NO SE PUDO GUARDAR. INTÉNTALO DE NUEVO`. Nunca se muestra el error crudo de Supabase.
- Tras un insert correcto, `saveScore` invalida `scores:${gameId}` y `scores` (API exacta según el paso 1: `updateTag` o `revalidateTag`).
- `cacheLife`: catálogo `"days"`; puntuaciones y stats `"minutes"`, como respaldo para inserciones hechas fuera de la Server Action.
- Las funciones con `'use cache'` usan `createPublicClient()`, nunca el `createClient()` de `server.ts`, porque `cookies()` no se puede leer dentro de un scope cacheado.
- `saveScore` inserta con `createPublicClient()`: no hay sesión que propagar.
- El mapeo snake_case → camelCase (`accepts_scores` → `acceptsScores`, `score_count` → `scoreCount`) se hace solo en `lib/catalog.ts` y `lib/scores.ts`.
- El input de iniciales convierte a mayúsculas y descarta todo lo que no sea `A-Z0-9`, con `maxLength` 3.
- `GamePlayer` decide si mostrar el guardado por `PLAYABLE_GAMES[game.id] && game.acceptsScores`.

## Estructura de archivos

```
supabase/migrations/<timestamp>_games_and_scores.sql (nuevo: tablas, seed, vistas, RLS, grants)
lib/supabase/database.types.ts     (regenerado)
lib/supabase/public.ts             (nuevo: cliente sin cookies)
lib/catalog.ts                     (nuevo: getGames, getGame)
lib/scores.ts                      (nuevo: getTopScores, getHallOfFameScores)
lib/games.ts                       (modificado: solo tipos y CATS)
lib/home.ts                        (modificado: el stat "JUEGOS" recibe el total en lugar de leer GAMES)
app/page.tsx                       (modificado: getGames())
app/games/page.tsx                 (modificado: getGames())
app/games/[id]/page.tsx            (modificado: getGame, getTopScores, stats reales, "Puntuaciones")
app/games/[id]/play/page.tsx       (modificado: getGame, generateStaticParams desde getGames)
app/games/[id]/play/actions.ts     (nuevo: saveScore)
app/hall-of-fame/page.tsx          (modificado: getGames + getHallOfFameScores)
components/Leaderboard.tsx         (modificado: estado vacío)
components/HallOfFame.tsx          (modificado: recibe scores por juego; estados vacíos y `---`)
components/GameCard.tsx            (modificado: best nullable → `—`)
components/GamePlayer.tsx          (modificado: guardado real, estados, modo demo)
app/globals.css                    (modificado solo si hace falta: estado vacío y error del modal)
```

`components/Library.tsx`, `components/MiniCard.tsx` y `components/games/*` solo cambian si el nuevo tipo `Game` lo exige.

## Implementation plan

1. Consultar `node_modules/next/dist/docs/` para confirmar en Next 16.4: `'use cache'`, `cacheTag`, `cacheLife`, `updateTag` vs `revalidateTag` desde una Server Action, y `generateStaticParams` con `cacheComponents`. Consultar con `search_docs` del MCP de Supabase las vistas con `security_invoker` y los grants por columna. `npm run build` pasa antes de empezar.
2. Crear la migración con tablas, seed de los 8 juegos (copiados de `GAMES`, sin `best` ni `plays`), índice, vistas, RLS y grants. Aplicarla con `npx supabase db push`. `npx supabase migration list --remote` la muestra aplicada. `get_advisors` (security) no reporta problemas nuevos.
3. Ejecutar `npm run db:types`. Crear `lib/supabase/public.ts`. `npm run build` pasa.
4. Crear `lib/catalog.ts` y `lib/scores.ts`. Cambiar los tipos de `lib/games.ts` (`Game` con `acceptsScores`, `best: number | null`, `scoreCount`) sin borrar todavía `GAMES` ni `seededScores`. `npm run build` pasa.
5. Migrar `/`, `/games`, `lib/home.ts` y `components/GameCard.tsx` a `getGames()`. Las cartas muestran `—` como mejor puntuación. `npm run build` pasa.
6. Migrar `/games/[id]` y `/games/[id]/play` a `getGame()`, con `generateStaticParams` desde `getGames()`. `/games/[id]` usa `getTopScores(id, 10)`, "Mejor global" real y "Puntuaciones". `Leaderboard` muestra el estado vacío. Un id inexistente sigue dando 404.
7. Migrar `/hall-of-fame` a `getHallOfFameScores(12)`. `HallOfFame` recibe las filas por juego, mantiene las 8 pestañas y muestra los estados vacíos y `---`.
8. Crear `saveScore` y conectarlo en `GamePlayer`: input de iniciales, estados del botón, error con reintento y modo demo para los simulados.
9. Eliminar de `lib/games.ts` el array `GAMES`, `PLAYERS`, `getGame` y `seededScores`. `git grep -n "seededScores\|GAMES\b" -- app components lib` no devuelve resultados. `npm run build` y `npm run lint` pasan.

## Acceptance criteria

- [ ] `npm run build` y `npm run lint` terminan sin errores con las variables de Supabase en `.env.local`.
- [ ] La migración está en `supabase/migrations/` y `npx supabase migration list --remote` la muestra aplicada.
- [ ] `select id, accepts_scores from games order by sort_order` devuelve los 8 juegos en el orden actual, con `accepts_scores = true` solo en `rocas`.
- [ ] `npm run db:types` no produce cambios en `git diff` al volver a ejecutarlo.
- [ ] `/`, `/games`, `/games/[id]` y `/hall-of-fame` muestran los mismos títulos, textos, covers y colores que antes de la spec.
- [ ] `/games/no-existe` y `/games/no-existe/play` muestran la página `GAME OVER · 404` con `<meta name="robots" content="noindex">`. El status HTTP es 200: con Cache Components el shell se envía antes de `notFound()` (ver Decisions).
- [ ] Con la tabla `scores` vacía: `/games/rocas` muestra `SIN PUNTUACIONES TODAVÍA`, "Mejor global" `—` y "Puntuaciones" `0`; las cartas de `/games` muestran `—`.
- [ ] Con la tabla `scores` vacía: el podio de `/hall-of-fame` muestra `---` en los tres puestos y la tabla `SIN PUNTUACIONES TODAVÍA`, en las 8 pestañas.
- [ ] En el modal de ROCAS, el input solo acepta 3 caracteres `A-Z0-9` y escribe en mayúsculas. `GUARDAR PUNTUACIÓN` está deshabilitado con menos de 3.
- [ ] Guardar en ROCAS muestra `GUARDANDO…` y luego `▸ PUNTUACIÓN GUARDADA_`.
- [ ] Tras guardar, sin recargar el servidor, `/games/rocas` muestra la puntuación en el leaderboard, "Mejor global" y "Puntuaciones" actualizados, y aparece en la pestaña ROCAS de `/hall-of-fame` en su rango.
- [ ] Dos puntuaciones iguales aparecen ordenadas por antigüedad: la más vieja tiene el rango menor.
- [ ] Unas mismas iniciales pueden aparecer varias veces en el ranking.
- [ ] Con 1 o 2 puntuaciones, el podio muestra esas filas y `---` en los puestos restantes.
- [ ] Con la red cortada en DevTools, guardar muestra un mensaje de error en rojo, la puntuación del modal no cambia y el botón vuelve a estar disponible. Al restaurar la red, reintentar guarda la puntuación.
- [ ] El modal de un juego simulado (p. ej. `/games/caida/play`) no tiene input ni botón de guardar y muestra `MODO DEMO · ESTA PUNTUACIÓN NO SE GUARDA`.
- [ ] Un insert directo con la clave publicable (p. ej. con `execute_sql` como rol `anon` o desde la consola del navegador) falla para `game_id = 'caida'`, para `initials = 'ab'`, para `score = -1` y para `score = 10000000`.
- [ ] Con la clave publicable, `update` y `delete` sobre `scores` y cualquier escritura sobre `games` no afectan ninguna fila.
- [ ] Un insert con `created_at` explícito desde la clave publicable falla por permisos.
- [ ] `git grep -n "seededScores" -- app components lib` no devuelve resultados.
- [ ] Ningún mensaje visible para el jugador contiene texto de error de Supabase o Postgres.
- [ ] `get_advisors` (security) no reporta alertas sobre `games`, `scores`, `leaderboard` ni `game_stats`.

## Decisions

- **Yes:** tabla `games` en Supabase con el catálogo completo. Fue la elección del usuario. Los scores tienen FK real y el catálogo deja de estar duplicado.
- **No:** tabla `games` mínima solo para la FK. Habría dos fuentes del catálogo que mantener sincronizadas.
- **Yes:** seed de los juegos dentro de la migración. No hay stack local, y `seed.sql` no se aplica al remoto con `db push`.
- **Yes:** puntuaciones anónimas con iniciales, insertadas desde una Server Action. Fue la elección del usuario. Estilo arcade y sin esperar a la spec de auth.
- **Yes:** los `CHECK` de Postgres y la política RLS son la protección real. La clave publicable permite insertar sin pasar por la Server Action, así que la base valida lo mismo.
- **No:** rate limiting por IP. Requiere guardar IPs y una tabla extra. Se acepta el riesgo de puntuaciones inventadas dentro del rango.
- **No:** `service_role` para insertar. Se mantiene la decisión de SPEC 04.
- **Yes:** solo ROCAS guarda puntuaciones (`accepts_scores`). Las puntuaciones simuladas no reflejan habilidad.
- **Yes:** columna `accepts_scores` en `games`, aunque SPEC 05 rechazó un campo `playable` en `Game`. No decide qué código se carga: autoriza la escritura en RLS, que necesita el dato en la base.
- **Yes:** eliminar `seededScores`, `best` y `plays` falsos, con estados vacíos. Fue la elección del usuario. Mezclar datos reales y falsos confundiría al jugador.
- **No:** seed de puntuaciones de ejemplo. Serían datos falsos en la tabla real.
- **Yes:** ranking con todas las entradas; empate por antigüedad. Es el comportamiento arcade clásico y no necesita `DISTINCT ON`.
- **No:** mejor puntuación por iniciales. Sin auth, las iniciales no identifican a nadie.
- **Yes:** "Partidas" pasa a "Puntuaciones" (`count(*)` de `scores`). Es honesto y no necesita otra tabla ni escrituras extra.
- **No:** registrar cada partida jugada. Más escrituras anónimas que proteger, para un dato secundario.
- **Yes:** iniciales de 3 caracteres `A-Z0-9`. Clásico arcade, reduce nombres ofensivos y simplifica la validación.
- **Yes:** `'use cache'` con tags e invalidación desde `saveScore`. Fue la elección del usuario. Las páginas siguen siendo estáticas y el ranking se actualiza al guardar.
- **Yes:** el build pasa a requerir las variables de Supabase y acceso al proyecto. Reemplaza la garantía de SPEC 04 ("build sin variables"), porque `generateStaticParams` lee el catálogo.
- **No:** todo dinámico con `Suspense`. Más carga en Supabase en cada visita, para datos que cambian poco.
- **Yes:** cliente `createPublicClient()` sin cookies. `cookies()` no se puede usar dentro de `'use cache'`, y las lecturas son públicas.
- **Yes:** vistas `leaderboard` y `game_stats` con `security_invoker`. El rango y los agregados se calculan en Postgres, y respetan la RLS del que consulta.
- **Yes:** `getHallOfFameScores` en una sola consulta. Evita 8 consultas por página.
- **Yes:** las 8 pestañas en el Salón de la Fama, con estado vacío. Fue la elección del usuario. La página no cambia de forma cuando llegue otro juego real.
- **Yes:** error con reintento en el modal. Un fallo de red no debe hacer perder la puntuación.
- **Yes:** modo demo explícito en los juegos simulados. Sin el mensaje, el jugador no sabría por qué no puede guardar.
- **Yes:** aceptar status 200 con `noindex` para ids inexistentes. Con Cache Components el shell prerenderizado sale antes de `notFound()`, y `dynamicParams` no es compatible. Decidido durante la implementación.
- **No:** un 404 HTTP real con `proxy.ts`. SPEC 04 reservó el proxy para la spec de auth.
- **Yes:** `lib/catalog.ts` y `lib/scores.ts` en lugar de `lib/games/`. Igual que en SPEC 05, una carpeta `lib/games/` haría ambiguo el import `@/lib/games`.

## Risks

| Risk                                                                                       | Mitigation                                                                                                                      |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| Puntuaciones inventadas enviadas directo con la clave publicable                           | Riesgo aceptado. Los `CHECK` acotan el rango. Moderación y anti-trampas van en otra spec.                                       |
| El build falla si Supabase no responde o faltan las variables                              | Se documenta en el paso 1 y en las decisiones. El error del build nombra la variable que falta, según la convención de SPEC 04. |
| La invalidación de tags no actualiza el ranking en la misma navegación                     | El paso 1 confirma `updateTag` vs `revalidateTag`. `cacheLife("minutes")` limita la desactualización en el peor caso.           |
| Un `'use cache'` que use por error `server.ts` (con `cookies()`) rompe el build o la caché | Las funciones cacheadas solo importan `lib/supabase/public.ts`. El build lo detecta.                                            |
| Inserciones hechas fuera de `saveScore` no invalidan la caché                              | `cacheLife("minutes")` en puntuaciones y stats.                                                                                 |
| La vista sin `security_invoker` se ejecutaría con permisos del dueño y saltaría la RLS     | Las dos vistas se crean con `security_invoker = true`. `get_advisors` lo verifica.                                              |
| Las fechas se formatean distinto según la zona horaria del servidor                        | Se formatean siempre en UTC en `lib/scores.ts`.                                                                                 |

## What is **not** in this spec

- Autenticación y puntuaciones asociadas a usuarios.
- Rate limiting, captcha y anti-trampas.
- Moderación, borrado de puntuaciones y filtro de iniciales.
- Panel de administración del catálogo.
- Conteo de partidas jugadas.
- Ranking por iniciales, por período o paginado.
- Rankings en tiempo real.
- Nuevos juegos reales y cambios en los textos de ROCAS.
- Stack local de Supabase y `seed.sql`.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
