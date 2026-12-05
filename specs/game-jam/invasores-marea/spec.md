# SPEC — INVASORES (variante MAREA) jugable: juego nuevo de fixed shooter por oleadas en el Reproductor con leaderboard real

> **Status:** Draft
> **Depends on:** SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-04
> **Game jam:** SHOOTER · fixed shooter por oleadas
> **Catalog id:** `invasores` (la fila ya existe; al pasar por `/add-game` se implementa con este id y solo hace falta la migración `accepts_scores = true`)
> **Objective:** Crear INVASORES en su variante MAREA, un fixed shooter por oleadas en el que cada impacto empuja la formación enemiga hacia arriba y la altura de la formación multiplica la puntuación, y montarlo en `/games/invasores/play` como juego real del Reproductor, con puntuaciones guardadas en el leaderboard.

## Por qué existe esta spec

`invasores` (título INVASORES, SHOOTER, `cover-invaders`, color green, `sort_order` 5) es hoy un juego simulado: los puntos suben solos y el modal muestra `MODO DEMO · ESTA PUNTUACIÓN NO SE GUARDA`. Su texto de catálogo ya describe un fixed shooter por oleadas ("Olas de pixeles hostiles descienden formación tras formación. Mueve tu cañón en horizontal y abre fuego con precisión, antes de que toquen la superficie."). El `game-planner` lo recomendó como el siguiente juego a convertir (encaje 26/30): deja el catálogo en 2 ARCADE, 1 PUZZLE y 2 SHOOTER, y su mecánica (cañón fijo contra formación) es distinta de ROCAS (nave libre en 360°).

Esta spec sale de la game jam "SHOOTER · fixed shooter por oleadas" y es una de sus tres variantes. MAREA interpreta el tema convirtiendo la presión del descenso en el recurso central: la formación baja de forma continua, cada impacto la empuja hacia arriba y la altura del frente decide el multiplicador (×4 a ×1). Al pasar por `/add-game`, se implementa con el **id de catálogo `invasores`**: la carpeta `specs/game-jam/invasores-marea/` es solo el nombre de la propuesta.

No hay código de referencia en `references/started-games/` (las tres fuentes ya están portadas). Es un juego nuevo, así que esta spec define todo el diseño: formación, enemigos, empuje, franjas, puntuación, curva de dificultad y fin de partida. Todo se dibuja con vectores en el canvas; no se usa ningún sprite ni se imita ningún juego comercial (sin criaturas pixeladas, sin barreras, sin nave misteriosa, sin marcha por pasos).

La plataforma ya está generalizada desde SPEC 07 (`PlayableGameEntry`, `lives`/`level` opcionales): esta spec no toca `GamePlayer` ni `types.ts`.

## Scope

**In:**

