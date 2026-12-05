# SPEC — INVASORES (variante CROMA) jugable: juego nuevo de fixed shooter por oleadas con colores en el Reproductor con leaderboard real

> **Status:** Draft
> **Depends on:** SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-04
> **Game jam:** SHOOTER · fixed shooter por oleadas
> **Catalog id:** `invasores` (la fila ya existe; al pasar por `/add-game` se implementa con este id y solo hace falta la migración `accepts_scores = true`)
> **Objective:** Crear INVASORES en su variante CROMA, un fixed shooter por oleadas en el que el cañón cambia entre tres colores y solo destruye a los enemigos de su color, con una cadena de aciertos que multiplica la puntuación, y montarlo en `/games/invasores/play` como juego real del Reproductor, con puntuaciones guardadas en el leaderboard.

## Por qué existe esta spec

`invasores` (título INVASORES, SHOOTER, `cover-invaders`, color green, `sort_order` 5) es hoy un juego simulado: los puntos suben solos y el modal muestra `MODO DEMO · ESTA PUNTUACIÓN NO SE GUARDA`. Su texto de catálogo ya describe un fixed shooter por oleadas ("Olas de pixeles hostiles descienden formación tras formación. Mueve tu cañón en horizontal y abre fuego con precisión, antes de que toquen la superficie."). El `game-planner` lo recomendó como el siguiente juego a convertir (encaje 26/30): deja el catálogo en 2 ARCADE, 1 PUZZLE y 2 SHOOTER, y su mecánica (cañón fijo contra formación) es distinta de ROCAS.

Esta spec sale de la game jam "SHOOTER · fixed shooter por oleadas" y es una de sus tres variantes. CROMA interpreta el tema añadiendo una segunda decisión a cada disparo: el color. El cañón alterna entre cyan, magenta y amarillo; un disparo del color del enemigo lo destruye y alarga la cadena (hasta ×8), y uno de otro color rebota, rompe la cadena y provoca una represalia. Al pasar por `/add-game`, se implementa con el **id de catálogo `invasores`**: la carpeta `specs/game-jam/invasores-croma/` es solo el nombre de la propuesta.

No hay código de referencia en `references/started-games/` (las tres fuentes ya están portadas). Es un juego nuevo, así que esta spec define todo el diseño: formación, colores, camaleones, cadena, bonus, curva de dificultad y fin de partida. Todo se dibuja con vectores en el canvas; no se usa ningún sprite ni se imita ningún juego comercial (sin criaturas pixeladas, sin barreras, sin nave misteriosa, sin marcha por pasos, sin absorción de balas por polaridad).

La plataforma ya está generalizada desde SPEC 07 (`PlayableGameEntry`, `lives`/`level` opcionales): esta spec no toca `GamePlayer` ni `types.ts`.

## Scope

**In:**

