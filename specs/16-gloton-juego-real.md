# SPEC 16 — GLOTÓN jugable: persecución en un laberinto propio con núcleos que invierten los papeles, skins, mando táctil y leaderboard real

> **Status:** Implemented
> **Depends on:** SPEC 05, SPEC 06, SPEC 07, SPEC 10, SPEC 11, SPEC 12, SPEC 14, SPEC 15
> **Date:** 2026-12-05
> **Objective:** Crear GLOTÓN, un juego de persecución en un laberinto original en el que un anillo glotón recorre los pasillos comiendo puntos mientras cuatro espectros lo cazan, con núcleos que por unos segundos los vuelven vulnerables, y montarlo en `/games/gloton/play` como octavo juego real del Reproductor, con sus 3 skins, mando táctil y puntuaciones guardadas en el leaderboard.

## Por qué existe esta spec

`gloton` (título GLOTÓN, ARCADE, `cover-glot`, color yellow, `sort_order` 4) es el último juego simulado del catálogo: los puntos suben solos y el modal muestra `MODO DEMO · ESTA PUNTUACIÓN NO SE GUARDA`. Es el único que queda en "Pendientes" de `references/game-suggestions-todo.md` (encaje 21/30, costo L). El `game-planner` advirtió que exige "mucho cuidado de originalidad" y una IA de perseguidores propia.

No hay diseño previo en `specs/game-jam/` para este id ni código en `references/started-games/`: es un juego nuevo. El género (laberinto, puntos que se comen, perseguidores, un objeto que invierte la persecución) es genérico y es justo lo que promete el texto del catálogo. Todo lo demás es propio del Vault:

- **Laberinto original**: 31×23 casillas generado una sola vez con un generador simétrico con semilla (árbol de expansión + lazos, sin callejones sin salida) y escrito como texto en `constants.ts`; no reproduce ningún laberinto comercial.
- **Personajes propios**: el glotón es un **anillo** neón con un núcleo que late (sin boca en cuña); los espectros son **rombos** con dos ojos que miran hacia donde van (sin la silueta de sábana con flecos).
- **Comportamientos propios y sin nombres**: cazador directo, emboscador (4 casillas por delante), **espejo** (persigue el reflejo horizontal del glotón) y errante (elige al azar en cada cruce).
- Sin fruta, sin intermedios, sin sonidos ni melodías, sin textos en el canvas.

La plataforma ya está generalizada (SPEC 07), tiene skins (SPEC 10) y mando táctil (SPEC 11): esta spec no toca `GamePlayer`, `TouchPad`, `types.ts`, `lib/skins.ts` ni `lib/input.ts`.

## Scope

**In:**

- **Juego nuevo en TypeScript** en `lib/gloton/`: laberinto, movimiento por casillas, espectros, partículas y un motor `createGlotonGame(canvas, callbacks)` sin estado global.
- **Laberinto y coordenadas:**
  - Canvas lógico de 800×600. Rejilla de 31 columnas × 23 filas de casillas de 24 px, con origen en `(28, 24)` (la rejilla mide 744×552 y queda centrada).
  - El laberinto es el texto `MAZE` de `constants.ts` (ver Data model): `#` pared, `.` punto, `o` núcleo, ` ` pasillo sin punto, `T` boca de túnel (pasillo sin punto en el borde), `D` guarida (no transitable).
  - **Túnel:** la fila 11 está abierta en las columnas 0 y 30; quien sale por un lado entra por el otro.
  - **Guarida:** rectángulo de casillas filas 10–12 × columnas 12–18, con una puerta decorativa arriba al centro. Alrededor hay un anillo de pasillo sin puntos (filas 9 y 13, columnas 11 y 19). La casilla de salida de los espectros es `(15, 9)`.
  - Hay 358 puntos y 4 núcleos (en las 4 esquinas, `(1,1)`, `(29,1)`, `(1,21)`, `(29,21)`). El glotón empieza en `(15, 15)` mirando a la izquierda y quieto.
