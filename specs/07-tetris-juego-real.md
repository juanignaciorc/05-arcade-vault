# SPEC 07 — TETRIS jugable: port del juego de piezas al Reproductor con leaderboard real

> **Status:** Implemented
> **Depends on:** SPEC 05, SPEC 06
> **Date:** 2026-12-03
> **Objective:** Portar a TypeScript el juego de piezas de `references/started-games/03-tetris/` y montarlo en `/games/tetris/play` como segundo juego real del Reproductor, con puntuaciones guardadas en el leaderboard. La entrada `caida` del catálogo pasa a ser `tetris` (título TETRIS).

> **Enmienda 1 (2026-12-04):** se elimina la pieza "tuerca" (quedan las 7 piezas estándar), el id del catálogo pasa de `caida` a `tetris` y se vacían las tablas `scores` y `games` para recargar el catálogo limpio. Ver la sección «Enmienda 1».

## Por qué existe esta spec

`caida` es hoy un juego simulado: los puntos suben solos y el modal muestra `MODO DEMO · ESTA PUNTUACIÓN NO SE GUARDA`. `references/started-games/03-tetris/game.js` es un juego de piezas completo (332 líneas, sin dependencias) cuyas reglas coinciden con el texto de `caida` ("limpia líneas… la velocidad aumenta cada 10 líneas"). No se puede montar tal cual:

- Estado global y un listener `keydown` en `document` que nunca se elimina.
- HUD en el DOM (`#score`, `#lines`, `#level`), un segundo canvas para la pieza siguiente y un overlay propio de PAUSA / GAME OVER con botón `Reiniciar`.
- Tablero de 300×600 (1:2), mientras que `.crt-screen` es 4:3.
- Un selector de tema claro/oscuro guardado en `localStorage`.
- El loop no tiene tope de `dt`.

Además, es el primer juego real que no es ROCAS, y el Reproductor de SPEC 05 tiene dos cosas acopladas a ROCAS: la pantalla de inicio tiene sus controles hardcodeados y `PlayableStats` exige `lives`, que este juego no tiene. Esta spec generaliza ambas cosas una sola vez, para este juego y los siguientes.

## Scope

**In:**

- **Generalización del Reproductor:**
  - `PLAYABLE_GAMES` pasa de `id → componente` a `id → PlayableGameEntry` (`component`, `controls`, `startKey`, `initialStats`).
  - `lives` y `level` pasan a ser opcionales en `PlayableStats`. Si faltan, la celda del HUD muestra `—`.
  - La pantalla de inicio usa `controls` y `PULSA {startKey} PARA EMPEZAR` de la entrada.
  - ROCAS y los juegos simulados se ven y se comportan exactamente como antes.
- **Port a TypeScript** de `game.js` en `lib/tetris/`: tablero, piezas, colisión, rotación con wall kicks, fijado, limpieza de líneas, pieza fantasma, pieza siguiente, más un motor `createTetrisGame(canvas, callbacks)` sin estado global.
- **Jugabilidad idéntica al original:**
  - Tablero de 10×20 y las **7 piezas** estándar del código (I, O, T, S, Z, J, L), equiprobables. La 8ª pieza del original (la "tuerca": anillo 3×3 con hueco central) se elimina (Enmienda 1).
  - Aparición centrada en `y = 0` y rotación horaria con kicks `[0, -1, 1, -2, 2]`.
  - Puntuación `[0, 100, 300, 500, 800] × nivel` por 1–4 líneas. Hard drop suma +2 por celda recorrida y soft drop +1 por fila.
  - Nivel `floor(líneas / 10) + 1` y caída cada `max(100, 1000 − (nivel − 1) × 90)` ms.
  - La partida termina cuando la pieza nueva colisiona al aparecer.
- **Tope de puntuación:** 9.999.999, el máximo que acepta la base. Se aplica en el motor.
- **Tope de `dt`** de 50 ms por frame, como en ROCAS. El original no lo tenía: sin él, un frame largo provoca una caída instantánea.
- **Canvas** con una lógica fija de 800×600, escalado por CSS para llenar `.crt-screen`, con el buffer multiplicado por `devicePixelRatio` (máx. 2):
  - Tablero de 10×20 con celdas de 28 px (280×560), centrado horizontalmente, con 20 px de margen arriba y abajo.
  - Panel derecho dentro del mismo canvas, con `SIGUIENTE` (vista previa de 4×4 celdas) y `LÍNEAS` (contador).