- **Juego nuevo en TypeScript** en `lib/invasores/`: cañón con color, disparos, formación, enemigos de color, camaleones, cadena y partículas, más un motor `createInvasoresGame(canvas, callbacks)` sin estado global.
- **Reglas:**
  - Canvas lógico de 800×600. La superficie es una línea en `y = 560`.
  - **Cañón** de 48×24 px con la base en `y = 552`, centrado en `x = 400` al empezar y en color cyan. Se mueve en horizontal a 380 px/s con `←`/`→` o `A`/`D`; su centro queda dentro de `[24, 776]`. Hitbox de 40×18 px, centrada en horizontal y alineada con la base.
  - **Color del cañón:** `Z` lo pone cyan, `X` magenta y `C` amarillo, al instante. Los disparos ya lanzados conservan su color.
  - **Disparo propio:** mantener ESPACIO dispara uno cada 260 ms, con como máximo 2 en pantalla. Sale del centro superior del cañón con el color actual, mide 3×14 px y sube a 620 px/s.
  - **Formación:** grilla de `columnas × filas` con separación de 58 px entre centros de columna y 44 px entre filas. Columnas `min(7 + floor((oleada − 1) / 3), 10)`, filas `min(3 + floor((oleada − 1) / 2), 5)`. El borde superior de la fila 0 empieza en `y = 70` (`originY`) y la grilla está centrada en `x = 400`.
  - **Enemigos normales:** 28×24 px, 1 impacto, 10 puntos de base, de un color fijo: cyan (hexágono), magenta (rombo) o amarillo (triángulo invertido).
  - **Patrón de color:** oleada 1, por filas (`PALETTE[fila mod 3]`, fila 0 cyan); oleada 2, por columnas (`PALETTE[columna mod 3]`); desde la oleada 3, al azar uniforme por enemigo.
  - **Camaleones:** desde la oleada 6, `floor(enemigos × min(0,10 + 0,05 × (oleada − 6), 0,45))` enemigos elegidos al azar son camaleones: círculo de 26 px, 1 impacto, 25 puntos de base. Su color rota cyan → magenta → amarillo cada 2000 ms, con una fase inicial al azar en `[0, 2000)` ms y un aviso de 300 ms antes de cada cambio. Se evalúan con su color en el momento del impacto.
  - **Acierto:** si el color del disparo coincide con el del enemigo, el enemigo se destruye y se suma `base × cadena × oleada`.
  - **Rebote:** si no coincide, el disparo desaparece, el enemigo no recibe daño y destella en blanco 120 ms, la cadena vuelve a 0 y ese enemigo dispara al instante (fuera del temporizador de fuego).
  - **Fallo:** un disparo que sale por arriba sin tocar nada pone la cadena a 0, solo si se lanzó con enemigos activos (no durante la materialización ni entre oleadas).
  - **Cadena:** `k` = aciertos seguidos. El acierto número `k` (contándose a sí mismo) multiplica por `min(1 + floor((k − 1) / 5), 8)`. Se pone a 0 con un rebote, un fallo o al perder una vida.
  - **Color limpio:** al destruir el último enemigo normal de un color (si la oleada empezó con al menos uno de ese color) se suma `100 × oleada`. Los camaleones no cuentan.
  - **Oleada perfecta:** si la cadena no se puso a 0 desde que la oleada se materializó hasta que se limpió, se suma `1000 × oleada`.
  - **Descenso por pulsos:** cada `max(2400 − 120 × (oleada − 1), 960)` ms, `originY` aumenta 12 px, animado de forma lineal en 200 ms.
  - **Vaivén:** desplazamiento horizontal `60 × sin(2π × t / 4000)` px, con `t` el tiempo de juego de la oleada.
  - **Fuego enemigo:** cada `max(1500 − 80 × (oleada − 1), 540)` ms dispara un enemigo vivo elegido al azar (uniforme). El disparo enemigo mide 4×12 px, sale del centro inferior del tirador, baja a `min(200 + 10 × (oleada − 1), 320)` px/s y atraviesa a los demás enemigos. Las represalias usan la misma velocidad.
  - **Vidas:** 3 al empezar. Un disparo enemigo que toca la hitbox del cañón quita 1 vida, borra los disparos enemigos, pone la cadena a 0 y da 1500 ms de invulnerabilidad. Cada 20.000 puntos se gana 1 vida, hasta un máximo de 5.
  - **Fin de partida:** al perder la última vida, o cuando el borde inferior del enemigo vivo más bajo llega a `y = 530` (invasión), aunque queden vidas.
  - **Oleadas:** al limpiar una oleada hay una pausa de 1200 ms y luego aparece la siguiente. Durante los primeros 600 ms de cada oleada los enemigos se materializan: no se mueven, no disparan, no tienen colisión y los camaleones no rotan. `Nivel` = número de oleada; sube al aparecer la oleada nueva. Las oleadas no terminan nunca; desde la 13 todos los valores están en su tope.
  - Tope de puntuación de 9.999.999 en el motor y tope de `dt` de 50 ms. Los disparos se mueven en sub-pasos de como máximo 4 ms.
- **Paleta neón del Vault** sobre negro, con vectores:
  - Fondo `#000` con 60 estrellas fijas de 1–2 px en `--ink-faint` `#4a4f70`, reubicadas al azar en cada `reset()`.
  - Superficie: línea de 2 px en `y = 560` en `--line` `rgba(0, 245, 255, 0.18)`.
  - Cañón del color actual (cyan `#00f5ff`, magenta `#ff006e` o amarillo `#f5ff00`) con glow 12 del mismo color: base trapezoidal de 48×14 px y cañón de 8×10 px. Al cambiar de color, un anillo de radio 30 px del color nuevo se expande y desvanece en 150 ms, sin glow. Al recibir un impacto, blanco `--ink` `#e6e9ff` 150 ms y parpadeo durante la invulnerabilidad (alfa 0,35 / 1 cada 100 ms).
  - Disparo propio del color con que se lanzó, con glow 8 del mismo color.
  - Enemigos normales: contorno de 2 px y relleno al 25 % de su color, glow 8. Cyan = hexágono plano, magenta = rombo, amarillo = triángulo invertido.
  - Camaleón: círculo de 26 px de su color actual con un anillo exterior `--ink` que se vacía en 2000 ms; en los 300 ms de aviso el anillo toma el color siguiente y parpadea cada 75 ms.
  - Rebote: el enemigo en `--ink` 120 ms y una chispa de 4 líneas de 6 px en el punto de impacto, sin glow.
  - Disparo enemigo naranja `#ff7700`, sin glow.
  - Explosión: 8 partículas de 3 px del color del enemigo, a 120 px/s, que se desvanecen en 300 ms, sin glow.
  - Indicador de cadena: `CADENA k ×m` (p. ej. `CADENA 23 ×5`, con `k` los aciertos seguidos y `m` el multiplicador del próximo acierto) en `14px monospace` en `(12, 586)`, en `--ink-dim` `#8a8fb5`, con el multiplicador en amarillo desde ×2. Al ponerse a 0, el texto se dibuja en magenta 300 ms.
  - Leyenda de color: tres cuadrados de 14×14 px en `x = 676`, `712` y `748`, `y = 578`, en cyan, magenta y amarillo, con `Z`, `X` y `C` en `--ink-faint` a la derecha de cada uno; el activo con borde `--ink` de 2 px.
  - Materialización: alfa de 0 a 1 en 600 ms al aparecer cada oleada.