- **Movimiento** (glotón y espectros): cada uno está en una casilla y avanza hacia la vecina en su dirección con un progreso `p ∈ [0, 1)`. Al llegar al centro de una casilla decide la dirección siguiente; si la casilla siguiente es pared, se detiene. Las velocidades son en casillas por segundo y el movimiento se calcula en sub-pasos de como máximo 8 ms.
  - **Glotón:** `playerSpeed(nivel) = min(8 + 0,25 × (nivel − 1), 9)`. Las flechas / `WASD` fijan una **dirección deseada** que se recuerda: en cada centro de casilla gira si esa dirección está libre; si no, sigue recto mientras pueda. Invertir el sentido es inmediato, también a mitad de casilla. Come el punto o el núcleo al llegar al centro de la casilla.
  - **Espectros:** `chaserSpeed(nivel) = min(6,2 + 0,3 × (nivel − 1), 8,8)`; vulnerables, `FEAR_SPEED` = 4,5. En cada centro eligen, entre las salidas libres sin contar la de regreso (salvo que sea la única), la que deja más cerca (distancia euclídea) de su **objetivo**; empate: arriba, izquierda, abajo, derecha. Vulnerables, eligen al azar.
- **Modos de los espectros:** alternan **dispersión** (cada uno va a su esquina) y **caza** con el ciclo 6 s / 20 s / 6 s / 20 s / 4 s / caza para siempre (tiempo de juego; se congela mientras hay vulnerabilidad). Al cambiar de modo, los espectros fuera de la guarida invierten el sentido.
- **Objetivos en caza** (`(pc, pr)` = casilla del glotón, `(dx, dy)` = su dirección):
  1. **Cazador** (`hunter`): `(pc, pr)`.
  2. **Emboscador** (`ambusher`): `(pc + 4·dx, pr + 4·dy)`.
  3. **Espejo** (`mirror`): `(30 − pc, pr)`; si está a 2 casillas o menos de ese punto, va a `(pc, pr)`.
  4. **Errante** (`wanderer`): sin objetivo; en cada cruce elige al azar.
  - Esquinas de dispersión: cazador `(29, −2)`, emboscador `(1, −2)`, espejo `(29, 24)`, errante `(1, 24)`.
- **Guarida y salidas:** al empezar cada vida o nivel, los 4 espectros esperan en la guarida y salen por `(15, 9)` a los 0, 4, 8 y 12 s (tiempo de juego), alternando dirección inicial izquierda/derecha. Un espectro comido vuelve a la guarida al instante y sale de nuevo 3 s después.
- **Núcleos:** comer un núcleo vuelve vulnerables a los espectros que están fuera de la guarida durante `fearMs(nivel) = max(7000 − 600 × (nivel − 1), 2000)` ms; invierten el sentido. Los últimos 1500 ms parpadean (cada 150 ms). Comer otro núcleo reinicia el tiempo y la cadena.
- **Choques** (en cada sub-paso, distancia entre centros < 18 px): con un espectro vulnerable, el espectro se come; con uno normal, el glotón pierde una vida.
- **Puntuación:**
  - Punto: 10. Núcleo: 50.
  - Espectro comido: `200 × 2^k` con `k` = espectros comidos con el núcleo en curso (200, 400, 800, 1600).
  - Laberinto limpio: `1000 × nivel`.
  - Tope de 9.999.999 y de `dt` de 50 ms, como en los otros juegos.
- **Vidas y niveles:** 3 vidas al empezar; +1 vida cada 10.000 puntos, hasta un máximo de 5. Al perder una vida: el glotón se encoge 1200 ms (nada más se mueve), luego todos vuelven a su posición inicial y los espectros a la guarida; los puntos comidos no vuelven. Sin vidas, la partida termina tras esa animación. Al comer el último punto o núcleo: las paredes parpadean 1500 ms, el nivel sube en 1, el laberinto se rellena y todos vuelven a la posición inicial. Antes de cada vida o nivel hay una espera de 1000 ms con todo quieto (la primera de la partida empieza al pulsar ESPACIO).
- **Look neón del Vault** con vectores (colores de la skin `classic`; las otras skins cambian solo los colores):
  - Fondo `#000`. Las paredes son casillas rellenas de `wallFill` con un **contorno neón** de 2 px en `wall` en cada borde que da a un pasillo (un único trazo con glow). La guarida es un rectángulo con contorno en `wall` y la puerta, una línea de 2 px en `door`.
  - Puntos: cuadrados de 4×4 px en `dot`. Núcleos: círculos de radio 6 que laten (±1,5 px, 600 ms) en `core` con glow.
  - Glotón: **anillo** de radio 9 y trazo 3 px en `player` con glow y un núcleo central de radio 3 que late al comer; al morir, el anillo se encoge a 0 y se desvanece.
  - Espectros: **rombos** de 22×22 px rellenos de su color (`hunter`, `ambusher`, `mirror`, `wanderer`) con glow y dos ojos de 3×3 px en `eye` desplazados 2 px hacia su dirección. Vulnerables: rombo en `fear` (parpadeando a `fearBlink` al final), sin ojos. En la guarida, los que esperan suben y bajan 2 px.
  - Al comer un espectro: 12 partículas de 3 px en su color, 160 px/s, 400 ms, sin glow.
  - Laberinto limpio: las paredes alternan `wall` / `flash` cada 250 ms.