- **Paleta neón del Vault** sobre negro: I cyan `#00f5ff`, O amarillo `#f5ff00`, T violeta `#aa00ff`, S verde `#00ff88`, Z magenta `#ff006e`, J azul `#3d6bff`, L naranja `#ff7700`.
  - Bloques con glow suave y el brillo superior del original. Pieza fantasma al 20% de opacidad y sin glow.
  - Grilla tenue (`rgba(0, 245, 255, 0.08)`) y borde del tablero en `--line`.
  - Textos del panel en `--ink-dim` y monospace.
- `components/games/TetrisGame.tsx` (client) y su entrada `tetris` en el registro, con `next/dynamic` y `ssr: false`.
- **Integración con el Reproductor:**
  - HUD: `Puntuación`, `Vidas` `—` y `Nivel`.
  - Pantalla de inicio con `← → MOVER · ↑ / X ROTAR · ↓ BAJAR · ESPACIO CAÍDA · P PAUSA` y `PULSA ESPACIO PARA EMPEZAR`. Nada cae hasta pulsar ESPACIO.
  - Pausa con `PAUSA`, `P`, `Escape`, `visibilitychange` y `blur`.
  - `FIN` y el fin de partida abren el modal. `JUGAR DE NUEVO` vuelve a la pantalla de inicio.
- **Se elimina del original:** el HUD del DOM, el overlay PAUSA / GAME OVER, el botón `Reiniciar`, el selector de tema y `localStorage`. En el canvas solo queda el panel `SIGUIENTE` / `LÍNEAS`.
- **Teclado:**
  - `←`/`→` mueven; `↑` o `X` rotan; `↓` hace soft drop; ESPACIO hace hard drop; `P`/`Escape` piden pausa.
  - La repetición automática del sistema al mantener una tecla se conserva, como en el original.
  - Las flechas y ESPACIO no hacen scroll.
  - Las teclas dentro de `input`, `textarea` o `contenteditable` y las que llevan modificadores se ignoran.
- **Catálogo:** una migración nueva, sobre la fila `caida`, pone `accepts_scores = true`, cambia `title` a `TETRIS` y reescribe `short` y `long` (ya aplicada).
- **Catálogo, Enmienda 1:** una segunda migración vacía `scores` y `games` (todas las puntuaciones, incluidas las de ROCAS, se pierden) y vuelve a insertar las 8 filas del catálogo, con `tetris` en lugar de `caida`. El cover `cover-tetro`, la categoría, el color y el `sort_order` de esa entrada no cambian. La ruta pasa a ser `/games/tetris`.
- **Skill `add-game`:** las menciones a `caida` en `.claude/skills/add-game/` pasan a `tetris`.
- **Textos de la home:** en `lib/home.ts`, las dos menciones a "Caída" pasan a "Tetris".
- **Guardado de puntuaciones** con el flujo de SPEC 06, sin cambios en `saveScore`, las vistas ni la RLS.

**Out of scope (para specs futuras):**

- Controles táctiles.
- Sonido y música.
- Mecánicas que el original no tiene: hold, 7-bag, varias piezas siguientes, T-spins, combos, lock delay, DAS/ARR propios.
- Tema claro.
- Mostrar `LÍNEAS` en el HUD React o stats extra por juego en el HUD.
- Cambiar el cover o el color de la entrada TETRIS.
- Redirigir las URLs antiguas `/games/caida*` (pasan a dar 404).
- Cambios en `saveScore`, la RLS o las vistas del leaderboard.
- Port de `04-arkanoid`.
- Modificar `references/started-games/03-tetris/`.
- Tests automatizados.

## Data model

No se crean tablas. Cambia una fila del catálogo y hay estructuras nuevas en memoria.

```sql
-- supabase/migrations/<timestamp>_tetris_catalogo.sql
update public.games
set accepts_scores = true,
    title = 'TETRIS',
    short = 'Encaja las piezas antes de que el techo te aplaste.',
    long  = 'El clásico de piezas que caen. Rótalas, encástralas y limpia líneas para sobrevivir. La velocidad aumenta sin piedad cada 10 líneas.'
where id = 'caida';
```