- **Canvas** de 800×600 lógicos, que ya es 4:3, escalado por CSS para llenar `.crt-screen`, con el buffer multiplicado por `devicePixelRatio` (máx. 2).
- `components/games/InvasoresGame.tsx` (client) y su entrada `invasores` en el registro, con `next/dynamic` y `ssr: false`.
- **Integración con el Reproductor:**
  - HUD: `Puntuación`, `Vidas` (3 al empezar, hasta 5) y `Nivel` (la oleada real).
  - Pantalla de inicio con `← → / A D MOVER · Z X C COLOR · ESPACIO DISPARAR · P PAUSA` y `PULSA ESPACIO PARA EMPEZAR`. La oleada 1 (filas cyan, magenta y amarilla) y el cañón cyan están dibujados y quietos hasta pulsar ESPACIO.
  - Pausa con `PAUSA`, `P`, `Escape`, `visibilitychange` y `blur`. Pulsos, vaivén, camaleones, fuego, invulnerabilidad y animaciones se congelan.
  - `FIN`, la última vida o la invasión abren el modal. `JUGAR DE NUEVO` vuelve a la pantalla de inicio.
- **Teclado:**
  - `←`/`→` y `A`/`D` mueven el cañón mientras se mantienen. `Z`, `X` y `C` cambian el color en `keydown`. ESPACIO empieza la partida y, en `playing`, dispara mientras se mantiene. `P`/`Escape` piden pausa.
  - Las flechas y ESPACIO no hacen scroll.
  - Las teclas dentro de `input`, `textarea` o `contenteditable` y las que llevan modificadores se ignoran.
- **Catálogo:** una migración nueva pone `accepts_scores = true` en `invasores`. El título `INVASORES`, los textos, el cover `cover-invaders`, la categoría SHOOTER, el color green y el `sort_order` 5 no cambian.
- **Guardado de puntuaciones** con el flujo de SPEC 06, sin cambios en `saveScore`, las vistas ni la RLS.

**Out of scope (para specs futuras):**

- Sprites o cualquier asset externo.
- Controles táctiles o por ratón.
- Sonido y música.
- Barreras, nave bonus, power-ups, picados de enemigos, absorción de disparos por color.
- Modos de accesibilidad de color más allá de las formas (paletas alternativas).
- Modo de dos jugadores.
- Cambiar el título, los textos, el cover o el color de INVASORES.
- Cambios en `saveScore`, la RLS o las vistas del leaderboard.
- Tests automatizados.

## Data model

No se crean tablas. Cambia una fila del catálogo y hay estructuras nuevas en memoria.

```sql
-- supabase/migrations/<timestamp>_invasores_accepts_scores.sql
-- INVASORES (variante CROMA) becomes a real game that saves scores.
-- The row already exists; title, texts, cover, color, category and sort_order stay.
update public.games
set accepts_scores = true
where id = 'invasores';
```

```ts
// components/games/registry.ts (nueva entrada)
invasores: {
  component: dynamic(() => import("./InvasoresGame"), { ssr: false }),
  controls: "← → / A D MOVER · Z X C COLOR · ESPACIO DISPARAR · P PAUSA",
  startKey: "ESPACIO",
  initialStats: { score: 0, lives: 3, level: 1 },
},
```

