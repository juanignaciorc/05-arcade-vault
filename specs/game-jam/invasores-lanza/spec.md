# SPEC — INVASORES (variante LANZA) jugable: juego nuevo de fixed shooter por oleadas con disparo cargado en el Reproductor con leaderboard real

> **Status:** Draft
> **Depends on:** SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-04
> **Game jam:** SHOOTER · fixed shooter por oleadas
> **Catalog id:** `invasores` (la fila ya existe; al pasar por `/add-game` se implementa con este id y solo hace falta la migración `accepts_scores = true`)
> **Objective:** Crear INVASORES en su variante LANZA, un fixed shooter por oleadas en el que las filas enemigas corren como cintas en sentidos opuestos y el cañón carga un único disparo que atraviesa a varios enemigos alineados con puntuación exponencial, y montarlo en `/games/invasores/play` como juego real del Reproductor, con puntuaciones guardadas en el leaderboard.

## Por qué existe esta spec

`invasores` (título INVASORES, SHOOTER, `cover-invaders`, color green, `sort_order` 5) es hoy un juego simulado: los puntos suben solos y el modal muestra `MODO DEMO · ESTA PUNTUACIÓN NO SE GUARDA`. Su texto de catálogo ya describe un fixed shooter por oleadas ("Olas de pixeles hostiles descienden formación tras formación. Mueve tu cañón en horizontal y abre fuego con precisión, antes de que toquen la superficie."). El `game-planner` lo recomendó como el siguiente juego a convertir (encaje 26/30): deja el catálogo en 2 ARCADE, 1 PUZZLE y 2 SHOOTER, y su mecánica (cañón fijo contra formación) es distinta de ROCAS.

Esta spec sale de la game jam "SHOOTER · fixed shooter por oleadas" y es una de sus tres variantes. LANZA interpreta el tema como un juego de timing: cada fila de la formación corre en horizontal a su propia velocidad y sentido, y el cañón dispara un único proyectil que se carga manteniendo ESPACIO. Cuanto más se carga, más enemigos atraviesa, y cada enemigo atravesado por el mismo tiro vale el doble que el anterior. Al pasar por `/add-game`, se implementa con el **id de catálogo `invasores`**: la carpeta `specs/game-jam/invasores-lanza/` es solo el nombre de la propuesta.

No hay código de referencia en `references/started-games/` (las tres fuentes ya están portadas). Es un juego nuevo, así que esta spec define todo el diseño: carriles, enemigos, carga, perforación, puntuación, curva de dificultad y fin de partida. Todo se dibuja con vectores en el canvas; no se usa ningún sprite ni se imita ningún juego comercial (sin criaturas pixeladas, sin barreras, sin nave misteriosa, sin marcha lateral en conjunto).

La plataforma ya está generalizada desde SPEC 07 (`PlayableGameEntry`, `lives`/`level` opcionales): esta spec no toca `GamePlayer` ni `types.ts`.

## Scope

**In:**