- **Juego nuevo en TypeScript** en `lib/invasores/`: cañón, disparos, formación, enemigos, franjas y partículas, más un motor `createInvasoresGame(canvas, callbacks)` sin estado global.
- **Reglas:**
  - Canvas lógico de 800×600. La superficie es una línea en `y = 560`.
  - **Cañón** de 48×24 px con la base en `y = 552`, centrado en `x = 400` al empezar. Se mueve en horizontal a 380 px/s con `←`/`→` o `A`/`D` mientras se mantienen; su centro queda dentro de `[24, 776]`. Su hitbox es de 40×18 px, centrada en horizontal y alineada con la base.
  - **Disparo propio:** mantener ESPACIO dispara uno cada 220 ms, con como máximo 2 en pantalla. Sale del centro superior del cañón, mide 3×14 px y sube a 640 px/s. Desaparece al salir por arriba o al tocar un enemigo.
  - **Formación:** grilla de `columnas × filas` con separación de 56 px entre centros de columna y 44 px entre filas. Columnas `min(6 + floor((oleada − 1) / 2), 10)`, filas `min(3 + floor((oleada − 1) / 3), 6)`. El borde superior de la fila 0 empieza en `y = 70` (`originY`) y la grilla está centrada en `x = 400`.
  - **Tipos por fila** (de arriba abajo): fila 0, Emisor; fila 1, Blindado; fila 2, Blindado desde la oleada 6 y Dron antes; el resto, Dron.
    - **Dron:** 28×24 px, 1 impacto, 10 puntos de base.
    - **Blindado:** 30×26 px, 2 impactos, 20 puntos de base.
    - **Emisor:** 28×24 px, 1 impacto, 30 puntos de base. Dispara con peso ×3 y avisa 300 ms antes.
  - **Descenso continuo:** `originY` aumenta `min(10 + 2,5 × (oleada − 1), 40)` px/s, sin pasos.
  - **Vaivén:** la formación se desplaza en horizontal `80 × sin(2π × t / período)` px, con `período = max(5000 − 200 × (oleada − 1), 2600)` ms y `t` el tiempo de juego de la oleada.
  - **Empuje:** destruir un enemigo resta 9 px a `originY`; un impacto que no destruye (primer impacto a un Blindado) resta 4 px. `originY` nunca baja de 50.
  - **Frente (`frontY`):** el borde inferior del enemigo vivo más bajo.
  - **Franjas:** `frontY < 240` → ×4; `< 340` → ×3; `< 440` → ×2; resto → ×1. La franja se evalúa en el momento del impacto, antes de aplicar el empuje.
  - **Puntuación:** destruir un enemigo suma `base × franja × oleada`. Un impacto sin destruir no suma.
  - **Bonus de contención:** al destruir el último enemigo de la oleada se suma `floor((530 − frontY) / 10) × 10 × oleada`, con `frontY` el borde inferior de ese último enemigo.
  - **Fuego enemigo:** cada `max(1300 − 70 × (oleada − 1), 460)` ms se elige un tirador entre los enemigos vivos al azar, con peso 3 para los Emisores y 1 para el resto. Un Dron o un Blindado dispara al instante; un Emisor entra en aviso 300 ms y después dispara (si sigue vivo). El disparo enemigo mide 4×12 px, sale del centro inferior del tirador, baja a `min(220 + 12 × (oleada − 1), 364)` px/s y atraviesa a los demás enemigos. Desaparece al pasar `y = 600`.
  - **Vidas:** 3 al empezar. Un disparo enemigo que toca la hitbox del cañón quita 1 vida, borra todos los disparos enemigos en pantalla y da 1500 ms de invulnerabilidad. Cada 20.000 puntos se gana 1 vida, hasta un máximo de 5.
  - **Fin de partida:** al perder la última vida, o cuando `frontY ≥ 530` (invasión), aunque queden vidas.
  - **Oleadas:** al limpiar una oleada hay una pausa de 1200 ms y luego aparece la siguiente. Durante los primeros 600 ms de cada oleada los enemigos se materializan: no se mueven, no disparan y no tienen colisión. `Nivel` = número de oleada; sube al aparecer la oleada nueva. Las oleadas no terminan nunca; desde la 13 todos los valores están en su tope.
  - Tope de puntuación de 9.999.999 en el motor y tope de `dt` de 50 ms, como en los otros juegos. Los disparos se mueven en sub-pasos de como máximo 4 ms para que no atraviesen enemigos.
- **Paleta neón del Vault** sobre negro, con vectores:
  - Fondo `#000` con 60 estrellas fijas de 1–2 px en `--ink-faint` `#4a4f70`, reubicadas al azar en cada `reset()`.
  - Líneas de franja discontinuas (8 px trazo, 8 px hueco, 1 px) en `y = 240`, `340` y `440`, en `--line` `rgba(0, 245, 255, 0.18)`. Etiquetas `×4`, `×3`, `×2` y `×1` en `14px monospace`, alineadas a la derecha en `x = 790` y centradas en su franja, en `--ink-faint`; la de la franja actual del frente, en `--ink` `#e6e9ff`.
  - Superficie: línea de 2 px en `y = 560` en `--line`. Si `frontY ≥ 440`, late entre `--line` y magenta `#ff006e` con período de 500 ms.
  - Cañón en cyan `#00f5ff` con glow (`shadowBlur` 12): base trapezoidal de 48×14 px y cañón de 8×10 px. Al recibir un impacto se dibuja en magenta 150 ms; durante la invulnerabilidad parpadea (alfa 0,35 / 1 cada 100 ms).
  - Disparo propio en `--ink` con glow cyan 8.
  - Dron: hexágono plano verde `#00ff88` (contorno de 2 px, relleno al 25 %) con un visor negro de 12×3 px. Glow 8.
  - Blindado: rombo cyan `#00f5ff` con un rombo interior de 16×14 px. Tras el primer impacto el interior desaparece y el contorno pasa a trazo discontinuo. Glow 8.
  - Emisor: triángulo invertido violeta `#aa00ff` con núcleo amarillo `#f5ff00` de radio 3; en aviso, el núcleo crece a radio 6 y parpadea cada 75 ms. Glow 8 solo en el contorno.
  - Disparo enemigo naranja `#ff7700`, sin glow.
  - Empuje: tras cada muerte, una flecha `^` de 10 px en `--ink-faint` sobre el centro de la formación durante 150 ms, sin glow.
  - Explosión: 8 partículas de 3 px del color del enemigo, a 120 px/s, que se desvanecen en 300 ms, sin glow.
  - Materialización: alfa de 0 a 1 en 600 ms al aparecer cada oleada.