```ts
// lib/invasores/constants.ts
export const W = 800;
export const H = 600;
export const SURFACE_Y = 560;
export const INVASION_Y = 530; // borde inferior del enemigo más bajo ≥ esto → fin de partida
export const CANNON = {
  w: 48,
  h: 24,
  bottom: 552,
  speed: 380, // px/s
  minX: 24, // centro
  maxX: 776,
  startX: 400,
} as const;
export const CANNON_HITBOX = { w: 40, h: 18 } as const;
export const SHOT = {
  w: 3,
  h: 14,
  speed: 620,
  cooldownMs: 260,
  max: 2,
} as const;
export const ENEMY_SHOT = { w: 4, h: 12 } as const;
export const ENEMY = { w: 28, h: 24, points: 10 } as const;
export const CHAMELEON = {
  size: 26,
  points: 25,
  cycleMs: 2000,
  warnMs: 300,
  fromWave: 6,
  baseRatio: 0.1,
  ratioStep: 0.05,
  maxRatio: 0.45,
} as const;
export const PALETTE = ["cyan", "magenta", "yellow"] as const;
export const FORMATION = {
  centerX: 400,
  spacingX: 58,
  spacingY: 44,
  startY: 70,
  swayAmp: 60, // px
  swayMs: 4000,
} as const;
export const BASE_COLS = 7;
export const MAX_COLS = 10;
export const COLS_EVERY = 3; // oleadas por columna extra
export const BASE_ROWS = 3;
export const MAX_ROWS = 5;
export const ROWS_EVERY = 2;
export const PULSE_DROP = 12; // px
export const PULSE_ANIM_MS = 200;
export const BASE_PULSE_MS = 2400;
export const PULSE_STEP_MS = 120;
export const MIN_PULSE_MS = 960;
export const BASE_FIRE_MS = 1500;
export const FIRE_STEP_MS = 80;
export const MIN_FIRE_MS = 540;
export const BASE_ENEMY_SHOT_SPEED = 200; // px/s
export const ENEMY_SHOT_STEP = 10;
export const MAX_ENEMY_SHOT_SPEED = 320;
export const CHAIN_STEP = 5; // aciertos por escalón de multiplicador
export const MAX_CHAIN_MULT = 8;
export const COLOR_CLEAR_BONUS = 100; // × oleada
export const PERFECT_WAVE_BONUS = 1000; // × oleada
export const MISMATCH_FLASH_MS = 120;
export const CHAIN_BREAK_FLASH_MS = 300;
export const COLOR_RING_MS = 150;
export const START_LIVES = 3;
export const MAX_LIVES = 5;
export const EXTRA_LIFE_EVERY = 20_000;
export const INVULN_MS = 1500;
export const BLINK_MS = 100;
export const HIT_FLASH_MS = 150;
export const SPAWN_FADE_MS = 600;
export const WAVE_GAP_MS = 1200;
export const EXPLOSION_MS = 300;
export const EXPLOSION_PARTICLES = 8;
export const PARTICLE_SPEED = 120; // px/s
export const STAR_COUNT = 60;
export const PHYSICS_STEP_MS = 4;
export const MAX_DT_MS = 50;
export const MAX_SCORE = 9_999_999;
export const COLORS = {
  background: "#000",
  star: "#4a4f70",
  line: "rgba(0, 245, 255, 0.18)",
  cyan: "#00f5ff",
  magenta: "#ff006e",
  yellow: "#f5ff00",
  ink: "#e6e9ff",
  inkDim: "#8a8fb5",
  inkFaint: "#4a4f70",
  enemyShot: "#ff7700",
} as const;
```

```ts
// lib/invasores/entities.ts — tipos y funciones puras
export type Hue = (typeof PALETTE)[number]; // "cyan" | "magenta" | "yellow"
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Enemy {
  col: number;
  row: number;
  hue: Hue; // en camaleones, el color actual
  chameleon: boolean;
  cycleMs: number; // camaleones: ms dentro del ciclo actual
  alive: boolean;
  flashMs: number; // > 0 tras un rebote
}
export interface Formation {
  wave: number;
  cols: number;
  rows: number;
  originY: number;
  dropTarget: number; // originY al que llega el pulso en curso
  pulseMs: number; // ms hasta el próximo pulso
  swayT: number; // ms
  fadeMs: number; // > 0 mientras se materializa
  initialHues: Set<Hue>; // colores de enemigos normales al empezar la oleada
  clean: boolean; // la cadena no se rompió en esta oleada
  enemies: Enemy[];
}
export interface Shot {
  x: number;
  y: number;
  vy: number;
  hue: Hue | null; // null = disparo enemigo
  counts: boolean; // propio: se lanzó con enemigos activos (su fallo rompe la cadena)
}
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  elapsed: number; // ms
}
export function waveCols(wave: number): number; // min(7 + floor((wave − 1) / 3), 10)
export function waveRows(wave: number): number; // min(3 + floor((wave − 1) / 2), 5)
export function pulseIntervalMs(wave: number): number; // max(2400 − 120·(wave − 1), 960)
export function fireIntervalMs(wave: number): number; // max(1500 − 80·(wave − 1), 540)
export function enemyShotSpeed(wave: number): number; // min(200 + 10·(wave − 1), 320)
export function chameleonCount(wave: number, total: number): number; // 0 antes de la 6
export function buildFormation(wave: number, rand: () => number): Formation;
// patrón: oleada 1 por filas, 2 por columnas, 3+ al azar; camaleones al azar desde la 6
export function nextHue(h: Hue): Hue; // cyan → magenta → yellow → cyan
export function chainMult(k: number): number; // min(1 + floor((k − 1) / 5), 8); k ≥ 1
export function swayOffset(f: Formation): number; // 60·sin(2π·swayT / 4000)
export function enemyRect(f: Formation, e: Enemy): Rect;
// centro x = 400 + swayOffset + (col − (cols − 1) / 2)·58; y = originY + row·44
export function lowestBottom(f: Formation): number | null;
export function overlaps(a: Rect, b: Rect): boolean;
```