- **Skins (SPEC 10)** en `lib/gloton/skins.ts`: `classic` (default), `neon` y `retro`, con las mismas claves (ver Data model). El motor dibuja siempre desde la skin activa, sin literales de color en `engine.ts`/`entities.ts`, y `setSkin(id)` cambia la paleta sin reiniciar la partida. Glow = `skin.glow` (0 en retro). Contrastes medidos (WCAG 2.x, script en el scratchpad):
  - `player` ≥ 7:1 contra `background`;
  - `hunter`, `ambusher`, `mirror`, `wanderer`, `fear`, `fearBlink`, `dot`, `core`, `wall` y `flash` ≥ 4,5:1 contra `background`;
  - `wallFill`, `door` y `eye` no se exigen como contenido (decoración / relleno).
- **Mando táctil (SPEC 11):** entrada `touch` en el registro con la cruz `▲ ◀ ▼ ▶` (`up`, `left`, `down`, `right`) en el grupo izquierdo, como SNAKE y RANARIA; un toque fija la dirección deseada. El grupo derecho queda vacío. El toque en la pantalla de inicio empieza la partida (`start`).
- **Canvas** de 800×600 lógicos (4:3), escalado por CSS para llenar `.crt-screen`, con el buffer × `devicePixelRatio` (máx. 2).
- `components/games/GlotonGame.tsx` (client, misma estructura que `DueloPixelGame.tsx`) y su entrada `gloton` en el registro, con `next/dynamic` y `ssr: false`, `skins` (swatch: fondo, glotón, cazador) y `touch`.
- **Integración con el Reproductor:**
  - HUD: `Puntuación`, `Vidas` (3 al empezar, hasta 5) y `Nivel` (laberintos limpiados + 1).
  - Pantalla de inicio con `← ↑ → ↓ / WASD MOVER · P PAUSA` y `PULSA ESPACIO PARA EMPEZAR`. El laberinto con sus puntos, el glotón y los espectros en la guarida están dibujados y quietos hasta pulsar ESPACIO.
  - Pausa con `PAUSA`, `P`, `Escape`, `visibilitychange` y `blur`: todo se congela, incluidos los temporizadores.
  - `FIN` o la última vida abren el modal. `JUGAR DE NUEVO` vuelve a la pantalla de inicio.
- **Teclado:** flechas y `WASD` fijan la dirección. ESPACIO solo empieza la partida. `P`/`Escape` piden pausa. Las flechas y ESPACIO no hacen scroll. Las teclas dentro de `input`, `textarea` o `contenteditable` y las que llevan modificadores se ignoran.
- **Catálogo:** una migración nueva pone `accepts_scores = true` en `gloton`. Los textos ya describen el juego (círculo glotón, puntos luminosos, cuatro espectros, una píldora que invierte los papeles: el núcleo) y no cambian, ni el título, el cover, la categoría, el color o el `sort_order`.
- **Guardado de puntuaciones** con el flujo de SPEC 06, sin cambios en `saveScore`, las vistas ni la RLS.

**Out of scope (para specs futuras):**

- Más laberintos o laberintos generados en cada partida.
- Fruta u otros bonus, intermedios entre niveles.
- Espectros que vuelven a la guarida caminando (aquí vuelven al instante).
- Ralentización en el túnel o "atajos" de giro antes del centro.
- Sonido y música.
- Cambiar los textos, el título, el cover o el color de GLOTÓN.
- Cambios en `saveScore`, la RLS o las vistas del leaderboard.
- Tests automatizados.

## Data model

No se crean tablas. Cambia una fila del catálogo y hay estructuras nuevas en memoria.

```sql
-- supabase/migrations/<timestamp>_gloton_accepts_scores.sql
-- GLOTÓN becomes a real game that saves scores (SPEC 16).
update public.games set accepts_scores = true where id = 'gloton';
```