```sql
-- supabase/migrations/<timestamp>_tetris_id_y_reset.sql (Enmienda 1)
-- Vacía los datos y recarga el catálogo con el id `tetris`.
truncate public.scores, public.games restart identity;
insert into public.games (id, title, short, long, cat, cover, color, accepts_scores, sort_order) values
  -- las mismas 8 filas que la migración de SPEC 06, salvo:
  ('tetris', 'TETRIS', 'Encaja las piezas antes de que el techo te aplaste.',
   'El clásico de piezas que caen. Rótalas, encástralas y limpia líneas para sobrevivir. La velocidad aumenta sin piedad cada 10 líneas.',
   'PUZZLE', 'cover-tetro', 'magenta', true, 2),
  -- … rocas con accepts_scores = true, el resto false.
```

```ts
// components/games/types.ts
export interface PlayableStats {
  score: number;
  lives?: number; // ausente → el HUD muestra "—"
  level?: number; // ausente → el HUD muestra "—"
}

export interface PlayableGameProps {
  /* sin cambios: paused, runId, onStats, onStart, onGameOver, onPauseToggle */
}

export interface PlayableGameEntry {
  component: ComponentType<PlayableGameProps>;
  controls: string; // línea de controles de la pantalla de inicio
  startKey: string; // "ESPACIO"
  initialStats: PlayableStats; // lo que muestra el HUD antes de que el motor emita
}

// components/games/registry.ts
export const PLAYABLE_GAMES: Partial<Record<string, PlayableGameEntry>>;
// rocas: { AsteroidsGame, "← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · P PAUSA", "ESPACIO", { score: 0, lives: 3, level: 1 } }
// tetris: { TetrisGame, "← → MOVER · ↑ / X ROTAR · ↓ BAJAR · ESPACIO CAÍDA · P PAUSA", "ESPACIO", { score: 0, level: 1 } }
```

```ts
// lib/tetris/constants.ts
export const W = 800;
export const H = 600;
export const COLS = 10;
export const ROWS = 20;
export const CELL = 28;
export const BOARD_X = (W - COLS * CELL) / 2; // 260
export const BOARD_Y = (H - ROWS * CELL) / 2; // 20
export const LINE_SCORES = [0, 100, 300, 500, 800] as const;
export const KICKS = [0, -1, 1, -2, 2] as const;
export const MAX_SCORE = 9_999_999;
export const MAX_DT = 50; // ms
export const PIECES: readonly (readonly (readonly number[])[] | null)[]; // índice 1–7, igual que game.js sin la tuerca
export const COLORS = {
  pieces: [
    null,
    "#00f5ff",
    "#f5ff00",
    "#aa00ff",
    "#00ff88",
    "#ff006e",
    "#3d6bff",
    "#ff7700",
  ],
  grid: "rgba(0, 245, 255, 0.08)",
  border: "rgba(0, 245, 255, 0.18)", // --line
  label: "#8a8fb5", // --ink-dim
  value: "#e6e9ff", // --ink
  background: "#000",
} as const;
```

```ts
// lib/tetris/board.ts — funciones puras portadas de game.js
export type Board = number[][]; // ROWS × COLS; 0 = vacío, 1–7 = tipo de pieza
export interface Piece {
  type: number; // 1–7
  shape: number[][];
  x: number;
  y: number;
}
export function createBoard(): Board;
export function randomPiece(): Piece;
export function collide(
  board: Board,
  shape: number[][],
  ox: number,
  oy: number,
): boolean;
export function rotateCW(shape: number[][]): number[][];
export function merge(board: Board, piece: Piece): void;
export function clearLines(board: Board): number; // devuelve cuántas líneas limpió
export function ghostY(board: Board, piece: Piece): number;
```