- **Canvas** de 800×600 lógicos, que ya es 4:3, escalado por CSS para llenar `.crt-screen`, con el buffer multiplicado por `devicePixelRatio` (máx. 2).
- `components/games/InvasoresGame.tsx` (client) y su entrada `invasores` en el registro, con `next/dynamic` y `ssr: false`.
- **Integración con el Reproductor:**
  - HUD: `Puntuación`, `Vidas` (3 al empezar, hasta 5) y `Nivel` (la oleada real).
  - Pantalla de inicio con `← → / A D MOVER · ESPACIO DISPARAR · P PAUSA` y `PULSA ESPACIO PARA EMPEZAR`. La primera oleada y el cañón están dibujados y quietos hasta pulsar ESPACIO.
  - Pausa con `PAUSA`, `P`, `Escape`, `visibilitychange` y `blur`. El descenso, el vaivén, los temporizadores de fuego y aviso, la invulnerabilidad y las animaciones se congelan.
  - `FIN`, la última vida o la invasión abren el modal. `JUGAR DE NUEVO` vuelve a la pantalla de inicio.
- **Teclado:**
  - `←`/`→` y `A`/`D` mueven el cañón mientras se mantienen. ESPACIO empieza la partida y, en `playing`, dispara mientras se mantiene. `P`/`Escape` piden pausa.
  - Las flechas y ESPACIO no hacen scroll.
  - Las teclas dentro de `input`, `textarea` o `contenteditable` y las que llevan modificadores se ignoran.
- **Catálogo:** una migración nueva pone `accepts_scores = true` en `invasores`. El título `INVASORES`, los textos, el cover `cover-invaders`, la categoría SHOOTER, el color green y el `sort_order` 5 no cambian.
- **Guardado de puntuaciones** con el flujo de SPEC 06, sin cambios en `saveScore`, las vistas ni la RLS.

**Out of scope (para specs futuras):**

- Sprites o cualquier asset externo.
- Controles táctiles o por ratón.
- Sonido y música.
- Barreras o escudos destructibles, nave bonus que cruza la pantalla, power-ups, picados de enemigos.
- Modo de dos jugadores.
- Cambiar el título, los textos, el cover o el color de INVASORES.
- Cambios en `saveScore`, la RLS o las vistas del leaderboard.
- Tests automatizados.

## Data model

No se crean tablas. Cambia una fila del catálogo y hay estructuras nuevas en memoria.

```sql
-- supabase/migrations/<timestamp>_invasores_accepts_scores.sql
-- INVASORES (variante MAREA) becomes a real game that saves scores.
-- The row already exists; title, texts, cover, color, category and sort_order stay.
update public.games
set accepts_scores = true
where id = 'invasores';
```

```ts
// components/games/registry.ts (nueva entrada)
invasores: {
  component: dynamic(() => import("./InvasoresGame"), { ssr: false }),
  controls: "← → / A D MOVER · ESPACIO DISPARAR · P PAUSA",
  startKey: "ESPACIO",
  initialStats: { score: 0, lives: 3, level: 1 },
},
```