```ts
// components/games/registry.ts (nueva entrada)
gloton: {
  component: dynamic(() => import("./GlotonGame"), { ssr: false }),
  controls: "← ↑ → ↓ / WASD MOVER · P PAUSA",
  startKey: "ESPACIO",
  initialStats: { score: 0, lives: 3, level: 1 },
  touch: {
    left: [
      { action: "up", label: "▲", ariaLabel: "Ir arriba" },
      { ...LEFT, ariaLabel: "Ir a la izquierda" },
      { action: "down", label: "▼", ariaLabel: "Ir abajo" },
      { ...RIGHT, ariaLabel: "Ir a la derecha" },
    ],
    right: [],
  },
  skins: SKIN_IDS.map((id) => {
    const skin = GLOTON_SKINS[id];
    return { id, name: skin.name, swatch: [skin.background, skin.player, skin.hunter] };
  }),
},
```

```ts
// lib/gloton/skins.ts
export interface GlotonSkin extends SkinBase {
  wall: string; // contorno de las paredes y de la guarida
  wallFill: string; // relleno de las paredes (decoración)
  door: string; // puerta de la guarida (decoración)
  flash: string; // paredes al limpiar el laberinto
  dot: string;
  core: string;
  player: string;
  hunter: string;
  ambusher: string;
  mirror: string;
  wanderer: string;
  fear: string; // espectro vulnerable
  fearBlink: string; // parpadeo del final de la vulnerabilidad
  eye: string; // ojos de los espectros (decoración)
}
export const SKINS: Record<SkinId, GlotonSkin>; // classic, neon, retro
```

Paletas (auditadas por `skin-designer` el 2026-12-05; los ratios medidos van en la cabecera de `skins.ts`):

| Clave      | classic   | neon      | retro     |
| ---------- | --------- | --------- | --------- |
| background | `#000000` | `#0a0a0f` | `#050a06` |
| wall       | `#b026ff` | `#00f5ff` | `#2e9e45` |
| wallFill   | `#12001f` | `#04181c` | `#0b1a0e` |
| door       | `#4a4f70` | `#5a2f7a` | `#1a5c29` |
| flash      | `#e6e9ff` | `#e6e9ff` | `#d8ffdb` |
| dot | `#8a8fb5` | `#b4b8d8` | `#6fdc80` |
| core | `#e6e9ff` | `#e6e9ff` | `#d8ffdb` |
| player     | `#f5ff00` | `#f5ff00` | `#d8ffdb` |
| hunter | `#ff006e` | `#ff006e` | `#6fdc80` |
| ambusher   | `#00f5ff` | `#ff8c42` | `#6fdc80` |
| mirror | `#00ff88` | `#c48cff` | `#6fdc80` |
| wanderer | `#ff8c42` | `#00ff88` | `#6fdc80` |
| fear       | `#5c6bff` | `#6a7bff` | `#2e9e45` |
| fearBlink  | `#e6e9ff` | `#e6e9ff` | `#d8ffdb` |
| eye        | `#000000` | `#0a0a0f` | `#050a06` |
| glow       | 10        | 16        | 0         |