```ts
// lib/tetris/engine.ts
export type TetrisPhase = "ready" | "playing" | "gameover";

export interface TetrisCallbacks {
  onStats(stats: { score: number; level: number }): void; // solo cuando cambia algún valor
  onStart(): void; // ready → playing (ESPACIO)
  onGameOver(finalScore: number): void; // una sola vez
  onPauseToggle(): void; // P / Escape
}

export interface TetrisGame {
  setPaused(paused: boolean): void; // congela la caída y la entrada; sigue dibujando el último frame
  reset(): void; // partida nueva en fase "ready"
  destroy(): void; // cancela rAF y elimina todos los listeners; idempotente
}

export function createTetrisGame(
  canvas: HTMLCanvasElement,
  callbacks: TetrisCallbacks,
): TetrisGame;
```

Convenciones:

- Las reglas de `game.js` se conservan valor por valor. Las únicas diferencias de jugabilidad son el tope de `dt`, el tope de puntuación y la eliminación de la tuerca (Enmienda 1).
- **Fase `ready`:** se dibujan el tablero vacío, la grilla y el panel con la pieza siguiente. ESPACIO llama a `onStart` y pasa a `playing` sin hacer hard drop.
- **Fase `gameover`:** el motor llama a `onGameOver` una vez y deja de procesar la entrada. El último frame (con la pieza que no entró) queda dibujado.
- **Entrada:**
  - Las acciones se aplican en `keydown`, como en el original, solo en `playing` y sin pausa.
  - En pausa o en `gameover` no hay `preventDefault`, así ESPACIO activa el botón enfocado del modal.
  - `P`/`Escape` llaman a `onPauseToggle` solo si `!e.repeat`.
- **Tiempo:** al reanudar o tras `reset()`, `lastTime = null`, así que el primer frame tiene `dt = 0`. `dropAccum` se pone a 0 tras cada caída, como en el original.
- **Puntuación:** todo suma pasa por `addScore(n)`, que satura en `MAX_SCORE`.
- **Dibujo:** cada `draw()` empieza con `setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0)` y `shadowBlur = 0`. El canvas no dibuja puntuación, nivel, `PAUSA` ni `GAME OVER`.
- **Colores:** son literales en `constants.ts`, copiados de `app/globals.css` y de `cover-tetro`. El canvas no lee variables CSS.

## Estructura de archivos

```
components/games/types.ts          (modificado: lives/level opcionales, PlayableGameEntry)
components/games/registry.ts       (modificado: entradas con metadatos; nueva entrada tetris → TetrisGame)
components/GamePlayer.tsx          (modificado: controles, tecla de inicio e initialStats desde la entrada; "—" si falta lives/level)
lib/tetris/constants.ts            (nuevo)
lib/tetris/board.ts                (nuevo: funciones puras del tablero y las piezas)
lib/tetris/engine.ts               (nuevo: createTetrisGame, loop, input, fases, dibujo)
components/games/TetrisGame.tsx    (nuevo, client: canvas + ciclo de vida del motor)
supabase/migrations/<timestamp>_tetris_catalogo.sql (nuevo, ya aplicado)
supabase/migrations/<timestamp>_tetris_id_y_reset.sql (nuevo, Enmienda 1)
.claude/skills/add-game/SKILL.md, references/integration-contract.md (modificados, Enmienda 1: caida → tetris)
lib/home.ts                        (modificado: "Caída" → "Tetris")
lib/supabase/database.types.ts     (regenerado; sin cambios esperados)
```

`components/games/AsteroidsGame.tsx`, `lib/asteroids/*`, `saveScore`, `lib/catalog.ts`, `lib/scores.ts` y `app/globals.css` no cambian.

## Implementation plan