```ts
// lib/invasores/constants.ts
export const W = 800;
export const H = 600;
export const SURFACE_Y = 560;
export const INVASION_Y = 530; // frontY ≥ esto → fin de partida
export const CANNON = {
  w: 48,
  h: 24,
  bottom: 552,
  speed: 380, // px/s
  minX: 24, // centro
  maxX: 776,
  startX: 400,
} as const;
export const CANNON_HITBOX = { w: 40, h: 18 } as const; // centrada en x, alineada con la base
export const SHOT = {
  w: 3,
  h: 14,
  speed: 640,
  cooldownMs: 220,
  max: 2,
} as const;
export const ENEMY_SHOT = { w: 4, h: 12 } as const;
export const ENEMY_KINDS = {
  drone: { w: 28, h: 24, hp: 1, points: 10 },
  shield: { w: 30, h: 26, hp: 2, points: 20 },
  emitter: { w: 28, h: 24, hp: 1, points: 30 },
} as const;
export const FORMATION = {
  centerX: 400,
  spacingX: 56,
  spacingY: 44,
  startY: 70, // originY inicial = borde superior de la fila 0
  minY: 50, // el empuje no sube originY por encima de esto
  swayAmp: 80, // px
} as const;
export const BASE_COLS = 6;
export const MAX_COLS = 10;
export const BASE_ROWS = 3;
export const MAX_ROWS = 6;
export const SHIELD_ROW2_FROM_WAVE = 6;
export const BASE_DESCENT = 10; // px/s
export const DESCENT_STEP = 2.5; // px/s por oleada
export const MAX_DESCENT = 40;
export const BASE_SWAY_MS = 5000;
export const SWAY_STEP_MS = 200;
export const MIN_SWAY_MS = 2600;
export const BASE_FIRE_MS = 1300;
export const FIRE_STEP_MS = 70;
export const MIN_FIRE_MS = 460;
export const BASE_ENEMY_SHOT_SPEED = 220; // px/s
export const ENEMY_SHOT_STEP = 12;
export const MAX_ENEMY_SHOT_SPEED = 364;
export const EMITTER_WEIGHT = 3;
export const EMITTER_WARN_MS = 300;
export const PUSH_KILL = 9; // px
export const PUSH_HIT = 4; // px
export const ZONES = [
  { maxY: 240, mult: 4 },
  { maxY: 340, mult: 3 },
  { maxY: 440, mult: 2 },
  { maxY: Infinity, mult: 1 },
] as const;
export const DANGER_Y = 440; // la superficie late desde aquí
export const DANGER_PULSE_MS = 500;
export const CONTAINMENT_STEP = 10; // px por tramo del bonus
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
export const PUSH_MARK_MS = 150;
export const STAR_COUNT = 60;
export const PHYSICS_STEP_MS = 4;
export const MAX_DT_MS = 50;
export const MAX_SCORE = 9_999_999;
export const COLORS = {
  background: "#000",
  star: "#4a4f70",
  line: "rgba(0, 245, 255, 0.18)",
  zoneLabel: "#4a4f70",
  zoneLabelActive: "#e6e9ff",
  danger: "#ff006e",
  cannon: "#00f5ff",
  cannonHit: "#ff006e",
  shot: "#e6e9ff",
  shotGlow: "#00f5ff",
  drone: "#00ff88",
  droneVisor: "#000",
  shield: "#00f5ff",
  emitter: "#aa00ff",
  emitterCore: "#f5ff00",
  enemyShot: "#ff7700",
  pushMark: "#4a4f70",
} as const;
```