```ts
// lib/invasores/engine.ts
export type InvasoresPhase = "ready" | "playing" | "gameover";

export interface InvasoresCallbacks {
  onStats(stats: { score: number; lives: number; level: number }): void; // solo cuando cambia algún valor
  onStart(): void; // ready → playing (ESPACIO)
  onGameOver(finalScore: number): void; // una sola vez
  onPauseToggle(): void; // P / Escape
}

export interface InvasoresGame {
  setPaused(paused: boolean): void; // congela update() y la entrada; el último frame queda dibujado
  reset(): void; // partida nueva en fase "ready"
  destroy(): void; // cancela rAF y elimina todos los listeners; idempotente
}

export function createInvasoresGame(
  canvas: HTMLCanvasElement,
  callbacks: InvasoresCallbacks,
): InvasoresGame;
```

Convenciones:

- **Fase `ready`:** se dibujan las estrellas, la superficie, el cañón cyan centrado, el indicador `CADENA 0 ×1`, la leyenda de color con cyan activo y la oleada 1 materializada y quieta. ESPACIO llama a `onStart`, pasa a `playing` y arranca la materialización de 600 ms. Esa pulsación no dispara: `spaceArmed` se activa con el primer `keyup` de ESPACIO tras `onStart`. `Z`/`X`/`C` no hacen nada en `ready`.
- **Fase `playing`:** cada frame se recorta `dt` a `MAX_DT_MS`. El orden es:
  1. Mover el cañón y recortar su centro a `[24, 776]`.
  2. Bajar el `cooldown` y, si ESPACIO está mantenido y armado, el `cooldown` es 0 y hay menos de 2 disparos propios, crear un disparo del color actual (`counts = fadeMs === 0 && quedan enemigos`).
  3. Formación: si `fadeMs > 0`, restarlo y no hacer nada más. Si no, sumar `dt` a `swayT`, avanzar el pulso (cuando `pulseMs` llega a 0, `dropTarget += 12` y se reinicia) e interpolar `originY` hacia `dropTarget` a 60 px/s (12 px en 200 ms). Avanzar el ciclo de cada camaleón y, al completarse, `hue = nextHue(hue)`.
  4. En `ceil(dt / PHYSICS_STEP_MS)` sub-pasos: mover disparos; cada disparo propio contra los enemigos vivos (gana el de fila más baja); cada disparo enemigo contra la hitbox del cañón (salvo invulnerable). Un disparo propio que sale por arriba con `counts` rompe la cadena.
  5. Temporizador de fuego enemigo (solo sin `fadeMs`).
  6. Comprobar la invasión (`lowestBottom ≥ 530` → `gameover`).
  7. Si no quedan enemigos: sumar el bonus de oleada perfecta si `clean` (una vez) y contar `WAVE_GAP_MS`; al terminar, `buildFormation(oleada + 1)`.
  8. Avanzar invulnerabilidad, destellos, anillo de color, aviso de cadena y partículas.
  9. `emitStats()`.
- **Acierto:** `k += 1`, se suma `base × chainMult(k) × oleada`, se crean las partículas y, si era el último normal vivo de un color de `initialHues`, se suma `100 × oleada`.
- **Ruptura de cadena** (`breakChain()`): `k = 0`, `clean = false` en la oleada actual, aviso magenta de 300 ms. La llaman el rebote, el fallo con `counts` y la pérdida de vida.
- **Rebote:** el disparo desaparece, `flashMs = 120` en el enemigo, `breakChain()` y el enemigo crea un disparo enemigo en su centro inferior.
- **Impacto en el cañón:** `lives − 1`, `breakChain()`; si `lives` llega a 0, `gameover`. Si no, se borran los disparos enemigos, `invulnMs = 1500` y destello de 150 ms.
- **Vidas extra:** tras cada suma, mientras `score ≥ nextExtraLife`, se suma 1 vida (si hay menos de 5) y `nextExtraLife += 20000`.
- **Fase `gameover`:** al perder la última vida o por invasión, el motor llama a `onGameOver` una vez (flag `gameOverSent`) y deja de procesar la entrada. El último frame queda dibujado.
- **Entrada:**
  - `keydown`/`keyup` en `window`, con `e.code` (`ArrowLeft`, `ArrowRight`, `KeyA`, `KeyD`, `KeyZ`, `KeyX`, `KeyC`, `Space`, `KeyP`, `Escape`). Mapa `keys` de teclas mantenidas; `KeyZ`/`KeyX`/`KeyC` actúan en el flanco de `keydown` (con `e.repeat` se ignoran).
  - `blur`, `setPaused` y `reset` vacían el mapa de teclas y desarman ESPACIO. `reset` vuelve el cañón a cyan.
  - `preventDefault()` solo en flechas y ESPACIO, solo en `ready` (ESPACIO) y `playing`, sin pausa.
  - En pausa o en `gameover` no hay `preventDefault`, así ESPACIO activa el botón enfocado del modal.
  - `P`/`Escape` llaman a `onPauseToggle` solo si `!e.repeat`.