1. Consultar `node_modules/next/dist/docs/` solo si algo difiere de lo ya usado en SPEC 05/06. `npm run build` pasa antes de empezar.
2. Generalizar el Reproductor: `types.ts`, el registro con la entrada `rocas` completa y `GamePlayer` leyendo `controls`, `startKey` e `initialStats`, con `—` si falta `lives` o `level`. `/games/rocas/play` y un juego simulado se ven idénticos a antes. `npm run build` y `npm run lint` pasan.
3. Crear `lib/tetris/constants.ts` y `lib/tetris/board.ts` portando las funciones de `game.js` sin cambiar ningún valor. `npm run lint` pasa.
4. Crear `lib/tetris/engine.ts`: estado encapsulado, loop con `requestAnimationFrame` y tope de `dt`, fases, input con las reglas de `preventDefault`, callbacks, tope de puntuación, dibujo del tablero, el fantasma y el panel, más `setPaused`, `reset` y `destroy`. `npm run build` pasa.
5. Crear `components/games/TetrisGame.tsx` (misma estructura que `AsteroidsGame.tsx`) y la entrada `caida` en el registro (pasa a `tetris` en el paso 8). `npm run build` pasa.
6. Crear la migración y aplicarla con `npx supabase db push`. `npx supabase migration list --remote` la muestra aplicada, `npm run db:types` no produce diff y `get_advisors` (security) no reporta alertas nuevas.
7. Verificar en el navegador todos los criterios de aceptación en `/games/caida/play`, `/games/caida`, `/hall-of-fame`, `/games/rocas/play` y un simulado (p. ej. `/games/serpentina/play`). `npm run build` y `npm run lint` pasan.
8. **Enmienda 1, código:** quitar la tuerca de `PIECES` y `COLORS` y pasar `randomPiece` a `floor(random × 7) + 1`. Renombrar la entrada del registro a `tetris` y actualizar la skill `add-game`. `npm run build` y `npm run lint` pasan.
9. **Enmienda 1, datos:** crear la migración `_tetris_id_y_reset.sql` y aplicarla con `npx supabase db push --remote`. `npm run db:types` no produce diff. `get_advisors` (security) no reporta alertas nuevas.
10. **Enmienda 1, verificación:** repetir la verificación del paso 7 sobre `/games/tetris/play` y `/games/tetris`, y comprobar que `/games/caida` da 404.

## Acceptance criteria

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `/games/tetris/play` muestra el canvas en el CRT con el tablero vacío, el panel `SIGUIENTE` / `LÍNEAS`, la pantalla de inicio con `← → MOVER · ↑ / X ROTAR · ↓ BAJAR · ESPACIO CAÍDA · P PAUSA` y `PULSA ESPACIO PARA EMPEZAR`. Nada cae hasta pulsar ESPACIO, y esa pulsación no hace hard drop.
- [ ] El HUD muestra `Puntuación` 0, `Vidas` `—` y `Nivel` `01`.
- [ ] Las piezas caen una fila por segundo en el nivel 1. `←`/`→` mueven, `↑` y `X` rotan (también pegadas a la pared, gracias a los kicks), y mantener una tecla repite el movimiento.
- [ ] `↓` baja una fila y suma 1. ESPACIO deja caer la pieza hasta el fantasma y suma 2 por celda.
- [ ] Limpiar 1, 2, 3 o 4 líneas a la vez suma 100, 300, 500 u 800 × nivel en el HUD, y `LÍNEAS` en el canvas aumenta en esa cantidad.
- [ ] Al llegar a 10 líneas, `Nivel` pasa a `02` y la caída se acelera.
- [ ] Solo aparecen las 7 piezas estándar (nunca la "tuerca"), y la vista previa coincide con la pieza que aparece después.
- [ ] La pieza fantasma se ve al 20% de opacidad donde aterrizará la pieza.
- [ ] El canvas no dibuja puntuación, nivel, `PAUSA` ni `GAME OVER`.
- [ ] Las flechas y ESPACIO no hacen scroll en la página.
- [ ] `PAUSA`, `P` y `Escape` congelan el juego y muestran `EN PAUSA`; las teclas de juego no mueven piezas en pausa. `REANUDAR`, `P` y `Escape` lo reanudan sin que la pieza salte filas.
- [ ] Cambiar de pestaña y volver deja el juego en `EN PAUSA`.
- [ ] `FIN` congela el juego y abre el modal con la puntuación actual.
- [ ] Cuando una pieza no entra al aparecer, se abre `FIN DEL JUEGO` con la puntuación final. ESPACIO no reinicia la partida.
- [ ] En el modal se escriben iniciales sin mover piezas. `GUARDAR PUNTUACIÓN` muestra `GUARDANDO…` y después `▸ PUNTUACIÓN GUARDADA_`.
- [ ] Tras guardar, sin reiniciar el servidor, `/games/tetris` muestra la puntuación en el leaderboard, y "Mejor global" y "Puntuaciones" se actualizan. También aparece en la pestaña TETRIS de `/hall-of-fame`.
- [ ] `JUGAR DE NUEVO` vuelve a la pantalla de inicio con el tablero vacío, `Puntuación` 0, `Nivel` `01` y `LÍNEAS` 0.
- [ ] Navegar de `/games/tetris/play` a `/games` y volver muestra una partida nueva en la pantalla de inicio. Antes de volver, las teclas no generan errores en la consola.
- [ ] Recargar `/games/tetris/play` no genera warnings de hidratación.
- [ ] El juego se ve nítido y en 4:3 a 1440 px y a 375 px de ancho, sin deformar las celdas.
- [ ] Con la emulación táctil de DevTools, la pantalla de inicio muestra `ESTE JUEGO REQUIERE TECLADO`.
- [ ] `/games/rocas/play` se ve y se comporta igual que antes: mismos controles en la pantalla de inicio, `Vidas` con 3 corazones y guardado.
- [ ] Un juego simulado (p. ej. `/games/serpentina/play`) sigue igual: la puntuación sube sola, 3 vidas y `MODO DEMO · ESTA PUNTUACIÓN NO SE GUARDA`.
- [ ] `npx supabase migration list --remote` muestra las dos migraciones aplicadas. `select id, title, accepts_scores from games order by sort_order` da 8 filas, `true` solo en `tetris` y `rocas`, `tetris` tiene `title = 'TETRIS'` y `sort_order = 2`, y no existe `caida`.
- [ ] Tras aplicar la migración de la Enmienda 1, `scores` quedó vacía (antes de las puntuaciones de prueba de la verificación).
- [ ] `/games/caida` y `/games/caida/play` dan 404. No queda `caida` en el código fuera de las migraciones ya aplicadas y de las specs anteriores.
- [ ] El catálogo (`/games`), la ficha (`/games/tetris`), el Reproductor, `/hall-of-fame` y la home muestran TETRIS. No queda "CAÍDA"/"Caída" como nombre del juego en la interfaz.
- [ ] `npm run db:types` no produce cambios en `git diff`.
- [ ] `get_advisors` (security) no reporta alertas nuevas.
- [ ] `references/started-games/03-tetris/` no tiene cambios en `git diff`.