- **Juego nuevo en TypeScript** en `lib/invasores/`: cañón con carga, proyectiles de tres niveles, filas en bucle, enemigos, avisos de perforación y partículas, más un motor `createInvasoresGame(canvas, callbacks)` sin estado global.
- **Reglas:**
  - Canvas lógico de 800×600. La superficie es una línea en `y = 560`.
  - **Cañón** de 48×24 px con la base en `y = 552`, centrado en `x = 400` al empezar. Se mueve en horizontal a 380 px/s con `←`/`→` o `A`/`D` (190 px/s mientras carga); su centro queda dentro de `[24, 776]`. Hitbox de 40×18 px, centrada en horizontal y alineada con la base.
  - **Carga:** con ESPACIO mantenido y armado, sin proyectil propio en pantalla y con la recarga de 150 ms cumplida, el cañón carga; la carga sube con el tiempo de juego hasta 700 ms. Al soltar ESPACIO se dispara el nivel alcanzado. Si ESPACIO se mantiene mientras hay un proyectil en vuelo, la carga empieza en cuanto el proyectil desaparece y pasa la recarga.
  - **Niveles de tiro** (salen del centro superior del cañón y suben en vertical):
    - **Dardo** (carga < 300 ms): 3×14 px, 700 px/s, 1 de daño, atraviesa 1 enemigo.
    - **Lanza** (300–699 ms): 4×36 px, 760 px/s, 2 de daño, atraviesa 3 enemigos.
    - **Lanza plena** (700 ms): 6×56 px, 820 px/s, 2 de daño, atraviesa todos y borra los disparos enemigos que toca.
  - Solo hay **un proyectil propio** en pantalla. Desaparece al salir por arriba o al agotar su perforación.
  - **Filas (carriles):** `min(3 + floor((oleada − 1) / 2), 6)` filas de `min(5 + floor((oleada − 1) / 2), 8)` enemigos. El borde superior de la fila 0 empieza en `y = 70` (`originY`) y las filas están separadas 46 px. Los enemigos de una fila están repartidos a intervalos iguales de `840 / n` px en un bucle horizontal de 840 px (centros de −20 a 820); las filas impares empiezan desplazadas medio intervalo.
  - **Movimiento de filas:** cada fila corre a `min(40 + 6 × (oleada − 1), 112) × factor` px/s con `factor` = `1,0 / 0,7 / 1,3 / 0,85 / 1,15 / 0,6` para las filas 0–5. Las filas pares van a la derecha y las impares a la izquierda. Al salir del bucle, el enemigo reaparece por el otro lado.
  - **Tipos por fila** (de arriba abajo): fila 0, Emisor desde la oleada 2; fila 1, Blindado desde la oleada 3; fila 3, Blindado desde la oleada 6; el resto, Dron.
    - **Dron:** 28×24 px, 1 de vida, 10 puntos de base.
    - **Blindado:** 30×26 px, 2 de vida, 20 puntos de base.
    - **Emisor:** 28×24 px, 1 de vida, 30 puntos de base. Dispara con peso ×3 y avisa 300 ms antes.
  - **Perforación:** al tocar a un enemigo que el proyectil aún no tocó, le resta su daño y gasta 1 de perforación. Si lo destruye, el contador `kills` del proyectil sube y se suma `base × min(2^(kills − 1), 32) × oleada`. Dañar sin destruir no suma.
  - **Descenso:** cada `max(3000 − 150 × (oleada − 1), 1200)` ms toda la formación baja 14 px, animado de forma lineal en 250 ms.
  - **Fuego enemigo:** cada `max(1400 − 75 × (oleada − 1), 500)` ms se elige un tirador entre los enemigos vivos y visibles (centro en `[0, 800]`), con peso 3 para los Emisores y 1 para el resto. Un Dron o un Blindado dispara al instante; un Emisor avisa 300 ms y después dispara (si sigue vivo). El disparo enemigo mide 4×12 px, baja a `min(210 + 15 × (oleada − 1), 390)` px/s y atraviesa a los demás enemigos.
  - **Bonus de eficiencia:** al destruir el último enemigo de la oleada se suma `max(0, 2 × enemigos − tiros) × 20 × oleada`, con `tiros` el número de proyectiles lanzados con la oleada activa (sin materialización).
  - **Vidas:** 3 al empezar. Un disparo enemigo que toca la hitbox del cañón quita 1 vida, cancela la carga, borra los disparos enemigos y da 1500 ms de invulnerabilidad. Cada 20.000 puntos se gana 1 vida, hasta un máximo de 5.
  - **Fin de partida:** al perder la última vida, o cuando el borde inferior del enemigo vivo más bajo llega a `y = 530` (invasión), aunque queden vidas.
  - **Oleadas:** al limpiar una oleada hay una pausa de 1200 ms y luego aparece la siguiente. Durante los primeros 600 ms de cada oleada los enemigos se materializan: no se mueven, no disparan y no tienen colisión. `Nivel` = número de oleada; sube al aparecer la oleada nueva. Las oleadas no terminan nunca; desde la 13 todos los valores están en su tope.
  - Tope de puntuación de 9.999.999 en el motor y tope de `dt` de 50 ms. Los proyectiles se mueven en sub-pasos de como máximo 4 ms.