```ts
// lib/gloton/constants.ts
export const W = 800;
export const H = 600;
export const TILE = 24;
export const COLS = 31;
export const ROWS = 23;
export const ORIGIN_X = 28;
export const ORIGIN_Y = 24;
// Generated once (symmetric seeded spanning tree + loops, no dead ends), then fixed.
export const MAZE: readonly string[] = [
  "###############################",
  "#o......#.............#......o#",
  "#.###.#.#.###.###.###.#.#.###.#",
  "#.#...#.#.............#.#...#.#",
  "#.#.###.#.#.#.#.#.#.#.#.###.#.#",
  "#.#.#.......#.....#.......#.#.#",
  "#.#.#.#.#.###.#.#.###.#.#.#.#.#",
  "#...#.......#.....#.......#...#",
  "#####.#.###.###.###.###.#.#####",
  "#..........         ..........#",
  "#.#.###.#.# DDDDDDD #.#.###.#.#",
  "T.......#.. DDDDDDD ..#.......T",
  "#.#.###.#.# DDDDDDD #.#.###.#.#",
  "#.......#.#         #.#.......#",
  "#.###.#.#.#.#.#.#.#.#.#.#.###.#",
  "#...#.....#.#.. ..#.#.....#...#",
  "#.#.#.#.###.#.#.#.#.###.#.#.#.#",
  "#.#...........#.#...........#.#",
  "#.###.#.#.#.#.#.#.#.#.#.#.###.#",
  "#.........#.........#.........#",
  "#.#####.#.###.#.#.###.#.#####.#",
  "#o...........................o#",
  "###############################",
];
export const PLAYER_START = { c: 15, r: 15 } as const;
export const DEN_EXIT = { c: 15, r: 9 } as const;
export const DEN = { c0: 12, r0: 10, c1: 18, r1: 12 } as const;
export const BASE_PLAYER_SPEED = 8; // casillas/s
export const PLAYER_SPEED_STEP = 0.25;
export const MAX_PLAYER_SPEED = 9;
export const BASE_CHASER_SPEED = 6.2;
export const CHASER_SPEED_STEP = 0.3;
export const MAX_CHASER_SPEED = 8.8;
export const FEAR_SPEED = 4.5;
export const BASE_FEAR_MS = 7000;
export const FEAR_STEP_MS = 600;
export const MIN_FEAR_MS = 2000;
export const FEAR_BLINK_MS = 1500;
export const FEAR_BLINK_PERIOD_MS = 150;
export const MODE_CYCLE_MS = [6000, 20000, 6000, 20000, 4000]; // dispersión, caza, …; después caza
export const RELEASE_MS = [0, 4000, 8000, 12000];
export const RESPAWN_MS = 3000;
export const AMBUSH_AHEAD = 4;
export const MIRROR_NEAR = 2;
export const HIT_DIST = 18; // px
export const DOT_POINTS = 10;
export const CORE_POINTS = 50;
export const CHASER_POINTS = 200; // × 2^k
export const CLEAR_POINTS = 1000; // × nivel
export const EXTRA_LIFE_EVERY = 10_000;
export const START_LIVES = 3;
export const MAX_LIVES = 5;
export const INTRO_MS = 1000;
export const DEATH_MS = 1200;
export const CLEAR_MS = 1500;
export const CLEAR_BLINK_MS = 250;
export const PARTICLES = 12;
export const PARTICLE_SPEED = 160;
export const PARTICLE_MS = 400;
export const STEP_MS = 8;
export const MAX_DT_MS = 50;
export const MAX_SCORE = 9_999_999;
// Colors live in lib/gloton/skins.ts (SPEC 10), never in constants/engine/entities.
```

```ts
// lib/gloton/entities.ts — tipos y funciones puras
export type Dir = "up" | "down" | "left" | "right";
export const DIRS: Record<Dir, { dx: number; dy: number }>;
export function opposite(d: Dir): Dir;
export type Cell = "#" | "." | "o" | " " | "T" | "D";
export function parseMaze(): Cell[][]; // copia nueva de MAZE (la partida come puntos)
export function isOpen(maze: Cell[][], c: number, r: number): boolean; // fuera de la rejilla en la fila del túnel = abierto
export function wrapCol(c: number): number;
export interface Mover {
  c: number;
  r: number;
  dir: Dir | null;
  p: number;
}
export function moverPos(m: Mover): { x: number; y: number }; // centro en px lógicos
export type ChaserKind = "hunter" | "ambusher" | "mirror" | "wanderer";
export function chooseDir(
  maze: Cell[][],
  m: Mover,
  target: { c: number; r: number } | null,
  rand: () => number,
): Dir | null;
export function playerSpeed(level: number): number;
export function chaserSpeed(level: number): number;
export function fearMs(level: number): number;
export function chaserPoints(k: number): number; // 200 × 2^k
export function countPellets(maze: Cell[][]): number;
```

```ts
// lib/gloton/engine.ts
export type GlotonPhase = "ready" | "playing" | "gameover";
export interface GlotonCallbacks {
  onStats(stats: { score: number; lives: number; level: number }): void; // solo cuando cambia
  onStart(): void; // ready → playing (ESPACIO o "start")
  onGameOver(finalScore: number): void; // una sola vez
  onPauseToggle(): void; // P / Escape
  skin?: SkinId;
}
export interface GlotonGame extends GameInput {
  setPaused(paused: boolean): void;
  reset(): void;
  setSkin(id: SkinId): void;
  destroy(): void; // idempotente
}
export function createGlotonGame(
  canvas: HTMLCanvasElement,
  callbacks: GlotonCallbacks,
): GlotonGame;
```