- **Tiempo:** al reanudar o tras `reset()`, `lastTime = null`, así que el primer frame tiene `dt = 0`. Todos los temporizadores son en ms de juego.
- **Azar:** `Math.random` para colores desde la oleada 3, camaleones y sus fases, tirador, estrellas y partículas. Las oleadas 1 y 2 son deterministas.
- **Puntuación:** toda suma pasa por `addScore(n)`, que satura en `MAX_SCORE`.
- **Stats:** `emitStats()` compara `score`, `lives` y `level` con el último envío. La cadena no va al HUD. Tras `reset()`, `lastStats = null` y se vuelve a emitir.
- **Dibujo:** cada `draw()` empieza con `setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0)` y `shadowBlur = 0`. Orden: fondo, estrellas, superficie, enemigos, disparos, cañón, anillo de color, partículas, indicador de cadena y leyenda. El canvas no dibuja puntuación, vidas, nivel, `PAUSA` ni `GAME OVER`.

## Estructura de archivos

```
lib/invasores/constants.ts            (nuevo)
lib/invasores/entities.ts             (nuevo: tipos y funciones puras)
lib/invasores/engine.ts               (nuevo: createInvasoresGame, loop, input, fases, dibujo)
components/games/InvasoresGame.tsx    (nuevo, client: canvas + ciclo de vida del motor)
components/games/registry.ts          (modificado: entrada invasores)
supabase/migrations/<timestamp>_invasores_accepts_scores.sql (nuevo)
lib/supabase/database.types.ts        (regenerado; sin cambios esperados)
```

`components/GamePlayer.tsx`, `components/games/types.ts`, los motores de ROCAS, TETRIS, BLOCK BUSTER y SNAKE, `saveScore`, `lib/catalog.ts`, `lib/scores.ts` y `app/globals.css` (el cover `cover-invaders` ya existe) no cambian. No se crea `public/games/invasores/`.

## Implementation plan

1. Consultar `node_modules/next/dist/docs/` solo si algo difiere de lo usado en SPEC 05–09. `npm run build` pasa antes de empezar.
2. Crear `lib/invasores/constants.ts` y `lib/invasores/entities.ts` con los tipos y las funciones puras (curvas por oleada, patrones de color, camaleones, cadena, rectángulos). `npm run lint` pasa.
3. Crear `lib/invasores/engine.ts`: estado encapsulado, loop con `requestAnimationFrame`, tope de `dt` y sub-pasos, fases, entrada con las reglas de `preventDefault`, color del cañón, disparo continuo armado, formación con pulsos y vaivén, camaleones, aciertos, rebotes con represalia, fallos, cadena y bonus, fuego enemigo, vidas e invulnerabilidad, invasión, oleadas, callbacks, tope de puntuación y `setPaused`, `reset` y `destroy`. Dibujo básico con rectángulos de color. `npm run build` pasa.
4. Añadir al motor el dibujo neón: estrellas, superficie, cañón con color, glow y anillo de cambio, las tres formas y el camaleón con su anillo, rebotes, explosiones, materialización, indicador de cadena y leyenda. `npm run build` pasa.
5. Crear `components/games/InvasoresGame.tsx` (misma estructura que `SnakeGame.tsx`) y la entrada `invasores` en el registro. `npm run build` y `npm run lint` pasan.
6. Crear la migración y aplicarla con `npx supabase db push`. `npx supabase migration list --remote` la muestra aplicada, `npm run db:types` no produce diff y `get_advisors` (security) no reporta alertas nuevas.
7. Verificar en el navegador todos los criterios de aceptación en `/games/invasores/play`, `/games/invasores`, `/hall-of-fame`, `/games/rocas/play`, `/games/tetris/play`, `/games/block-buster/play`, `/games/snake/play` y un simulado (p. ej. `/games/gloton/play`). `npm run build` y `npm run lint` pasan.