```ts
// lib/invasores/entities.ts — tipos y funciones puras
export type EnemyKind = "drone" | "shield" | "emitter";
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
} // esquina superior izquierda
export interface Enemy {
  col: number;
  row: number;
  kind: EnemyKind;
  hp: number;
  alive: boolean;
  warnMs: number; // > 0 mientras un Emisor avisa
}
export interface Formation {
  wave: number;
  cols: number;
  rows: number;
  originY: number;
  swayT: number; // ms de juego desde que la oleada empezó a moverse
  fadeMs: number; // > 0 mientras se materializa
  enemies: Enemy[];
}
export interface Shot {
  x: number; // centro
  y: number; // borde superior
  vy: number; // px/s (negativo = sube)
}
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  elapsed: number; // ms
}
export function waveCols(wave: number): number; // min(6 + floor((wave − 1) / 2), 10)
export function waveRows(wave: number): number; // min(3 + floor((wave − 1) / 3), 6)
export function rowKind(row: number, wave: number): EnemyKind;
export function descentSpeed(wave: number): number; // min(10 + 2.5·(wave − 1), 40)
export function swayPeriodMs(wave: number): number; // max(5000 − 200·(wave − 1), 2600)
export function fireIntervalMs(wave: number): number; // max(1300 − 70·(wave − 1), 460)
export function enemyShotSpeed(wave: number): number; // min(220 + 12·(wave − 1), 364)
export function buildFormation(wave: number): Formation; // originY = 70, swayT = 0, fadeMs = 600
export function swayOffset(f: Formation): number; // 80·sin(2π·swayT / swayPeriodMs(wave))
export function enemyRect(f: Formation, e: Enemy): Rect;
// centro x = 400 + swayOffset + (col − (cols − 1) / 2)·56; y = originY + row·44
export function frontY(f: Formation): number | null; // borde inferior del enemigo vivo más bajo; null si no queda ninguno
export function zoneMult(front: number): number; // 4 / 3 / 2 / 1 según ZONES
export function containmentBonus(front: number, wave: number): number; // floor((530 − front) / 10)·10·wave, mínimo 0
export function overlaps(a: Rect, b: Rect): boolean;
export function pickShooter(enemies: Enemy[], rand: () => number): Enemy | null; // peso 3 Emisor, 1 resto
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

- **Fase `ready`:** se dibujan las estrellas, las franjas, la superficie, el cañón centrado y la oleada 1 totalmente materializada (alfa 1) y quieta. ESPACIO llama a `onStart`, pasa a `playing` y arranca la materialización de 600 ms de la oleada 1. Esa pulsación no dispara: el disparo exige que ESPACIO se haya soltado y vuelto a pulsar, o que siga mantenido después del inicio (`spaceArmed` se activa en el primer `keyup` de ESPACIO tras `onStart`).
- **Fase `playing`:** cada frame se recorta `dt` a `MAX_DT_MS`. El orden es:
  1. Mover el cañón con las teclas mantenidas y recortar su centro a `[24, 776]`.
  2. Bajar el `cooldown` del disparo y, si ESPACIO está mantenido, armado, el `cooldown` es 0 y hay menos de 2 disparos, crear un disparo.
  3. Formación: si `fadeMs > 0`, restar `dt` y no hacer nada más con ella. Si no, sumar `dt` a `swayT` y `descentSpeed × dt` a `originY`.
  4. En `ceil(dt / PHYSICS_STEP_MS)` sub-pasos iguales: mover los disparos propios y enemigos; comprobar cada disparo propio contra los enemigos vivos (si toca varios, gana el de fila más baja) y cada disparo enemigo contra la hitbox del cañón (salvo invulnerable).
  5. Temporizador de fuego enemigo (solo sin `fadeMs`) y avisos de Emisores.
  6. Comprobar la invasión (`frontY ≥ 530` → `gameover`).
  7. Si no quedan enemigos: sumar el bonus de contención (una vez) y contar `WAVE_GAP_MS`; al terminar, `buildFormation(oleada + 1)`.
  8. Avanzar invulnerabilidad, destellos, marcas de empuje y partículas.
  9. `emitStats()`.
- **Impacto en un enemigo:** se calcula la franja con el `frontY` actual, se resta 1 a `hp`; si llega a 0 se suma `base × franja × oleada`, se resta `PUSH_KILL` a `originY` (con mínimo `minY`) y se crean las partículas; si no, se resta `PUSH_HIT`. El disparo desaparece.
- **Impacto en el cañón:** `lives − 1`; si llega a 0, `gameover`. Si no, se borran los disparos enemigos, `invulnMs = 1500` y destello magenta de 150 ms. Los disparos propios siguen.
- **Vidas extra:** tras cada suma, mientras `score ≥ nextExtraLife`, se suma 1 vida (si hay menos de 5) y `nextExtraLife += 20000`.
- **Fase `gameover`:** al perder la última vida o por invasión, el motor llama a `onGameOver` una vez (flag `gameOverSent`) y deja de procesar la entrada. El último frame queda dibujado.
- **Entrada:**
  - `keydown`/`keyup` en `window`, con `e.code` (`ArrowLeft`, `ArrowRight`, `KeyA`, `KeyD`, `Space`, `KeyP`, `Escape`). Mapa `keys` de teclas mantenidas.
  - `blur`, `setPaused` y `reset` vacían el mapa de teclas y desarman ESPACIO.
  - `preventDefault()` solo en flechas y ESPACIO, solo en `ready` (ESPACIO) y `playing`, sin pausa.
  - En pausa o en `gameover` no hay `preventDefault`, así ESPACIO activa el botón enfocado del modal.
  - `P`/`Escape` llaman a `onPauseToggle` solo si `!e.repeat`.
- **Tiempo:** al reanudar o tras `reset()`, `lastTime = null`, así que el primer frame tiene `dt = 0`. Todos los temporizadores son en ms de juego, así que la pausa los congela.
- **Azar:** `Math.random` para estrellas, tirador y partículas. No afecta a la equidad del leaderboard: la formación y la composición de cada oleada son deterministas.
- **Puntuación:** toda suma pasa por `addScore(n)`, que satura en `MAX_SCORE`.
- **Stats:** `emitStats()` compara `score`, `lives` y `level` con el último envío. Tras `reset()`, `lastStats = null` y se vuelve a emitir.
- **Dibujo:** cada `draw()` empieza con `setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0)` y `shadowBlur = 0`. Orden: fondo, estrellas, franjas y etiquetas, superficie, enemigos, disparos, cañón, partículas. El canvas no dibuja puntuación, vidas, nivel, `PAUSA` ni `GAME OVER`.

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
2. Crear `lib/invasores/constants.ts` y `lib/invasores/entities.ts` con los tipos y las funciones puras (curvas por oleada, formación, rectángulos, frente, franjas, bonus, tirador). `npm run lint` pasa.
3. Crear `lib/invasores/engine.ts`: estado encapsulado, loop con `requestAnimationFrame`, tope de `dt` y sub-pasos, fases, entrada con las reglas de `preventDefault`, disparo continuo armado, formación con descenso, vaivén y empuje, fuego enemigo con aviso, vidas e invulnerabilidad, invasión, oleadas, callbacks, tope de puntuación y `setPaused`, `reset` y `destroy`. Dibujo básico con rectángulos planos. `npm run build` pasa.
4. Añadir al motor el dibujo neón: estrellas, franjas con etiquetas, superficie con aviso, cañón con glow y parpadeo, las tres formas de enemigo, aviso del Emisor, marcas de empuje, explosiones y materialización. `npm run build` pasa.
5. Crear `components/games/InvasoresGame.tsx` (misma estructura que `SnakeGame.tsx`) y la entrada `invasores` en el registro. `npm run build` y `npm run lint` pasan.
6. Crear la migración y aplicarla con `npx supabase db push`. `npx supabase migration list --remote` la muestra aplicada, `npm run db:types` no produce diff y `get_advisors` (security) no reporta alertas nuevas.
7. Verificar en el navegador todos los criterios de aceptación en `/games/invasores/play`, `/games/invasores`, `/hall-of-fame`, `/games/rocas/play`, `/games/tetris/play`, `/games/block-buster/play`, `/games/snake/play` y un simulado (p. ej. `/games/gloton/play`). `npm run build` y `npm run lint` pasan.

## Acceptance criteria

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `/games/invasores/play` muestra el canvas en el CRT con las estrellas, las franjas `×4`–`×1`, la superficie, el cañón cyan centrado y la oleada 1 (6 columnas: una fila de Emisores violeta, una de Blindados cyan y una de Drones verdes), más la pantalla de inicio con `← → / A D MOVER · ESPACIO DISPARAR · P PAUSA` y `PULSA ESPACIO PARA EMPEZAR`.
- [ ] Nada se mueve hasta pulsar ESPACIO, y esa pulsación no dispara. Tras 600 ms de materialización la formación empieza a bajar y a oscilar.
- [ ] El HUD muestra `Puntuación` 0, `Vidas` 3 y `Nivel` `01`.
- [ ] `←`/`→` y `A`/`D` mueven el cañón sin que salga del canvas. Mantener ESPACIO dispara de forma continua, con como máximo 2 disparos en pantalla.
- [ ] Destruir un Dron con el frente por encima de `y = 240` suma exactamente `10 × 4 × oleada` en el HUD, y la formación sube visiblemente.
- [ ] Un Blindado necesita dos impactos: el primero borra su rombo interior y no suma puntos.
- [ ] La etiqueta de franja resaltada cambia de `×4` a `×3`, `×2` y `×1` a medida que el frente baja, y los puntos por muerte bajan en la misma proporción.
- [ ] Con el frente por debajo de `y = 440`, la superficie late en magenta.
- [ ] El núcleo de un Emisor crece y parpadea antes de que dispare.
- [ ] Un disparo naranja que toca el cañón resta 1 en `Vidas`, borra los disparos enemigos y el cañón parpadea 1,5 s sin recibir daño.
- [ ] Al destruir el último enemigo se suma el bonus de contención, y tras una pausa breve aparece la oleada 2 y `Nivel` pasa a `02`.
- [ ] Al llegar a 20.000 puntos `Vidas` sube en 1 (nunca por encima de 5).
- [ ] Si el frente llega a la altura del cañón, se abre `FIN DEL JUEGO` aunque queden vidas. Al perder la última vida, también. ESPACIO no reinicia la partida.
- [ ] Los disparos no atraviesan enemigos aunque se fuerce un frame largo (p. ej. con CPU throttling ×6 en DevTools).
- [ ] El canvas no dibuja puntuación, vidas, nivel, `PAUSA` ni `GAME OVER`.
- [ ] Las flechas y ESPACIO no hacen scroll en la página.
- [ ] `PAUSA`, `P` y `Escape` congelan el juego (descenso, vaivén, disparos y parpadeo) y muestran `EN PAUSA`. Las teclas de juego no hacen nada en pausa. `REANUDAR`, `P` y `Escape` lo reanudan sin saltos.
- [ ] Cambiar de pestaña y volver deja el juego en `EN PAUSA`.
- [ ] `FIN` congela el juego y abre el modal con la puntuación actual.
- [ ] En el modal se escriben iniciales (incluidas `A` y `D`) sin mover el cañón. `GUARDAR PUNTUACIÓN` muestra `GUARDANDO…` y después `▸ PUNTUACIÓN GUARDADA_`.
- [ ] Tras guardar, sin reiniciar el servidor, `/games/invasores` muestra la puntuación en el leaderboard, y "Mejor global" y "Puntuaciones" se actualizan. También aparece en la pestaña INVASORES de `/hall-of-fame`.
- [ ] `JUGAR DE NUEVO` vuelve a la pantalla de inicio con la oleada 1, `Puntuación` 0, `Vidas` 3 y `Nivel` `01`.
- [ ] Navegar de `/games/invasores/play` a `/games` y volver muestra una partida nueva en la pantalla de inicio. Antes de volver, las teclas no generan errores en la consola.
- [ ] Recargar `/games/invasores/play` no genera warnings de hidratación.
- [ ] El juego se ve nítido y en 4:3 a 1440 px y a 375 px de ancho, con los enemigos sin deformar.
- [ ] Con la emulación táctil de DevTools, la pantalla de inicio muestra `ESTE JUEGO REQUIERE TECLADO`.
- [ ] `/games/rocas/play`, `/games/tetris/play`, `/games/block-buster/play` y `/games/snake/play` se ven y se comportan igual que antes.
- [ ] Un juego simulado (p. ej. `/games/gloton/play`) sigue igual: la puntuación sube sola y aparece `MODO DEMO · ESTA PUNTUACIÓN NO SE GUARDA`.
- [ ] `npx supabase migration list --remote` muestra la migración aplicada. `select id, accepts_scores from games order by sort_order` da `true` solo en `block-buster`, `tetris`, `snake`, `invasores` y `rocas`, e `invasores` conserva `title = 'INVASORES'`, `cover = 'cover-invaders'`, `color = 'green'` y `sort_order = 5`.
- [ ] `npm run db:types` no produce cambios en `git diff`.
- [ ] `get_advisors` (security) no reporta alertas nuevas.
- [ ] No existe `public/games/invasores/`, y `app/globals.css` no tiene cambios en `git diff`.

## Decisions

- **Yes:** conectar el juego a la entrada `invasores` existente sin cambiar textos. Su categoría, su cover (filas de puntos y un cañón) y su descripción ("descienden formación tras formación… antes de que toquen la superficie") ya describen este juego.
- **No:** crear una entrada nueva. Habría un simulado y un real del mismo género en el catálogo.
- **Yes:** carpeta `lib/invasores/` y componente `InvasoresGame`, con el id del catálogo, como en SPEC 07–09. El nombre de la variante (MAREA) no aparece en el código ni en la interfaz.
- **Yes:** descenso continuo con empuje por impacto. Convierte la presión del género en un recurso que el jugador controla con su precisión, y evita la marcha lateral por pasos que identifica al clásico.
- **No:** marcha por pasos que acelera cuando quedan pocos enemigos, barreras destructibles o nave bonus. Son los rasgos que hacen reconocible a un juego comercial concreto.
- **Yes:** multiplicador por franjas de altura del frente (×4 a ×1). Da una decisión de orden de tiro (bajar el frente o limpiar laterales) y escalona la puntuación según la habilidad.
- **Yes:** bonus de contención en pasos de 10 px. Premia terminar la oleada con la marea alta y desempata el leaderboard.
- **Yes:** la invasión termina la partida aunque queden vidas. Cumple el texto del catálogo y mantiene la marea como amenaza principal.
- **No:** que la invasión solo quite una vida. Haría que un jugador con 5 vidas pudiera ignorar la formación.
- **Yes:** 3 vidas con vida extra cada 20.000 puntos (máx. 5). Partidas de varios minutos sin que un error de esquiva sea fatal.
- **Yes:** oleadas infinitas con todos los valores en su tope desde la 13. Sin techo de puntuación y con una dificultad final que termina las partidas.
- **Yes:** disparo continuo al mantener ESPACIO, cada 220 ms y máximo 2 en pantalla. Accesible en teclados sin repetición y sin "spam": la cadencia la fija el motor.
- **Yes:** sub-pasos de 4 ms. A 640 px/s el disparo avanza ~2,6 px por sub-paso, menos que la altura de cualquier enemigo (24 px).
- **Yes:** formas geométricas (hexágono, rombo, triángulo invertido) con colores de la paleta. Originales, legibles a 375 px y distinguibles también por forma.
- **Yes:** etiquetas de franja en el canvas. Son información del juego en curso, como `SIGUIENTE` en TETRIS; la puntuación sigue en el HUD.
- **Yes:** teclado sin ratón. `A`/`D` además de flechas; dentro del input del modal se ignoran.
- **Yes:** ESPACIO como tecla de inicio, como en los demás juegos reales. La pulsación de inicio no dispara.
- **Yes:** tope de `dt` de 50 ms y de puntuación de 9.999.999. Una partida excelente ronda los 290.000 puntos.
- **Yes:** `accepts_scores = true` en una migración nueva. Las anteriores ya están aplicadas y no se editan.
- **No:** sonido. Queda fuera de scope.

## Risks

| Risk                                                                              | Mitigation                                                                                                                                                                   |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loops o listeners duplicados con Strict Mode o Activity                           | `destroy()` idempotente y un motor por montaje. `GamePlayer` ya reinicia su estado al ocultarse la ruta.                                                                     |
| Teclas capturadas mientras se escriben las iniciales (`A`, `D`)                   | Se ignoran `input`, `textarea` y `contenteditable`. En `gameover` y en pausa el motor no procesa la entrada.                                                                 |
| El disparo atraviesa enemigos en un frame largo                                   | Tope de `dt` de 50 ms y sub-pasos de 4 ms. Hay un criterio de aceptación con CPU throttling.                                                                                 |
| La pulsación de ESPACIO que empieza la partida dispara                            | `spaceArmed` solo se activa con el primer `keyup` de ESPACIO tras `onStart`.                                                                                                 |
| La oleada 13 es imposible o demasiado fácil                                       | Los valores están todos en `constants.ts`. La primera palanca es `PUSH_KILL`, no la velocidad de descenso.                                                                   |
| `shadowBlur` en 60 enemigos por frame baja los FPS                                | Glow de radio 8 solo en el contorno; partículas, disparos enemigos, franjas y marcas sin glow. Si cae, los enemigos se dibujan en grupos por tipo con un solo `shadowColor`. |
| El empuje "tele-transporta" la formación y se ve brusco                           | 9 px por muerte es menos de un cuarto de fila; la flecha de empuje lo hace legible.                                                                                          |
| El catálogo cacheado en `npm run dev` sigue mostrando el modo demo tras `db push` | Reiniciar el servidor de desarrollo. El build siempre lee el catálogo de nuevo.                                                                                              |
| Las puntuaciones de prueba quedan en la base real                                 | Al terminar se pregunta al usuario si se borran con `execute_sql`.                                                                                                           |

## What is **not** in this spec

- Sprites o assets externos.
- Controles táctiles o por ratón.
- Sonido y música.
- Barreras, nave bonus, power-ups y picados de enemigos.
- Modo de dos jugadores.
- Cambios en el título, los textos, el cover o el color de INVASORES.
- Cambios en el guardado, la RLS o las vistas.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