Convenciones (las mismas de SPEC 14 y 15):

- **Fase `ready`:** laberinto lleno, glotón en su casilla, espectros en la guarida. ESPACIO (`Space`) o la acción `start` llaman a `onStart` y pasan a `playing` con la espera `INTRO_MS`.
- **Fase `playing`:** sub-estado `intro` | `run` | `dying` | `clearing`. Cada frame recorta `dt` a `MAX_DT_MS`; en `run` avanza modos, salidas, vulnerabilidad y movimiento en `ceil(dt / 8)` sub-pasos con choques en cada uno; avanza partículas y animaciones; `emitStats()`.
- **Fase `gameover`:** `onGameOver` una vez (flag `gameOverSent`); el motor deja de procesar la entrada; el último frame queda dibujado.
- **Entrada:** `keydown`/`keyup` en `window` con `e.code`; flechas y `KeyW/A/S/D` → `up/left/down/right` (fijan la dirección deseada en `press`), `Space` → `start` solo en `ready`. `GameInput` (`press`, `release`, `releaseAll`) compartido con el mando. `preventDefault()` solo en flechas y ESPACIO, solo en `ready`/`playing` sin pausa. `P`/`Escape` → `onPauseToggle` solo si `!e.repeat`. `reset()` borra la dirección deseada.
- **Tiempo:** al reanudar o tras `reset()`, `lastTime = null`. Todos los temporizadores son ms de juego.
- **Azar:** `Math.random` para el errante, los vulnerables y las partículas.
- **Puntuación:** toda suma pasa por `addScore(n)`, que satura en `MAX_SCORE` y da las vidas extra.
- **Dibujo:** todos los colores salen de la skin. Cada `draw()` empieza con `setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0)` y `shadowBlur = 0`. Orden: fondo, relleno de paredes, contorno de paredes (un trazo), guarida y puerta, puntos, núcleos, espectros, glotón, partículas. El canvas no dibuja puntuación, vidas, nivel, `PAUSA`, `LISTO` ni `GAME OVER`.

## Estructura de archivos

```
lib/gloton/constants.ts          (nuevo)
lib/gloton/entities.ts           (nuevo: tipos y funciones puras)
lib/gloton/skins.ts              (nuevo: classic, neon, retro)
lib/gloton/engine.ts             (nuevo: createGlotonGame)
components/games/GlotonGame.tsx  (nuevo, client)
components/games/registry.ts     (modificado: entrada gloton con skins y touch)
supabase/migrations/<timestamp>_gloton_accepts_scores.sql (nuevo)
```

`GamePlayer`, `TouchPad`, `types.ts`, `lib/skins.ts`, `lib/input.ts`, los motores de los demás juegos, `saveScore`, `lib/catalog.ts`, `lib/scores.ts` y `app/globals.css` (el cover `cover-glot` ya existe) no cambian. No se crea `public/games/gloton/`.

## Implementation plan

1. `npm run build` pasa antes de empezar (no hay APIs de Next nuevas respecto de SPEC 15).
2. Crear `lib/gloton/constants.ts` (con `MAZE`), `entities.ts` (laberinto, movimiento, elección de dirección, curvas por nivel, puntos) y `skins.ts` con las paletas medidas y los ratios en la cabecera. `npx tsc --noEmit` y `npm run lint` pasan.
3. Crear `lib/gloton/engine.ts`: estado encapsulado, loop rAF con tope de `dt` y sub-pasos, fases y sub-estados, entrada, glotón, espectros (modos, objetivos, guarida, vulnerabilidad), choques, puntuación con tope y vidas extra, niveles, `GameInput`, `setPaused`, `reset`, `setSkin`, `destroy`, y el dibujo completo desde la skin. `npm run lint` pasa.
4. Crear `components/games/GlotonGame.tsx` y la entrada `gloton` del registro. `npm run build` y `npm run lint` pasan.
5. Aplicar la migración `gloton_accepts_scores` con el MCP de Supabase (`apply_migration`) y crear el archivo local con la versión que devuelve `list_migrations`. `get_advisors` (security) sin alertas nuevas.
6. Auditorías de `/spec-impl-game`: `skin-designer` y después `mobile-porter`.
7. Verificar los criterios de aceptación (navegador y simulación del motor en Node). `npm run build` y `npm run lint` pasan.