- **Paleta neón del Vault** sobre negro, con vectores:
  - Fondo `#000` con 60 estrellas fijas de 1–2 px en `--ink-faint` `#4a4f70`, reubicadas al azar en cada `reset()`.
  - Guías de carril: una línea horizontal de 1 px en `--line` `rgba(0, 245, 255, 0.18)` en el centro de cada fila con enemigos vivos, con flechas `›` o `‹` de 6 px cada 120 px según el sentido, sin glow.
  - Superficie: línea de 2 px en `y = 560` en `--line`.
  - Cañón en cyan `#00f5ff` con glow 12: base trapezoidal de 48×14 px y cañón de 8×10 px. Al recibir un impacto, magenta `#ff006e` 150 ms y parpadeo durante la invulnerabilidad (alfa 0,35 / 1 cada 100 ms).
  - Anillo de carga: arco de radio 22 px y 3 px de grosor alrededor del centro del cañón, que se llena en sentido horario de 0 a 700 ms, con marcas fijas de 4 px en 300 y 700 ms. Color `--ink` `#e6e9ff` (dardo), cyan (lanza) o magenta (lanza plena), con glow 8 del mismo color. A carga completa late entre 3 y 5 px de grosor cada 200 ms.
  - Dardo en `--ink` con glow cyan 8. Lanza en cyan con glow 10. Lanza plena con degradado vertical de magenta (punta) a amarillo `#f5ff00` (cola), glow magenta 14 y una estela de 3 rectángulos que se desvanecen, sin glow.
  - Dron: hexágono plano verde `#00ff88` (contorno de 2 px, relleno al 25 %) con visor negro de 12×3 px. Glow 8.
  - Blindado: rombo cyan con rombo interior de 16×14 px; tras perder 1 de vida, el interior desaparece y el contorno pasa a discontinuo. Glow 8.
  - Emisor: triángulo invertido violeta `#aa00ff` con núcleo amarillo de radio 3; en aviso crece a radio 6 y parpadea cada 75 ms. Glow 8 solo en el contorno.
  - Disparo enemigo naranja `#ff7700`, sin glow. Al borrarlo una lanza plena, destello `--ink` de 4 px durante 100 ms.
  - Aviso de perforación: `×2`, `×4`, `×8`, `×16` o `×32` en `14px monospace` amarillo sobre el enemigo destruido, que sube 20 px y se desvanece en 500 ms, sin glow.
  - Explosión: 8 partículas de 3 px del color del enemigo, a 120 px/s, que se desvanecen en 300 ms, sin glow.
  - Materialización: alfa de 0 a 1 en 600 ms al aparecer cada oleada.
- **Canvas** de 800×600 lógicos, que ya es 4:3, escalado por CSS para llenar `.crt-screen`, con el buffer multiplicado por `devicePixelRatio` (máx. 2). Los enemigos que salen por un borde se recortan en el borde del canvas.
- `components/games/InvasoresGame.tsx` (client) y su entrada `invasores` en el registro, con `next/dynamic` y `ssr: false`.
- **Integración con el Reproductor:**
  - HUD: `Puntuación`, `Vidas` (3 al empezar, hasta 5) y `Nivel` (la oleada real).
  - Pantalla de inicio con `← → / A D MOVER · ESPACIO CARGAR Y DISPARAR · P PAUSA` y `PULSA ESPACIO PARA EMPEZAR`. La oleada 1 y el cañón están dibujados y quietos hasta pulsar ESPACIO.
  - Pausa con `PAUSA`, `P`, `Escape`, `visibilitychange` y `blur`. Filas, descenso, fuego, invulnerabilidad y animaciones se congelan, y la carga en curso se cancela sin disparar.
  - `FIN`, la última vida o la invasión abren el modal. `JUGAR DE NUEVO` vuelve a la pantalla de inicio.
- **Teclado:**
  - `←`/`→` y `A`/`D` mueven el cañón mientras se mantienen. ESPACIO empieza la partida; en `playing`, mantenerlo carga y soltarlo dispara. `P`/`Escape` piden pausa.
  - Las flechas y ESPACIO no hacen scroll.
  - Las teclas dentro de `input`, `textarea` o `contenteditable` y las que llevan modificadores se ignoran.
- **Catálogo:** una migración nueva pone `accepts_scores = true` en `invasores`. El título `INVASORES`, los textos, el cover `cover-invaders`, la categoría SHOOTER, el color green y el `sort_order` 5 no cambian.
- **Guardado de puntuaciones** con el flujo de SPEC 06, sin cambios en `saveScore`, las vistas ni la RLS.

**Out of scope (para specs futuras):**

- Sprites o cualquier asset externo.
- Controles táctiles o por ratón.
- Sonido y música.
- Barreras, nave bonus, power-ups, picados de enemigos, disparo continuo.
- Modo de dos jugadores.
- Cambiar el título, los textos, el cover o el color de INVASORES.
- Cambios en `saveScore`, la RLS o las vistas del leaderboard.
- Tests automatizados.

## Data model

No se crean tablas. Cambia una fila del catálogo y hay estructuras nuevas en memoria.

```sql
-- supabase/migrations/<timestamp>_invasores_accepts_scores.sql
-- INVASORES (variante LANZA) becomes a real game that saves scores.
-- The row already exists; title, texts, cover, color, category and sort_order stay.
update public.games
set accepts_scores = true
where id = 'invasores';
```