## Acceptance criteria

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `/games/invasores/play` muestra el canvas en el CRT con las estrellas, la superficie, el cañón cyan centrado, `CADENA 0 ×1`, la leyenda `Z X C` con cyan activo y la oleada 1 (7 columnas: fila de hexágonos cyan, fila de rombos magenta y fila de triángulos amarillos), más la pantalla de inicio con `← → / A D MOVER · Z X C COLOR · ESPACIO DISPARAR · P PAUSA` y `PULSA ESPACIO PARA EMPEZAR`.
- [ ] Nada se mueve hasta pulsar ESPACIO, y esa pulsación no dispara. Tras 600 ms de materialización la formación oscila y baja a pulsos de 12 px.
- [ ] El HUD muestra `Puntuación` 0, `Vidas` 3 y `Nivel` `01`.
- [ ] `Z`, `X` y `C` cambian el color del cañón al instante, con el anillo de cambio, y la leyenda marca el color activo.
- [ ] Un disparo del color correcto destruye al enemigo y suma exactamente `10 × cadena × oleada` en el HUD; los 5 primeros aciertos seguidos valen ×1 y el 6.º, ×2.
- [ ] Un disparo de otro color rebota: el enemigo destella en blanco, no muere, la cadena vuelve a `CADENA 0 ×1` (en magenta un instante) y el enemigo dispara al instante.
- [ ] Un disparo que se pierde por arriba con enemigos en pantalla pone la cadena a 0. Uno lanzado entre oleadas no la rompe.
- [ ] Destruir el último enemigo normal de un color suma `100 × oleada`. Limpiar una oleada sin romper la cadena suma `1000 × oleada`.
- [ ] La oleada 2 viene coloreada por columnas y desde la 3 los colores salen mezclados.
- [ ] Desde la oleada 6 aparecen camaleones redondos que cambian de color cada 2 s, con su anillo del color siguiente parpadeando antes del cambio, y se destruyen con su color del momento (`25 × cadena × oleada`).
- [ ] Un disparo naranja que toca el cañón resta 1 en `Vidas`, rompe la cadena, borra los disparos enemigos y el cañón parpadea 1,5 s sin recibir daño.
- [ ] Al llegar a 20.000 puntos `Vidas` sube en 1 (nunca por encima de 5).
- [ ] Si un enemigo llega a la altura del cañón, se abre `FIN DEL JUEGO` aunque queden vidas. Al perder la última vida, también. ESPACIO no reinicia la partida.
- [ ] Los disparos no atraviesan enemigos aunque se fuerce un frame largo (CPU throttling ×6 en DevTools).
- [ ] El juego se puede jugar distinguiendo los enemigos solo por su forma (DevTools → Rendering → emular acromatopsia).
- [ ] El canvas no dibuja puntuación, vidas, nivel, `PAUSA` ni `GAME OVER`.
- [ ] Las flechas y ESPACIO no hacen scroll en la página.
- [ ] `PAUSA`, `P` y `Escape` congelan el juego (pulsos, camaleones, disparos y parpadeo) y muestran `EN PAUSA`. `Z`/`X`/`C` y las demás teclas de juego no hacen nada en pausa. `REANUDAR`, `P` y `Escape` lo reanudan sin saltos.
- [ ] Cambiar de pestaña y volver deja el juego en `EN PAUSA`.
- [ ] `FIN` congela el juego y abre el modal con la puntuación actual.
- [ ] En el modal se escriben iniciales (incluidas `A`, `D`, `Z`, `X` y `C`) sin mover ni recolorear el cañón. `GUARDAR PUNTUACIÓN` muestra `GUARDANDO…` y después `▸ PUNTUACIÓN GUARDADA_`.
- [ ] Tras guardar, sin reiniciar el servidor, `/games/invasores` muestra la puntuación en el leaderboard, y "Mejor global" y "Puntuaciones" se actualizan. También aparece en la pestaña INVASORES de `/hall-of-fame`.
- [ ] `JUGAR DE NUEVO` vuelve a la pantalla de inicio con la oleada 1, el cañón cyan, `CADENA 0 ×1`, `Puntuación` 0, `Vidas` 3 y `Nivel` `01`.
- [ ] Navegar de `/games/invasores/play` a `/games` y volver muestra una partida nueva en la pantalla de inicio. Antes de volver, las teclas no generan errores en la consola.
- [ ] Recargar `/games/invasores/play` no genera warnings de hidratación.
- [ ] El juego se ve nítido y en 4:3 a 1440 px y a 375 px de ancho, con los enemigos sin deformar y las tres formas distinguibles.
- [ ] Con la emulación táctil de DevTools, la pantalla de inicio muestra `ESTE JUEGO REQUIERE TECLADO`.
- [ ] `/games/rocas/play`, `/games/tetris/play`, `/games/block-buster/play` y `/games/snake/play` se ven y se comportan igual que antes.
- [ ] Un juego simulado (p. ej. `/games/gloton/play`) sigue igual: la puntuación sube sola y aparece `MODO DEMO · ESTA PUNTUACIÓN NO SE GUARDA`.
- [ ] `npx supabase migration list --remote` muestra la migración aplicada. `select id, accepts_scores from games order by sort_order` da `true` solo en `block-buster`, `tetris`, `snake`, `invasores` y `rocas`, e `invasores` conserva `title = 'INVASORES'`, `cover = 'cover-invaders'`, `color = 'green'` y `sort_order = 5`.
- [ ] `npm run db:types` no produce cambios en `git diff`.
- [ ] `get_advisors` (security) no reporta alertas nuevas.
- [ ] No existe `public/games/invasores/`, y `app/globals.css` no tiene cambios en `git diff`.

## Decisions