## Acceptance criteria

- [x] `npm run build` y `npm run lint` terminan sin errores.
- [x] `/games/gloton/play` muestra el laberinto con contorno violeta, los puntos, los 4 núcleos en las esquinas, el anillo amarillo del glotón y los 4 rombos en la guarida, más la pantalla de inicio con `← ↑ → ↓ / WASD MOVER · P PAUSA` y `PULSA ESPACIO PARA EMPEZAR`.
- [x] Nada se mueve hasta pulsar ESPACIO; tras 1 s los espectros empiezan a salir de la guarida, uno cada 4 s.
- [x] El HUD muestra `Puntuación` 0, `Vidas` 3 y `Nivel` `01`.
- [x] Las flechas y `WASD` mueven al glotón por los pasillos: gira en los cruces (también si se pulsa antes de llegar), no atraviesa paredes, se detiene contra una pared e invierte el sentido al instante. El túnel de la fila central lo lleva al otro lado.
- [x] Cada punto suma 10 y desaparece; cada núcleo suma 50 y vuelve vulnerables a los espectros (color `fear`, más lentos, parpadeo al final).
- [x] Comer espectros vulnerables suma 200, 400, 800 y 1600 con el mismo núcleo; el espectro comido reaparece en la guarida y vuelve a salir a los 3 s.
- [x] Chocar con un espectro normal resta 1 en `Vidas`, el anillo se encoge y todos vuelven a su posición; los puntos comidos siguen comidos.
- [x] Al comer todo, las paredes parpadean, se suma `1000 × nivel`, `Nivel` sube en 1 y el laberinto se rellena.
- [x] Cada 10.000 puntos `Vidas` sube en 1, hasta 5. _(verificado en la simulación en Node con el umbral reducido: 3→4→5 y se queda en 5)_
- [x] Los cuatro espectros se comportan distinto (cazador, emboscador, espejo, errante) y alternan dispersión y caza.
- [x] Al perder la última vida se abre `FIN DEL JUEGO`; ESPACIO no reinicia la partida.
- [x] El canvas no dibuja puntuación, vidas, nivel, `PAUSA` ni `GAME OVER`.
- [x] Las flechas y ESPACIO no hacen scroll.
- [x] `PAUSA`, `P` y `Escape` congelan y reanudan sin saltos; cambiar de pestaña deja `EN PAUSA`.
- [x] `FIN` abre el modal con la puntuación actual; en el modal se escriben iniciales (incluidas `W`, `A`, `S`, `D`) sin mover al glotón.
- [x] `JUGAR DE NUEVO` vuelve a la pantalla de inicio con `Puntuación` 0, `Vidas` 3, `Nivel` `01` y el laberinto lleno.
- [x] Navegar a `/games` y volver da una partida nueva sin errores en consola; recargar no da warnings de hidratación.
- [x] Nítido y en 4:3 a 1440 px y 375 px de ancho.
- [x] El selector de skin ofrece CLÁSICO, NEÓN y RETRO; cambiar de skin en plena partida no la reinicia y persiste al recargar (`av:skin:gloton`).
- [x] La cabecera de `lib/gloton/skins.ts` registra los ratios medidos y cumplen los mínimos; `engine.ts` y `entities.ts` no contienen literales de color.
- [x] En emulación móvil aparece el mando con la cruz `▲ ◀ ▼ ▶`; tocar la pantalla de inicio empieza la partida y cada botón cambia la dirección.
- [x] Los otros 7 juegos reales se comportan igual que antes. Ya no queda ningún juego simulado en el catálogo; el modo demo sigue en el código para ids sin motor.
- [x] La migración aparece en `list_migrations`; `select id, accepts_scores from games where id = 'gloton'` da `true`; textos, cover, color, categoría y `sort_order` 4 no cambian.
- [x] `get_advisors` (security) no reporta alertas nuevas.
- [ ] Tras guardar una puntuación aparece en `/games/gloton` y en la pestaña GLOTÓN de `/hall-of-fame`. _(no verificado: no se guardan puntuaciones de prueba en la base real; el modal muestra el guardado real, sin modo demo)_

## Decisions

Todas las decisiones fueron tomadas por **nightly-game-builder (opción recomendada)**, sin supervisión.