```ts
// components/games/registry.ts (nueva entrada)
invasores: {
  component: dynamic(() => import("./InvasoresGame"), { ssr: false }),
  controls: "← → / A D MOVER · ESPACIO CARGAR Y DISPARAR · P PAUSA",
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
  chargeSpeedFactor: 0.5,
  minX: 24, // centro
  maxX: 776,
  startX: 400,
} as const;
export const CANNON_HITBOX = { w: 40, h: 18 } as const;
export const CHARGE = { lanceMs: 300, fullMs: 700, reloadMs: 150 } as const;
export const TIERS = {
  dart: { w: 3, h: 14, speed: 700, damage: 1, pierce: 1, clearsShots: false },
  lance: { w: 4, h: 36, speed: 760, damage: 2, pierce: 3, clearsShots: false },
  full: {
    w: 6,
    h: 56,
    speed: 820,
    damage: 2,
    pierce: Infinity,
    clearsShots: true,
  },
} as const;
export const ENEMY_SHOT = { w: 4, h: 12 } as const;
export const ENEMY_KINDS = {
  drone: { w: 28, h: 24, hp: 1, points: 10 },
  shield: { w: 30, h: 26, hp: 2, points: 20 },
  emitter: { w: 28, h: 24, hp: 1, points: 30 },
} as const;
export const LANES = {
  startY: 70, // borde superior de la fila 0
  spacingY: 46,
  loopW: 840,
  loopMinX: -20, // centros en [−20, 820)
  factors: [1.0, 0.7, 1.3, 0.85, 1.15, 0.6],
} as const;
export const BASE_ROWS = 3;
export const MAX_ROWS = 6;
export const BASE_PER_ROW = 5;
export const MAX_PER_ROW = 8;
export const GROW_EVERY = 2; // oleadas por fila extra y por enemigo extra por fila
export const EMITTER_ROW0_FROM_WAVE = 2;
export const SHIELD_ROW1_FROM_WAVE = 3;
export const SHIELD_ROW3_FROM_WAVE = 6;
export const BASE_ROW_SPEED = 40; // px/s
export const ROW_SPEED_STEP = 6;
export const MAX_ROW_SPEED = 112;
export const DROP = 14; // px
export const DROP_ANIM_MS = 250;
export const BASE_DROP_MS = 3000;
export const DROP_STEP_MS = 150;
export const MIN_DROP_MS = 1200;
export const BASE_FIRE_MS = 1400;
export const FIRE_STEP_MS = 75;
export const MIN_FIRE_MS = 500;
export const BASE_ENEMY_SHOT_SPEED = 210; // px/s
export const ENEMY_SHOT_STEP = 15;
export const MAX_ENEMY_SHOT_SPEED = 390;
export const EMITTER_WEIGHT = 3;
export const EMITTER_WARN_MS = 300;
export const MAX_PIERCE_MULT = 32;
export const EFFICIENCY_POINTS = 20; // × max(0, 2·enemigos − tiros) × oleada
export const START_LIVES = 3;
export const MAX_LIVES = 5;
export const EXTRA_LIFE_EVERY = 20_000;
export const INVULN_MS = 1500;
export const BLINK_MS = 100;
export const HIT_FLASH_MS = 150;
export const SPAWN_FADE_MS = 600;
export const WAVE_GAP_MS = 1200;
export const POPUP_MS = 500;
export const POPUP_RISE = 20; // px
export const SHOT_CLEAR_FLASH_MS = 100;
export const FULL_PULSE_MS = 200;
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
  cannon: "#00f5ff",
  cannonHit: "#ff006e",
  chargeDart: "#e6e9ff",
  chargeLance: "#00f5ff",
  chargeFull: "#ff006e",
  dart: "#e6e9ff",
  lance: "#00f5ff",
  fullHead: "#ff006e",
  fullTail: "#f5ff00",
  drone: "#00ff88",
  droneVisor: "#000",
  shield: "#00f5ff",
  emitter: "#aa00ff",
  emitterCore: "#f5ff00",
  enemyShot: "#ff7700",
  popup: "#f5ff00",
  flash: "#e6e9ff",
} as const;
```