## Decisions

- **Yes:** conectar el juego a la entrada `caida` existente y renombrarla a TETRIS. Su cover y su categoría PUZZLE ya describen este juego. Fue la elección del usuario.
- ~~**Yes:** cambiar solo `title`, `short` y `long` en la migración y mantener el `id` `caida`.~~ Sustituida por la Enmienda 1.
- ~~**No:** cambiar el `id` a `tetris`.~~ Sustituida por la Enmienda 1.
- **No:** crear una entrada nueva. Habría dos juegos de piezas que caen en el catálogo.
- **Yes:** carpeta `lib/tetris/` y componente `TetrisGame`, con el mismo nombre que el juego tiene en el catálogo.
- **Yes:** generalizar el registro (`controls`, `startKey`, `initialStats`) y hacer opcionales `lives`/`level`. Este juego no tiene vidas y sus controles son otros. Fue la elección del usuario, y los próximos juegos no tendrán que tocar `GamePlayer`.
- **No:** un `switch` por id en `GamePlayer`, ni reportar vidas falsas desde el motor.
- **Yes:** `initialStats` en la entrada del registro. Sin él, el HUD de ROCAS mostraría `—` en vidas durante el primer frame, mientras se carga el `next/dynamic`.
- **Yes:** `LÍNEAS` y `SIGUIENTE` en un panel dentro del canvas. Es información del juego en curso, como el `3x` de ROCAS. Fue la elección del usuario.
- **No:** `LÍNEAS` en el HUD React. Exigiría stats extra por juego en el Reproductor.
- ~~**Yes:** mantener la "tuerca" como 8ª pieza equiprobable.~~ Sustituida por la Enmienda 1.
- **Yes:** paleta neón del Vault, con naranja y violeta tomados de `cover-tetro`. Fue la elección del usuario.
- **Yes:** lógica fija de 800×600 con celdas de 28 px, centrado. Las celdas son cuadradas y enteras, `.crt-screen` es 4:3 y la dificultad no depende de la pantalla.
- **No:** estirar el tablero de 300×600 a 4:3. Deformaría las piezas.
- **Yes:** tope de `dt` de 50 ms. Sin él, tras un frame largo la pieza cae de golpe. Es el único cambio de timing.
- **Yes:** tope de puntuación de 9.999.999 en el motor. La base rechaza cualquier valor mayor, y así el jugador nunca ve una puntuación que no se puede guardar.
- **Yes:** acciones en `keydown` con la repetición del sistema, como el original. Un DAS/ARR propio cambiaría la sensación de juego.
- **Yes:** ESPACIO como tecla de inicio. Es la misma que en ROCAS, y en `ready` no hace hard drop.
- **Yes:** eliminar el selector de tema y `localStorage`. El Vault tiene una sola estética.
- **Yes:** `accepts_scores = true` y los textos nuevos en una migración nueva. La de SPEC 06 ya está aplicada y no se edita.