- **Yes:** conectar el juego a la entrada `invasores` existente sin cambiar textos. Su categoría, su cover (filas de puntos de colores y un cañón) y su descripción ("abre fuego con precisión… antes de que toquen la superficie") ya describen este juego.
- **No:** crear una entrada nueva. Habría un simulado y un real del mismo género en el catálogo.
- **Yes:** carpeta `lib/invasores/` y componente `InvasoresGame`, con el id del catálogo, como en SPEC 07–09. El nombre de la variante (CROMA) no aparece en el código ni en la interfaz.
- **Yes:** tres colores con selección directa (`Z`/`X`/`C`). Cambiar de color es instantáneo, así que la dificultad está en decidir, no en ciclar.
- **No:** una tecla que rota colores. Obliga a pulsar hasta dos veces y castiga la ejecución, no la decisión.
- **Yes:** el color solo decide qué se destruye; no absorbe disparos enemigos ni da escudo. Evita parecerse a la mecánica de polaridad de un shooter comercial conocido.
- **Yes:** rebote con represalia inmediata. El error tiene una consecuencia visible y peligrosa, no solo una pérdida de puntos.
- **Yes:** el fallo (disparo perdido) rompe la cadena, salvo los lanzados entre oleadas o durante la materialización. Premia la puntería y evita que el disparo continuo sea la estrategia óptima.
- **Yes:** cadena con escalones de 5 aciertos hasta ×8. Es legible (`CADENA 23 ×5`) y tiene un tope que se alcanza en ~36 aciertos, al alcance de un buen jugador.
- **Yes:** formas distintas por color (hexágono, rombo, triángulo, círculo). El juego se puede jugar sin distinguir colores.
- **Yes:** oleada 1 por filas y oleada 2 por columnas. Enseñan la regla antes de mezclar colores.
- **Yes:** camaleones desde la oleada 6 (10 % → 45 %). Añaden presión de tiempo a la decisión de color y valen más (25).
- **Yes:** descenso por pulsos de 12 px con vaivén sinusoidal. Ritmo propio, sin la marcha lateral por pasos que identifica al clásico.
- **No:** barreras destructibles, nave bonus o picados. Son rasgos que identifican a juegos comerciales concretos.
- **Yes:** la invasión termina la partida aunque queden vidas. Cumple el texto del catálogo.
- **Yes:** 3 vidas con vida extra cada 20.000 puntos (máx. 5) y oleadas infinitas con tope en la 13. Sin techo de puntuación.
- **Yes:** indicador de cadena y leyenda de color en el canvas, bajo la superficie. Son información del juego en curso, como el `3x 4.2s` de ROCAS; la puntuación sigue en el HUD.
- **Yes:** ESPACIO como tecla de inicio, como en los demás juegos reales. La pulsación de inicio no dispara.
- **Yes:** tope de `dt` de 50 ms y de puntuación de 9.999.999. Una partida excelente ronda los 370.000 puntos.
- **Yes:** `accepts_scores = true` en una migración nueva. Las anteriores ya están aplicadas y no se editan.
- **No:** sonido. Queda fuera de scope.

## Risks

| Risk                                                                              | Mitigation                                                                                                                                                       |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loops o listeners duplicados con Strict Mode o Activity                           | `destroy()` idempotente y un motor por montaje. `GamePlayer` ya reinicia su estado al ocultarse la ruta.                                                         |
| Teclas capturadas mientras se escriben las iniciales (`A`, `D`, `Z`, `X`, `C`)    | Se ignoran `input`, `textarea` y `contenteditable`. En `gameover` y en pausa el motor no procesa la entrada.                                                     |
| Jugadores con daltonismo no distinguen cyan, magenta y amarillo                   | Cada color tiene una forma propia y el camaleón es el único círculo. Hay un criterio de aceptación con la emulación de acromatopsia.                             |
| El disparo atraviesa enemigos en un frame largo                                   | Tope de `dt` de 50 ms y sub-pasos de 4 ms. Hay un criterio de aceptación con CPU throttling.                                                                     |
| El fallo rompe la cadena con disparos lanzados entre oleadas                      | `counts` se fija al lanzar: solo cuentan los disparos con enemigos activos.                                                                                      |
| La pulsación de ESPACIO que empieza la partida dispara                            | `spaceArmed` solo se activa con el primer `keyup` de ESPACIO tras `onStart`.                                                                                     |
| Un camaleón cambia de color con el disparo en vuelo y se siente injusto           | Aviso de 300 ms con el color siguiente; se evalúa el color en el momento del impacto, regla explícita en el diseño.                                              |
| La represalia en cadena (varios rebotes seguidos) satura de disparos              | Como máximo 2 disparos propios en pantalla, así que como mucho 2 represalias simultáneas.                                                                        |
| `shadowBlur` en 50 enemigos de 3 colores baja los FPS                             | Glow de radio 8 solo en contornos, agrupando el dibujo por color para cambiar `shadowColor` 3 veces por frame; partículas, chispas y disparos enemigos sin glow. |
| El catálogo cacheado en `npm run dev` sigue mostrando el modo demo tras `db push` | Reiniciar el servidor de desarrollo. El build siempre lee el catálogo de nuevo.                                                                                  |
| Las puntuaciones de prueba quedan en la base real                                 | Al terminar se pregunta al usuario si se borran con `execute_sql`.                                                                                               |

## What is **not** in this spec

- Sprites o assets externos.
- Controles táctiles o por ratón.
- Sonido y música.
- Barreras, nave bonus, power-ups, picados y absorción de disparos por color.
- Paletas alternativas de accesibilidad.
- Modo de dos jugadores.
- Cambios en el título, los textos, el cover o el color de INVASORES.
- Cambios en el guardado, la RLS o las vistas.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