```ts
// lib/invasores/entities.ts — tipos y funciones puras
export type EnemyKind = "drone" | "shield" | "emitter";
export type Tier = "dart" | "lance" | "full";
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Enemy {
  id: number; // único en la oleada (para el conjunto de tocados)
  row: number;
  kind: EnemyKind;
  hp: number;
  alive: boolean;
  loopX: number; // posición en el bucle, en [0, 840)
  warnMs: number; // > 0 mientras un Emisor avisa
}
export interface Formation {
  wave: number;
  rows: number;
  perRow: number;
  originY: number;
  dropTarget: number;
  dropMs: number; // ms hasta el próximo paso de descenso
  fadeMs: number; // > 0 mientras se materializa
  shotsFired: number; // para el bonus de eficiencia
  enemies: Enemy[];
}
export interface Projectile {
  tier: Tier;
  x: number; // centro
  y: number; // borde superior
  pierceLeft: number;
  kills: number;
  touched: Set<number>; // ids de enemigos ya tocados por este tiro
}
export interface EnemyShot {
  x: number;
  y: number;
  vy: number;
}
export interface Popup {
  x: number;
  y: number;
  text: string; // "×2" … "×32"
  elapsed: number; // ms
}
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  elapsed: number; // ms
}
export function waveRows(wave: number): number; // min(3 + floor((wave − 1) / 2), 6)
export function wavePerRow(wave: number): number; // min(5 + floor((wave − 1) / 2), 8)
export function rowKind(row: number, wave: number): EnemyKind;
export function rowSpeed(row: number, wave: number): number; // con signo: + derecha (filas pares), − izquierda
// |v| = min(40 + 6·(wave − 1), 112) · LANES.factors[row]
export function dropIntervalMs(wave: number): number; // max(3000 − 150·(wave − 1), 1200)
export function fireIntervalMs(wave: number): number; // max(1400 − 75·(wave − 1), 500)
export function enemyShotSpeed(wave: number): number; // min(210 + 15·(wave − 1), 390)
export function buildFormation(wave: number): Formation;
// loopX inicial = (i + (row impar ? 0.5 : 0))·(840 / perRow); originY = 70; fadeMs = 600
export function wrapLoop(x: number): number; // módulo 840 en [0, 840)
export function enemyRect(f: Formation, e: Enemy): Rect;
// centro x = −20 + loopX; y = originY + row·46
export function tierFor(chargeMs: number): Tier; // < 300 dart, < 700 lance, si no full
export function pierceMult(kills: number): number; // min(2^(kills − 1), 32); kills ≥ 1
export function efficiencyBonus(
  enemies: number,
  shots: number,
  wave: number,
): number; // max(0, 2·enemies − shots)·20·wave
export function lowestBottom(f: Formation): number | null;
export function overlaps(a: Rect, b: Rect): boolean;
export function pickShooter(
  enemies: Enemy[],
  f: Formation,
  rand: () => number,
): Enemy | null; // vivos y visibles; peso 3 Emisor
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
  setPaused(paused: boolean): void; // congela update() y la entrada; cancela la carga; el último frame queda dibujado
  reset(): void; // partida nueva en fase "ready"
  destroy(): void; // cancela rAF y elimina todos los listeners; idempotente
}

export function createInvasoresGame(
  canvas: HTMLCanvasElement,
  callbacks: InvasoresCallbacks,
): InvasoresGame;
```

Convenciones:

- **Fase `ready`:** se dibujan las estrellas, las guías de carril, la superficie, el cañón centrado sin anillo y la oleada 1 materializada y quieta. ESPACIO llama a `onStart`, pasa a `playing` y arranca la materialización de 600 ms. Esa pulsación no carga: `spaceArmed` se activa con el primer `keyup` de ESPACIO tras `onStart`, y ese `keyup` no dispara.
- **Fase `playing`:** cada frame se recorta `dt` a `MAX_DT_MS`. El orden es:
  1. Mover el cañón (a la mitad si `charging`) y recortar su centro a `[24, 776]`.
  2. Carga: bajar `reloadMs`; si ESPACIO está mantenido y armado, no hay proyectil y `reloadMs` es 0, `charging = true` y `chargeMs = min(chargeMs + dt, 700)`.
  3. Formación: si `fadeMs > 0`, restarlo y no hacer nada más. Si no, sumar `rowSpeed × dt` al `loopX` de cada enemigo vivo (con `wrapLoop`), avanzar el paso de descenso (cuando `dropMs` llega a 0, `dropTarget += 14` y se reinicia) e interpolar `originY` hacia `dropTarget` a 56 px/s (14 px en 250 ms).
  4. En `ceil(dt / PHYSICS_STEP_MS)` sub-pasos: mover el proyectil y los disparos enemigos; comprobar el proyectil contra los enemigos vivos que no estén en `touched` (de abajo arriba) y, si es lanza plena, contra los disparos enemigos; comprobar cada disparo enemigo contra la hitbox del cañón (salvo invulnerable).
  5. Temporizador de fuego enemigo (solo sin `fadeMs`) y avisos de Emisores.
  6. Comprobar la invasión (`lowestBottom ≥ 530` → `gameover`).
  7. Si no quedan enemigos: sumar el bonus de eficiencia (una vez) y contar `WAVE_GAP_MS`; al terminar, `buildFormation(oleada + 1)`.
  8. Avanzar invulnerabilidad, destellos, avisos de perforación y partículas.
  9. `emitStats()`.