## Risks

| Risk                                                                                | Mitigation                                                                                                                      |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| La generalización cambia el HUD o la pantalla de inicio de ROCAS o de los simulados | El paso 2 se verifica antes de escribir el motor. Hay criterios de regresión explícitos para ROCAS y un simulado.               |
| Loops o listeners duplicados con Strict Mode o Activity                             | `destroy()` idempotente y un motor por montaje. `GamePlayer` ya reinicia su estado al ocultarse la ruta.                        |
| ESPACIO de la pantalla de inicio hace hard drop de la primera pieza                 | En `ready`, ESPACIO solo cambia de fase. Hay un criterio de aceptación para esto.                                               |
| Teclas capturadas mientras se escriben las iniciales                                | Se ignoran `input`, `textarea` y `contenteditable`. En `gameover` y en pausa el motor no procesa la entrada.                    |
| La repetición automática al mantener ESPACIO encadena hard drops                    | Es el comportamiento del original y se conserva. Si molesta en las pruebas, se decide en otra spec.                             |
| `shadowBlur` en 200 celdas por frame baja los FPS                                   | Glow solo en los bloques, con radio bajo, sin glow en la grilla ni en el fantasma. Si cae el rendimiento, se reduce o se quita. |
| El catálogo cacheado en `npm run dev` sigue mostrando el modo demo tras `db push`   | Reiniciar el servidor de desarrollo. El build siempre lee el catálogo de nuevo.                                                 |
| Las puntuaciones de prueba quedan en la base real                                   | Al terminar se pregunta al usuario si se borran con `execute_sql`.                                                              |
| El `truncate` de la Enmienda 1 borra todas las puntuaciones reales, incluidas las de ROCAS | Es irreversible y lo pidió el usuario. La migración se revisa con `--dry-run` antes de aplicarla.                             |
| Enlaces o marcadores a `/games/caida` dejan de funcionar                            | Se acepta: el Vault aún no está publicado. Sin redirección.                                                                     |

## Enmienda 1 (2026-12-04)

Pedida por el usuario tras verificar la implementación original:

- **Yes:** eliminar la pieza "tuerca". El juego usa las 7 piezas estándar, equiprobables (`floor(random × 7) + 1`). Es el único cambio de reglas respecto de `game.js`, además de los topes de `dt` y de puntuación.
- **Yes:** id `tetris` en lugar de `caida`, para que el id, la carpeta `lib/tetris/`, el componente `TetrisGame` y el título coincidan. Sustituye a la decisión de mantener `caida`.
- **Yes:** vaciar `scores` y `games` (`truncate … restart identity`) y recargar el catálogo en una migración nueva. La migración de SPEC 06 y la primera de esta spec ya están aplicadas y no se editan.
- **No:** redirigir `/games/caida`. No hay usuarios externos todavía.

## What is **not** in this spec

- Controles táctiles.
- Sonido y música.
- Hold, 7-bag, varias piezas siguientes, T-spins, combos y lock delay.
- Tema claro.
- `LÍNEAS` en el HUD y stats extra por juego.
- Cambios en el cover o el color de TETRIS.
- Cambios en el guardado, la RLS o las vistas.
- Port de Arkanoid.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