- **Yes:** conectar a la entrada `gloton` existente (mismo id, cover, color y `sort_order`). Decidido por nightly-game-builder (opción recomendada): reutiliza cover y textos, como ROCAS y SPEC 14/15.
- **No:** corregir textos. Decidido por nightly-game-builder (opción recomendada): `short` y `long` describen exactamente el juego (círculo glotón, puntos luminosos, cuatro espectros, píldora que invierte los papeles = núcleo).
- **Yes:** un laberinto fijo de 31×23 generado una vez con semilla (simétrico, sin callejones sin salida, 358 puntos) y guardado como texto. Decidido por nightly-game-builder (opción recomendada): es original por construcción y verificable (conexo, sin callejones); generar uno por partida haría el leaderboard menos comparable.
- **Yes:** glotón como anillo y espectros como rombos con ojos; comportamientos cazador / emboscador / espejo / errante, sin nombres. Decidido por nightly-game-builder (opción recomendada): cuidado de originalidad que pidió el `game-planner`; el género queda reconocible sin copiar personajes ni siluetas.
- **Yes:** ciclo de dispersión y caza. Sin él los cuatro espectros juntos son injugables al principio; da respiros predecibles.
- **Yes:** los espectros comidos vuelven a la guarida al instante (sin caminar). Decidido por nightly-game-builder (opción recomendada): mucho más simple y sin efecto en la puntuación; el regreso caminando queda fuera de scope.
- **Yes:** movimiento por casillas con dirección deseada recordada y giro solo en el centro. Es el control más predecible con teclado y con el mando táctil (cruz como SNAKE/RANARIA).
- **Yes:** puntuación 10 / 50 / 200·2^k / 1000·nivel y vida extra cada 10.000 (máx. 5). Una partida buena de 3–4 laberintos ronda los 25.000–40.000 puntos; el tope de 9.999.999 no se alcanza en la práctica pero está.
- **Yes:** sin texto `LISTO` en el canvas: la espera de 1 s con todo quieto marca el arranque. El contrato prohíbe textos de estado en el canvas.
- **Yes:** 3 skins con contraste medido (SPEC 10). En `retro` los 4 espectros comparten `#6fdc80` (se distinguen por comportamiento y posición, como en SPEC 14/15).
- **Yes:** en `neon`, `core` `#e6e9ff` y `dot` `#b4b8d8`; en `retro`, espectros `#6fdc80`. Corregido por `skin-designer` en la auditoría: el `core` neón era idéntico al errante (`#00ff88`) y en `retro` el cazador y el errante quedaban a 1,11–1,14:1 del glotón.
- **Yes:** ESPACIO como tecla de inicio, como los demás juegos; no tiene otra función durante el juego.
- **Yes:** migración aplicada con el MCP de Supabase (`apply_migration`). Decidido por nightly-game-builder: es la vía del flujo nocturno.
- **No:** sonido y fruta. Fuera de scope.

## Risks

| Risk                                                    | Mitigation                                                                                                                             |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Loops o listeners duplicados con Strict Mode o Activity | `destroy()` idempotente y un motor por montaje.                                                                                        |
| Teclas `WASD` capturadas al escribir las iniciales      | Se ignoran `input`, `textarea` y `contenteditable`; en `gameover` y en pausa el motor no procesa la entrada.                           |
| Un espectro "atraviesa" al glotón en un frame largo     | Tope de `dt` de 50 ms y sub-pasos de 8 ms (a 9 casillas/s, 1,7 px por sub-paso frente a 18 px de choque).                              |
| Dificultad mal calibrada                                | Todos los valores en `constants.ts`; se verifica con una simulación en Node con un bot. Palancas: velocidades, `RELEASE_MS`, `fearMs`. |
| Glow de cientos de segmentos de pared                   | Las paredes se trazan en un único `path` con un solo `stroke` (una sola sombra por frame).                                             |
| El catálogo cacheado sigue en modo demo                 | `rm -rf .next` antes del build de verificación posterior a la migración.                                                               |
| Puntuaciones de prueba en la base real                  | El turno nocturno no guarda puntuaciones; el guardado real lo verifica el usuario.                                                     |

## What is **not** in this spec

- Más laberintos o laberintos por partida.
- Fruta, bonus o intermedios.
- Regreso caminando de los espectros comidos.
- Ralentización en el túnel o giros anticipados.
- Sonido y música.
- Cambios en los textos, título, cover o color.
- Cambios en el guardado, la RLS o las vistas.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