- **Disparo:** en el `keyup` de ESPACIO con `charging`, se crea el proyectil de `tierFor(chargeMs)` en el centro superior del cañón, `charging = false`, `chargeMs = 0`. Si la oleada está activa (sin `fadeMs` y con enemigos), `shotsFired += 1`. Al desaparecer el proyectil, `reloadMs = 150`.
- **Impacto del proyectil:** se añade el id a `touched`, se resta el daño a `hp` y `pierceLeft − 1`. Si `hp ≤ 0`: `kills += 1`, se suma `base × pierceMult(kills) × oleada`, partículas y, si `kills ≥ 2`, un aviso `×2^(kills − 1)` (máx. `×32`). Si `pierceLeft` llega a 0, el proyectil desaparece.
- **Impacto en el cañón:** `lives − 1`, `charging = false`, `chargeMs = 0`; si `lives` llega a 0, `gameover`. Si no, se borran los disparos enemigos, `invulnMs = 1500` y destello de 150 ms. El proyectil propio en vuelo sigue.
- **Vidas extra:** tras cada suma, mientras `score ≥ nextExtraLife`, se suma 1 vida (si hay menos de 5) y `nextExtraLife += 20000`.
- **Fase `gameover`:** al perder la última vida o por invasión, el motor llama a `onGameOver` una vez (flag `gameOverSent`) y deja de procesar la entrada. El último frame queda dibujado.
- **Entrada:**
  - `keydown`/`keyup` en `window`, con `e.code` (`ArrowLeft`, `ArrowRight`, `KeyA`, `KeyD`, `Space`, `KeyP`, `Escape`). Mapa `keys` de teclas mantenidas. El `keydown` de ESPACIO con `e.repeat` no cambia nada (la carga depende de `keys`, no de la repetición).
  - `blur`, `setPaused` y `reset` vacían el mapa de teclas, desarman ESPACIO y cancelan la carga sin disparar (`charging = false`, `chargeMs = 0`).
  - `preventDefault()` solo en flechas y ESPACIO (`keydown` y `keyup`), solo en `ready` (ESPACIO) y `playing`, sin pausa.
  - En pausa o en `gameover` no hay `preventDefault`, así ESPACIO activa el botón enfocado del modal.
  - `P`/`Escape` llaman a `onPauseToggle` solo si `!e.repeat`.
- **Tiempo:** al reanudar o tras `reset()`, `lastTime = null`, así que el primer frame tiene `dt = 0`. La carga, la recarga y los demás temporizadores son en ms de juego.
- **Azar:** `Math.random` para tirador, estrellas y partículas. La formación, los tipos y las velocidades de cada oleada son deterministas.
- **Puntuación:** toda suma pasa por `addScore(n)`, que satura en `MAX_SCORE`.
- **Stats:** `emitStats()` compara `score`, `lives` y `level` con el último envío. Tras `reset()`, `lastStats = null` y se vuelve a emitir.
- **Dibujo:** cada `draw()` empieza con `setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0)` y `shadowBlur = 0`. Orden: fondo, estrellas, guías de carril, superficie, enemigos, disparos enemigos, proyectil, cañón, anillo de carga, partículas y avisos de perforación. Los enemigos con el centro en `[−20, 0)` o `(800, 820)` se dibujan recortados por el borde. El canvas no dibuja puntuación, vidas, nivel, `PAUSA` ni `GAME OVER`.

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
2. Crear `lib/invasores/constants.ts` y `lib/invasores/entities.ts` con los tipos y las funciones puras (curvas por oleada, tipos por fila, velocidades con signo, bucle, niveles de tiro, multiplicador de perforación, bonus de eficiencia, tirador). `npm run lint` pasa.
3. Crear `lib/invasores/engine.ts`: estado encapsulado, loop con `requestAnimationFrame`, tope de `dt` y sub-pasos, fases, entrada con mantener/soltar ESPACIO y las reglas de `preventDefault`, carga y recarga, proyectil con perforación y conjunto de tocados, filas en bucle, descenso, fuego enemigo con aviso, vidas e invulnerabilidad, invasión, oleadas, callbacks, tope de puntuación y `setPaused`, `reset` y `destroy`. Dibujo básico con rectángulos planos. `npm run build` pasa.
4. Añadir al motor el dibujo neón: estrellas, guías de carril, superficie, cañón con glow y parpadeo, anillo de carga por nivel, los tres proyectiles, las tres formas de enemigo con aviso del Emisor, avisos de perforación, explosiones, destellos y materialización. `npm run build` pasa.
5. Crear `components/games/InvasoresGame.tsx` (misma estructura que `SnakeGame.tsx`) y la entrada `invasores` en el registro. `npm run build` y `npm run lint` pasan.
6. Crear la migración y aplicarla con `npx supabase db push`. `npx supabase migration list --remote` la muestra aplicada, `npm run db:types` no produce diff y `get_advisors` (security) no reporta alertas nuevas.
7. Verificar en el navegador todos los criterios de aceptación en `/games/invasores/play`, `/games/invasores`, `/hall-of-fame`, `/games/rocas/play`, `/games/tetris/play`, `/games/block-buster/play`, `/games/snake/play` y un simulado (p. ej. `/games/gloton/play`). `npm run build` y `npm run lint` pasan.

## Acceptance criteria

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `/games/invasores/play` muestra el canvas en el CRT con las estrellas, las guías de carril, la superficie, el cañón cyan centrado y la oleada 1 (3 filas de 5 Drones verdes), más la pantalla de inicio con `← → / A D MOVER · ESPACIO CARGAR Y DISPARAR · P PAUSA` y `PULSA ESPACIO PARA EMPEZAR`.
- [ ] Nada se mueve hasta pulsar ESPACIO, y esa pulsación (ni su `keyup`) no dispara. Tras 600 ms de materialización, las filas 0 y 2 corren a la derecha, la 1 a la izquierda, y los enemigos que salen por un borde reaparecen por el otro.
- [ ] El HUD muestra `Puntuación` 0, `Vidas` 3 y `Nivel` `01`.
- [ ] Un toque corto de ESPACIO lanza un dardo que destruye a un solo enemigo y suma exactamente `10 × oleada` por un Dron.
- [ ] Mantener ESPACIO llena el anillo: blanco, cyan desde 300 ms y magenta (latiendo) a 700 ms; mientras tanto el cañón se mueve a la mitad de velocidad. Soltar lanza el nivel que marca el anillo.
- [ ] Una lanza atraviesa como máximo 3 enemigos; una lanza plena atraviesa toda la columna y borra los disparos naranjas que toca.
- [ ] Dos Drones destruidos por el mismo tiro suman `10 × 1 × oleada + 10 × 2 × oleada` y aparece `×2` en amarillo sobre el segundo.
- [ ] No se puede cargar mientras el proyectil propio está en pantalla; si se mantiene ESPACIO, la carga empieza al desaparecer.
- [ ] Un dardo no destruye a un Blindado (pierde su rombo interior); una lanza sí.
- [ ] El núcleo de un Emisor crece y parpadea antes de que dispare.
- [ ] Un disparo naranja que toca el cañón resta 1 en `Vidas`, cancela la carga, borra los disparos enemigos y el cañón parpadea 1,5 s sin recibir daño.
- [ ] Al destruir el último enemigo se suma el bonus de eficiencia, y tras una pausa breve aparece la oleada 2 (con Emisores en la fila de arriba) y `Nivel` pasa a `02`.
- [ ] Al llegar a 20.000 puntos `Vidas` sube en 1 (nunca por encima de 5).
- [ ] Si un enemigo llega a la altura del cañón, se abre `FIN DEL JUEGO` aunque queden vidas. Al perder la última vida, también. ESPACIO no reinicia la partida.
- [ ] El proyectil no se salta enemigos ni toca dos veces al mismo, aunque se fuerce un frame largo (CPU throttling ×6 en DevTools).
- [ ] El canvas no dibuja puntuación, vidas, nivel, `PAUSA` ni `GAME OVER`.
- [ ] Las flechas y ESPACIO no hacen scroll en la página.
- [ ] `PAUSA`, `P` y `Escape` congelan el juego (filas, descenso, disparos y parpadeo), cancelan la carga sin disparar y muestran `EN PAUSA`. Las teclas de juego no hacen nada en pausa. `REANUDAR`, `P` y `Escape` lo reanudan sin saltos.
- [ ] Cambiar de pestaña con ESPACIO mantenido y volver deja el juego en `EN PAUSA`, sin disparo ni carga pendiente.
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

- **Yes:** conectar el juego a la entrada `invasores` existente sin cambiar textos. Su categoría, su cover y su descripción ("abre fuego con precisión… antes de que toquen la superficie") ya describen este juego.
- **No:** crear una entrada nueva. Habría un simulado y un real del mismo género en el catálogo.
- **Yes:** carpeta `lib/invasores/` y componente `InvasoresGame`, con el id del catálogo, como en SPEC 07–09. El nombre de la variante (LANZA) no aparece en el código ni en la interfaz.
- **Yes:** filas independientes en bucle, con velocidades y sentidos distintos. Las alineaciones aparecen y desaparecen, y el timing se vuelve la habilidad central. Evita la marcha lateral en conjunto que identifica al clásico.
- **No:** filas que rebotan en los bordes. Las alineaciones serían más periódicas y fáciles de memorizar.
- **Yes:** un solo botón con tres niveles de carga (300 y 700 ms). Mantiene los controles mínimos y da tres herramientas distintas.
- **Yes:** un solo proyectil en pantalla con 150 ms de recarga. Cada tiro importa y el bonus de eficiencia tiene sentido.
- **No:** disparo continuo. Anularía la carga y la perforación.
- **Yes:** perforación exponencial (×1, ×2, ×4… ×32). Un tiro perfecto vale mucho más que muchos tiros sueltos, lo que separa a los mejores en el leaderboard.
- **Yes:** la lanza plena borra disparos enemigos. Recompensa la carga completa con defensa, compensando el riesgo de moverse a la mitad de velocidad.
- **Yes:** guías de carril con flechas en el canvas. Hacen legible el sentido de cada fila a 375 px; son información del juego en curso, como `SIGUIENTE` en TETRIS.
- **Yes:** avisos `×2`…`×32` en el canvas. Explican la puntuación en el momento sin dibujar la puntuación (que sigue en el HUD).
- **Yes:** formas geométricas (hexágono, rombo, triángulo invertido) con colores de la paleta. Originales y legibles.
- **No:** barreras destructibles, nave bonus o picados. Son rasgos que identifican a juegos comerciales concretos.
- **Yes:** la invasión termina la partida aunque queden vidas. Cumple el texto del catálogo.
- **Yes:** 3 vidas con vida extra cada 20.000 puntos (máx. 5) y oleadas infinitas con tope en la 13. Sin techo de puntuación.
- **Yes:** sub-pasos de 4 ms y conjunto `touched` por proyectil. A 820 px/s la lanza plena avanza ~3,3 px por sub-paso y nunca cuenta dos veces al mismo enemigo.
- **Yes:** pausa, `blur` y pérdida de vida cancelan la carga sin disparar. Sin `keyup` fiable tras perder el foco, disparar sería impredecible.
- **Yes:** ESPACIO como tecla de inicio, como en los demás juegos reales. La pulsación de inicio no carga ni dispara.
- **Yes:** tope de `dt` de 50 ms y de puntuación de 9.999.999. Una partida excelente ronda los 490.000 puntos.
- **Yes:** `accepts_scores = true` en una migración nueva. Las anteriores ya están aplicadas y no se editan.
- **No:** sonido. Queda fuera de scope.

## Risks

| Risk                                                                                                | Mitigation                                                                                                            |
| --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Loops o listeners duplicados con Strict Mode o Activity                                             | `destroy()` idempotente y un motor por montaje. `GamePlayer` ya reinicia su estado al ocultarse la ruta.              |
| Teclas capturadas mientras se escriben las iniciales (`A`, `D`)                                     | Se ignoran `input`, `textarea` y `contenteditable`. En `gameover` y en pausa el motor no procesa la entrada.          |
| Se pierde el `keyup` de ESPACIO (cambio de pestaña, foco en otro elemento) y la carga queda colgada | `blur`, `setPaused` y `reset` cancelan la carga y vacían `keys`; hay un criterio de aceptación para esto.             |
| La pulsación o el `keyup` de ESPACIO que empieza la partida dispara                                 | `spaceArmed` solo se activa con el primer `keyup` tras `onStart`, y ese `keyup` no dispara.                           |
| El proyectil largo toca dos veces al mismo enemigo o se salta uno                                   | Conjunto `touched` por proyectil y sub-pasos de 4 ms. Hay un criterio de aceptación con CPU throttling.               |
| Un enemigo en el borde del bucle se ve partido o recibe un impacto "invisible"                      | Se dibuja recortado; el proyectil solo existe en `[24, 776]` y los tiradores deben tener el centro dentro del canvas. |
| La lanza plena resulta demasiado fuerte (oleadas fáciles)                                           | Valores en `constants.ts`: subir `CHARGE.fullMs` o limitar `TIERS.full.pierce`, según las pruebas.                    |
| `shadowBlur` en 48 enemigos más el anillo y la lanza plena baja los FPS                             | Glow de radio 8 en contornos agrupado por tipo; partículas, guías, avisos y disparos enemigos sin glow.               |
| El catálogo cacheado en `npm run dev` sigue mostrando el modo demo tras `db push`                   | Reiniciar el servidor de desarrollo. El build siempre lee el catálogo de nuevo.                                       |
| Las puntuaciones de prueba quedan en la base real                                                   | Al terminar se pregunta al usuario si se borran con `execute_sql`.                                                    |

## What is **not** in this spec

- Sprites o assets externos.
- Controles táctiles o por ratón.
- Sonido y música.
- Barreras, nave bonus, power-ups, picados y disparo continuo.
- Modo de dos jugadores.
- Cambios en el título, los textos, el cover o el color de INVASORES.
- Cambios en el guardado, la RLS o las vistas.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
