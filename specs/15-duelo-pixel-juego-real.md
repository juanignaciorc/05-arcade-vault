# SPEC 15 — DUELO PIXEL jugable: duelo de paletas contra una escalera de rivales CPU, con skins, mando táctil y leaderboard real

> **Status:** Implemented
> **Depends on:** SPEC 05, SPEC 06, SPEC 07, SPEC 10, SPEC 11, SPEC 12, SPEC 14
> **Date:** 2026-12-05
> **Objective:** Crear DUELO PIXEL, un duelo de paletas en el que el jugador se enfrenta a una escalera infinita de rivales CPU cada vez más rápidos y suma puntos por devoluciones, goles y rivales vencidos, y montarlo en `/games/duelo-pixel/play` como séptimo juego real del Reproductor, con sus 3 skins, mando táctil y puntuaciones guardadas en el leaderboard.

## Por qué existe esta spec

`duelo-pixel` (título DUELO PIXEL, VERSUS, `cover-duelo`, color cyan, `sort_order` 8) es hoy un juego simulado: los puntos suben solos y el modal muestra `MODO DEMO · ESTA PUNTUACIÓN NO SE GUARDA`. Es el siguiente de la lista "Pendientes" de `references/game-suggestions-todo.md` (encaje 22/30) y el único camino para cubrir la categoría VERSUS, que hoy no tiene ningún juego real.

El `game-planner` dejó dos condiciones: **rediseñar la puntuación** para que tenga sentido en un leaderboard (un partido a 11 contra la CPU no da un número comparable) y **dejar fuera el modo de 2 jugadores**. Esta spec resuelve las dos con una **escalera de rivales**: cada rival CPU cae con 3 goles del jugador, el siguiente es más rápido y más preciso, y la partida termina cuando el jugador recibe su tercer gol (vidas). La puntuación premia las devoluciones (con racha), los goles, los golpes de filo y cada rival vencido.

No hay diseño previo en `specs/game-jam/` para este id ni código en `references/started-games/`: es un juego nuevo. El género (dos paletas y una pelota) es genérico; el look es el del Vault (vectores neón, pelota con estela, marcadores de duelo con pips) y no imita ningún juego comercial concreto (sin dígitos gigantes de marcador, sin sonidos, sin la red de puntos centrada característica).

La plataforma ya está generalizada (SPEC 07), tiene skins (SPEC 10) y mando táctil (SPEC 11): esta spec no toca `GamePlayer`, `TouchPad`, `types.ts`, `lib/skins.ts` ni `lib/input.ts`.

## Scope

**In:**

- **Juego nuevo en TypeScript** en `lib/duelo-pixel/`: paletas, pelota, CPU, partículas, más un motor `createDueloPixelGame(canvas, callbacks)` sin estado global.
- **Reglas:**
  - Canvas lógico de 800×600. La cancha va de `y = 40` (pared superior, `COURT.top`) a `y = 560` (pared inferior, `COURT.bottom`); la pelota rebota en ambas.
  - **Paleta del jugador** (izquierda) de 12×84 px con el borde izquierdo en `x = 36`; **paleta CPU** (derecha) de 12×84 px con el borde derecho en `x = 764`. Las dos empiezan centradas en `y = 300` y su centro queda dentro de `[top + 42, bottom − 42]`.
  - El jugador mueve su paleta a 480 px/s con `↑`/`↓` o `W`/`S` mientras se mantienen.
  - **Pelota:** círculo de radio 7. Velocidad de saque `serveSpeed(nivel) = min(380 + 25 × (nivel − 1), 605)` px/s; cada devolución (de cualquiera de las dos paletas) suma 18 px/s, hasta `maxSpeed(nivel) = min(760 + 20 × (nivel − 1), 940)`.
  - **Rebote en paleta:** con `o = (yPelota − centroPaleta) / 42` recortado a `[−1, 1]`, el ángulo de salida es `o × 60°` respecto de la horizontal, hacia el campo contrario. `|o| ≥ 0,75` es un **golpe de filo**: si lo da el jugador, la devolución vale doble y la pelota gana 40 px/s extra (con el mismo tope).
  - **Saque:** en el centro (400, 300), con un ángulo al azar en `[−30°, 30°]`. El primer saque de cada rival va hacia la CPU; después de cada gol va hacia quien lo recibió. Antes de cada saque la pelota espera quieta 900 ms (el primero de la partida y el de cada rival nuevo, 1200 ms).
  - **CPU:** mientras la pelota va hacia ella y está a la derecha de `x = 800 − reactDist(nivel)`, predice la `y` de llegada (con los rebotes en las paredes) y mueve su centro hacia `predicción + error` a `cpuSpeed(nivel)` px/s, con zona muerta de 4 px. El `error` se elige al azar en `[−aimError, aimError]` cada vez que el jugador devuelve, y además se le suma un desvío de golpe al azar en `[−30, 30]` px (para que la CPU no devuelva siempre recto). Si la pelota se aleja, vuelve al centro a la mitad de su velocidad.
    - `cpuSpeed(nivel) = min(250 + 30 × (nivel − 1), 520)` px/s.
    - `reactDist(nivel) = min(360 + 30 × (nivel − 1), 630)` px.
    - `aimError(nivel) = max(46 − 4 × (nivel − 1), 10)` px (con 46 px y una paleta de 84 a veces falla).
  - **Goles:** la pelota que sale por la izquierda (`x + r < 0`) es gol de la CPU; por la derecha (`x − r > 800`), gol del jugador.
  - **Duelo:** cada rival cae cuando el jugador le marca 3 goles (`GOALS_TO_WIN`). Los goles de la CPU contra ese rival no se reponen. Al vencerlo hay una pausa de 1200 ms, el nivel sube en 1 y el marcador del duelo vuelve a 0–0.
  - **Vidas:** 3 al empezar. Cada gol de la CPU resta 1 vida. Vencer a un rival da 1 vida, hasta un máximo de 5. La partida termina al perder la última vida.
  - **Puntuación** (`nivel` = número de rival):
    - Devolución del jugador: `10 × min(racha, 5) × nivel`, donde `racha` = devoluciones del jugador en el punto en curso (1, 2, 3…); el golpe de filo la duplica.
    - Gol del jugador: `300 × nivel`.
    - Rival vencido: `1000 × nivel`.
  - Tope de puntuación de 9.999.999 y de `dt` de 50 ms, como en los otros juegos. La pelota se mueve en sub-pasos de como máximo 4 ms (a 940 px/s avanza 3,8 px por sub-paso, menos que el ancho de la paleta, 12 px). Desde el nivel 10 todos los valores están en su tope; los rivales no se acaban nunca.
- **Paleta neón del Vault** sobre negro, con vectores (colores de la skin `classic`; las otras skins cambian solo los colores):
  - Fondo `#000`. Paredes: líneas de 2 px en `y = 40` y `y = 560` en `line` (`#0e4d55`).
  - Línea central vertical **continua** de 2 px en `x = 400`, entre las paredes, en `net` (`--ink-faint` `#4a4f70`), con un rombo de 16×16 px de contorno en el centro (decoración).
  - Paleta del jugador cyan `#00f5ff` y de la CPU magenta `#ff006e`, rectángulos con glow. Al golpear, la paleta se dibuja en `flash` (`--ink` `#e6e9ff`) 120 ms.
  - Pelota amarilla `#f5ff00` con glow y una estela de 6 posiciones anteriores (cuadrados de 4 px en `trail`, alfa decreciente, sin glow).
  - Golpe de filo: un anillo en `edge` (`--ink`) que crece de radio 8 a 28 px y se desvanece en 250 ms en el punto de contacto, sin glow.
  - **Pips del duelo** (indicador del momento, no del HUD): arriba de la pared superior, 3 cuadrados de 10×10 px a la izquierda del centro (goles del jugador al rival) y, a la derecha, un cuadrado lleno por cada gol de la CPU desde que empezó el rival (hasta 5, el máximo de vidas). Los pips del jugador vacíos llevan contorno de 1 px en `pipEmpty` (`--ink-faint`); los llenos, de ambos lados, van en `pip` (`--ink`).
  - Gol: 12 partículas de 3 px del color de quien recibió el gol, desde donde salió la pelota, a 160 px/s, 400 ms, sin glow.
- **Skins (SPEC 10)** en `lib/duelo-pixel/skins.ts`: `classic` (default), `neon` y `retro`, con las mismas claves (ver Data model). El motor dibuja siempre desde la skin activa, sin literales de color en `engine.ts`/`entities.ts`, y `setSkin(id)` cambia la paleta sin reiniciar la partida. Glow = `skin.glow` (0 en retro). Contrastes medidos (WCAG 2.x, script en el scratchpad):
  - paleta del jugador ≥ 7:1 contra `background`;
  - paleta CPU, pelota, `pip`, `flash` y `edge` ≥ 4,5:1 contra `background`;
  - `line`, `net`, `pipEmpty` y `trail` no se exigen como contenido: `line`, `net` y `pipEmpty` son decoración (entre 1,5:1 y 3:1); `trail` usa el color de la pelota.
- **Mando táctil (SPEC 11):** entrada `touch` en el registro con `▲` (`up`) y `▼` (`down`), mantener para mover, en el grupo izquierdo; el grupo derecho queda vacío. El toque en la pantalla de inicio empieza la partida (`start`).
- **Canvas** de 800×600 lógicos (4:3), escalado por CSS para llenar `.crt-screen`, con el buffer × `devicePixelRatio` (máx. 2).
- `components/games/DueloPixelGame.tsx` (client, misma estructura que `InvasoresGame.tsx`) y su entrada `duelo-pixel` en el registro, con `next/dynamic` y `ssr: false`, `skins` (swatch: fondo, paleta del jugador, paleta CPU) y `touch`.
- **Integración con el Reproductor:**
  - HUD: `Puntuación`, `Vidas` (3 al empezar, hasta 5) y `Nivel` (el número de rival).
  - Pantalla de inicio con `↑ ↓ / W S MOVER · P PAUSA` y `PULSA ESPACIO PARA EMPEZAR`. La cancha, las paletas centradas y la pelota en el centro están dibujadas y quietas hasta pulsar ESPACIO.
  - Pausa con `PAUSA`, `P`, `Escape`, `visibilitychange` y `blur`: la pelota, la CPU, las esperas de saque y las animaciones se congelan.
  - `FIN` o la última vida abren el modal. `JUGAR DE NUEVO` vuelve a la pantalla de inicio.
- **Teclado:** `↑`/`↓` y `W`/`S` mueven la paleta mientras se mantienen. ESPACIO solo empieza la partida. `P`/`Escape` piden pausa. Las flechas y ESPACIO no hacen scroll. Las teclas dentro de `input`, `textarea` o `contenteditable` y las que llevan modificadores se ignoran.
- **Catálogo:** una migración nueva pone `accepts_scores = true` en `duelo-pixel` y **corrige el texto largo**, que hoy promete una "partida local a dos jugadores" que el juego no tendrá: `'El duelo más puro: dos paletas verticales se enfrentan por rebotar una pelota luminosa. Vence a una escalera de rivales CPU, cada uno más rápido y certero que el anterior.'`. El título, el `short`, el cover `cover-duelo`, la categoría VERSUS, el color cyan y el `sort_order` 8 no cambian.
- **Guardado de puntuaciones** con el flujo de SPEC 06, sin cambios en `saveScore`, las vistas ni la RLS.

**Out of scope (para specs futuras):**

- Modo de dos jugadores locales u online.
- Control por ratón o por arrastre del dedo sobre el canvas.
- Sonido y música.
- Power-ups, varias pelotas, obstáculos en la cancha.
- Cambiar el título, el `short`, el cover o el color de DUELO PIXEL.
- Cambios en `saveScore`, la RLS o las vistas del leaderboard.
- Tests automatizados.

## Data model

No se crean tablas. Cambia una fila del catálogo y hay estructuras nuevas en memoria.

```sql
-- supabase/migrations/<timestamp>_duelo_pixel_accepts_scores.sql
-- DUELO PIXEL becomes a real game that saves scores (SPEC 15).
-- The 2-player mode is out of scope, so the long text stops promising it.
update public.games
set accepts_scores = true,
    long = 'El duelo más puro: dos paletas verticales se enfrentan por rebotar una pelota luminosa. Vence a una escalera de rivales CPU, cada uno más rápido y certero que el anterior.'
where id = 'duelo-pixel';
```

```ts
// components/games/registry.ts (nueva entrada)
"duelo-pixel": {
  component: dynamic(() => import("./DueloPixelGame"), { ssr: false }),
  controls: "↑ ↓ / W S MOVER · P PAUSA",
  startKey: "ESPACIO",
  initialStats: { score: 0, lives: 3, level: 1 },
  touch: {
    left: [
      { action: "up", label: "▲", ariaLabel: "Subir la paleta" },
      { action: "down", label: "▼", ariaLabel: "Bajar la paleta" },
    ],
    right: [],
  },
  skins: SKIN_IDS.map((id) => {
    const skin = DUELO_PIXEL_SKINS[id];
    return { id, name: skin.name, swatch: [skin.background, skin.player, skin.cpu] };
  }),
},
```

```ts
// lib/duelo-pixel/skins.ts
export interface DueloPixelSkin extends SkinBase {
  line: string; // paredes (decoración)
  net: string; // línea central y rombo (decoración)
  player: string;
  cpu: string;
  flash: string; // paleta al golpear
  ball: string;
  trail: string; // estela de la pelota
  edge: string; // anillo del golpe de filo
  pip: string; // gol marcado en el duelo
  pipEmpty: string; // gol pendiente (decoración)
}
export const SKINS: Record<SkinId, DueloPixelSkin>; // classic, neon, retro
```

Paletas (medidas el 2026-12-05; ratios contra `background` en la cabecera de `skins.ts`):

| Clave      | classic   | neon      | retro     |
| ---------- | --------- | --------- | --------- |
| background | `#000000` | `#0a0a0f` | `#050a06` |
| line       | `#0e4d55` | `#5c1a50` | `#143a1d` |
| net        | `#4a4f70` | `#5a2f7a` | `#1a5c29` |
| player     | `#00f5ff` | `#f5ff00` | `#d8ffdb` |
| cpu        | `#ff006e` | `#ff006e` | `#6fdc80` |
| flash      | `#e6e9ff` | `#e6e9ff` | `#2e9e45` |
| ball       | `#f5ff00` | `#00f5ff` | `#d8ffdb` |
| trail      | `#f5ff00` | `#00f5ff` | `#6fdc80` |
| edge       | `#e6e9ff` | `#e6e9ff` | `#d8ffdb` |
| pip        | `#e6e9ff` | `#00ff88` | `#d8ffdb` |
| pipEmpty   | `#4a4f70` | `#5a2f7a` | `#1a5c29` |
| glow       | 10        | 16        | 0         |

```ts
// lib/duelo-pixel/constants.ts
export const W = 800;
export const H = 600;
export const COURT = {
  top: 40,
  bottom: 560,
  centerX: 400,
  centerY: 300,
} as const;
export const PADDLE = {
  w: 12,
  h: 84,
  playerX: 36,
  cpuRight: 764,
  speed: 480,
} as const; // playerX = borde izq.
export const BALL_R = 7;
export const MAX_ANGLE_DEG = 60;
export const SERVE_ANGLE_DEG = 30;
export const EDGE_HIT = 0.75; // |o| ≥ esto → golpe de filo
export const EDGE_BOOST = 40; // px/s
export const HIT_SPEEDUP = 18; // px/s por devolución
export const BASE_SERVE_SPEED = 380;
export const SERVE_STEP = 25;
export const MAX_SERVE_SPEED = 605;
export const BASE_MAX_SPEED = 760;
export const MAX_SPEED_STEP = 20;
export const TOP_MAX_SPEED = 940;
export const BASE_CPU_SPEED = 250;
export const CPU_SPEED_STEP = 30;
export const MAX_CPU_SPEED = 520;
export const BASE_REACT = 360;
export const REACT_STEP = 30;
export const MAX_REACT = 630;
export const BASE_AIM_ERROR = 46;
export const AIM_ERROR_STEP = 4;
export const MIN_AIM_ERROR = 10;
export const CPU_SPIN = 30; // desvío de golpe de la CPU, px
export const CPU_DEAD_ZONE = 4;
export const GOALS_TO_WIN = 3;
export const START_LIVES = 3;
export const MAX_LIVES = 5;
export const RETURN_POINTS = 10;
export const MAX_STREAK = 5;
export const GOAL_POINTS = 300;
export const RIVAL_POINTS = 1000;
export const SERVE_WAIT_MS = 900;
export const FIRST_SERVE_WAIT_MS = 1200;
export const RIVAL_GAP_MS = 1200;
export const FLASH_MS = 120;
export const EDGE_RING_MS = 250;
export const TRAIL_LEN = 6;
export const GOAL_PARTICLES = 12;
export const PARTICLE_SPEED = 160;
export const PARTICLE_MS = 400;
export const PHYSICS_STEP_MS = 4;
export const MAX_DT_MS = 50;
export const MAX_SCORE = 9_999_999;
// Colors live in lib/duelo-pixel/skins.ts (SPEC 10), never in constants/engine/entities.
```

```ts
// lib/duelo-pixel/entities.ts — tipos y funciones puras
export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
}
export function serveSpeed(level: number): number;
export function maxSpeed(level: number): number;
export function cpuSpeed(level: number): number;
export function reactDist(level: number): number;
export function aimError(level: number): number;
export function clampPaddle(centerY: number): number; // [top + 42, bottom − 42]
export function hitOffset(ballY: number, paddleCenter: number): number; // [−1, 1]
export function bounceVelocity(
  offset: number,
  speed: number,
  dir: 1 | -1,
): { vx: number; vy: number };
export function predictY(ball: Ball, targetX: number): number; // con rebotes en las paredes
export function returnPoints(
  streak: number,
  level: number,
  edge: boolean,
): number;
```

```ts
// lib/duelo-pixel/engine.ts
export type DueloPixelPhase = "ready" | "playing" | "gameover";
export interface DueloPixelCallbacks {
  onStats(stats: { score: number; lives: number; level: number }): void; // solo cuando cambia
  onStart(): void; // ready → playing (ESPACIO o "start")
  onGameOver(finalScore: number): void; // una sola vez
  onPauseToggle(): void; // P / Escape
  skin?: SkinId;
}
export interface DueloPixelGame extends GameInput {
  setPaused(paused: boolean): void;
  reset(): void;
  setSkin(id: SkinId): void;
  destroy(): void; // idempotente
}
export function createDueloPixelGame(
  canvas: HTMLCanvasElement,
  callbacks: DueloPixelCallbacks,
): DueloPixelGame;
```

Convenciones (las mismas de SPEC 14):

- **Fase `ready`:** cancha, paletas centradas, pelota quieta en el centro y pips vacíos. ESPACIO (`Space`) o la acción `start` llaman a `onStart` y pasan a `playing` con la espera de 1200 ms del primer saque.
- **Fase `playing`:** cada frame recorta `dt` a `MAX_DT_MS`; mueve la paleta del jugador y la CPU; cuenta la espera de saque o la pausa entre rivales; si la pelota está en juego la mueve en `ceil(dt / 4)` sub-pasos (paredes, paletas, goles); avanza destellos, anillos, partículas y estela; `emitStats()`.
- **Gol:** se detiene la pelota, se crean las partículas, se suman puntos o se resta vida, se reinicia la racha y empieza la espera de saque (o la pausa entre rivales si cayó el rival). Con 0 vidas, `gameover`.
- **Fase `gameover`:** `onGameOver` una vez (flag `gameOverSent`); el motor deja de procesar la entrada; el último frame queda dibujado.
- **Entrada:** `keydown`/`keyup` en `window` con `e.code`; `ArrowUp`/`KeyW` → `up`, `ArrowDown`/`KeyS` → `down`, `Space` → `start` solo en `ready`. `GameInput` (`press`, `release`, `releaseAll`) compartido con el mando. `blur`, `releaseAll`, `setPaused` y `reset` vacían el mapa. `preventDefault()` solo en flechas y ESPACIO, solo en `ready`/`playing` sin pausa. `P`/`Escape` → `onPauseToggle` solo si `!e.repeat`.
- **Tiempo:** al reanudar o tras `reset()`, `lastTime = null`. Todos los temporizadores son ms de juego.
- **Azar:** `Math.random` para el ángulo de saque, el error y el desvío de la CPU y las partículas.
- **Puntuación:** toda suma pasa por `addScore(n)`, que satura en `MAX_SCORE`.
- **Dibujo:** todos los colores salen de la skin. Cada `draw()` empieza con `setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0)` y `shadowBlur = 0`. Orden: fondo, paredes, línea central, pips, estela, pelota, paletas, anillos, partículas. El canvas no dibuja puntuación, vidas, nivel, `PAUSA` ni `GAME OVER`.

## Estructura de archivos

```
lib/duelo-pixel/constants.ts          (nuevo)
lib/duelo-pixel/entities.ts           (nuevo: tipos y funciones puras)
lib/duelo-pixel/skins.ts              (nuevo: classic, neon, retro)
lib/duelo-pixel/engine.ts             (nuevo: createDueloPixelGame)
components/games/DueloPixelGame.tsx   (nuevo, client)
components/games/registry.ts          (modificado: entrada duelo-pixel con skins y touch)
supabase/migrations/<timestamp>_duelo_pixel_accepts_scores.sql (nuevo)
```

`GamePlayer`, `TouchPad`, `types.ts`, `lib/skins.ts`, `lib/input.ts`, los motores de los demás juegos, `saveScore`, `lib/catalog.ts`, `lib/scores.ts` y `app/globals.css` (el cover `cover-duelo` ya existe) no cambian. No se crea `public/games/duelo-pixel/`.

## Implementation plan

1. `npm run build` pasa antes de empezar (no hay APIs de Next nuevas respecto de SPEC 14).
2. Crear `lib/duelo-pixel/constants.ts`, `entities.ts` (curvas por nivel, rebote, predicción, puntos) y `skins.ts` con las paletas medidas y los ratios en la cabecera. `npx tsc --noEmit` y `npm run lint` pasan.
3. Crear `lib/duelo-pixel/engine.ts`: estado encapsulado, loop rAF con tope de `dt` y sub-pasos, fases, entrada, paletas, CPU, saques, goles, duelo, vidas, puntuación con tope, `GameInput`, `setPaused`, `reset`, `setSkin`, `destroy`, y el dibujo completo desde la skin. `npm run lint` pasa.
4. Crear `components/games/DueloPixelGame.tsx` y la entrada `duelo-pixel` del registro. `npm run build` y `npm run lint` pasan.
5. Crear `supabase/migrations/20261205104308_duelo_pixel_accepts_scores.sql` y aplicarla con el MCP de Supabase (`apply_migration`); renombrar el archivo local a la versión que devuelve `list_migrations`. `get_advisors` (security) sin alertas nuevas.
6. Auditorías de `/spec-impl-game`: `skin-designer` y después `mobile-porter`.
7. Verificar los criterios de aceptación (navegador y simulación del motor en Node). `npm run build` y `npm run lint` pasan.

## Acceptance criteria

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `/games/duelo-pixel/play` muestra la cancha con las paredes, la línea central, la paleta cyan a la izquierda, la magenta a la derecha, la pelota amarilla en el centro y 3 pips vacíos a la izquierda, más la pantalla de inicio con `↑ ↓ / W S MOVER · P PAUSA` y `PULSA ESPACIO PARA EMPEZAR`.
- [ ] Nada se mueve hasta pulsar ESPACIO; tras 1,2 s la pelota sale hacia la CPU.
- [ ] El HUD muestra `Puntuación` 0, `Vidas` 3 y `Nivel` `01`.
- [ ] `↑`/`↓` y `W`/`S` mueven la paleta sin salirse de la cancha.
- [ ] La pelota rebota en las paredes y en las paletas; el ángulo depende de dónde toca la paleta, y la velocidad sube con cada devolución.
- [ ] Cada devolución del jugador suma `10 × min(racha, 5) × nivel` (el doble con golpe de filo, que muestra el anillo).
- [ ] Un gol del jugador suma `300 × nivel` y llena un pip izquierdo; un gol de la CPU resta 1 en `Vidas` y agrega un pip a la derecha.
- [ ] Al tercer gol del jugador se suma `1000 × nivel`, `Vidas` sube en 1 (máx. 5), `Nivel` pasa al siguiente y los pips se vacían.
- [ ] La CPU del nivel 1 falla a veces; la de niveles altos es más rápida y precisa.
- [ ] Al perder la última vida se abre `FIN DEL JUEGO`; ESPACIO no reinicia la partida.
- [ ] La pelota no atraviesa las paletas aunque se fuerce un frame largo (tope de `dt` + sub-pasos).
- [ ] El canvas no dibuja puntuación, vidas, nivel, `PAUSA` ni `GAME OVER`.
- [ ] Las flechas y ESPACIO no hacen scroll.
- [ ] `PAUSA`, `P` y `Escape` congelan y reanudan sin saltos; cambiar de pestaña deja `EN PAUSA`.
- [ ] `FIN` abre el modal con la puntuación actual; en el modal se escriben iniciales (incluidas `W` y `S`) sin mover la paleta.
- [ ] `JUGAR DE NUEVO` vuelve a la pantalla de inicio con `Puntuación` 0, `Vidas` 3 y `Nivel` `01`.
- [ ] Navegar a `/games` y volver da una partida nueva sin errores en consola; recargar no da warnings de hidratación.
- [ ] Nítido y en 4:3 a 1440 px y 375 px de ancho.
- [ ] El selector de skin ofrece CLÁSICO, NEÓN y RETRO; cambiar de skin en plena partida no la reinicia y persiste al recargar (`av:skin:duelo-pixel`).
- [ ] La cabecera de `lib/duelo-pixel/skins.ts` registra los ratios medidos y cumplen los mínimos; `engine.ts` y `entities.ts` no contienen literales de color.
- [ ] En emulación móvil aparece el mando con `▲` y `▼`; tocar la pantalla de inicio empieza la partida y mantener `▲`/`▼` mueve la paleta.
- [ ] Los otros 6 juegos reales se comportan igual que antes; `/games/gloton/play` sigue en `MODO DEMO · ESTA PUNTUACIÓN NO SE GUARDA`.
- [ ] La migración aparece en `list_migrations`; `select id, accepts_scores, long from games where id = 'duelo-pixel'` da `true` y el texto nuevo; título, cover, color, categoría y `sort_order` 8 no cambian.
- [ ] `get_advisors` (security) no reporta alertas nuevas.
- [ ] Tras guardar una puntuación aparece en `/games/duelo-pixel` y en la pestaña DUELO PIXEL de `/hall-of-fame`.

## Decisions

Todas las decisiones fueron tomadas por **nightly-game-builder (opción recomendada)**, sin supervisión.

- **Yes:** conectar a la entrada `duelo-pixel` existente (mismo id, cover, color y `sort_order`). Decidido por nightly-game-builder (opción recomendada): reutiliza cover y textos, como ROCAS y SPEC 14.
- **Yes:** corregir solo el texto `long`. Decidido por nightly-game-builder (opción recomendada): promete un modo de 2 jugadores que queda fuera de scope; la regla por defecto es corregir textos que describen algo que el juego no tendrá. El `short` sigue siendo cierto.
- **Yes:** escalera infinita de rivales CPU (3 goles por rival) con 3 vidas = goles recibidos. Decidido por nightly-game-builder (opción recomendada): es el rediseño de puntuación que pidió el `game-planner`; da un número comparable en el leaderboard y una partida que termina sola.
- **No:** partido a 11 contra la CPU con un único resultado. El puntaje quedaría casi siempre en 0–11 y no serviría para el ranking.
- **No:** modo de 2 jugadores. Decidido por nightly-game-builder (opción recomendada): lo pidió el `game-planner`; una partida a dos no produce un puntaje de un único jugador.
- **Yes:** puntos por devolución con racha (tope ×5), por gol y por rival, todo multiplicado por el nivel; golpe de filo doble. Premia las devoluciones largas y arriesgar con el borde de la paleta.
- **Yes:** pips del duelo dibujados en el canvas. Son información del duelo en curso, como las franjas de INVASORES o `SIGUIENTE` de TETRIS; la puntuación, las vidas y el nivel siguen solo en el HUD.
- **Yes:** CPU con predicción, distancia de reacción, error de puntería y velocidad limitados por nivel. Ganable al principio y exigente hacia el nivel 10, sin trampas (no se teletransporta).
- **Yes:** línea central continua con rombo y pelota redonda con estela. Decidido por nightly-game-builder (opción recomendada): look propio del Vault, sin la red de puntos ni el marcador de dígitos grandes del clásico.
- **Yes:** 3 skins con contraste medido (SPEC 10). En `neon` la CPU es magenta: con `#00ff88` medía 1,01:1 contra la pelota cyan. En `retro` la pelota comparte tono con la paleta del jugador (como el Blindado y el cañón de SPEC 14): se distinguen por forma y posición.
- **Yes:** en `retro`, `flash` `#2e9e45` (oscurece la paleta al golpear) y `line` `#143a1d`. Corregido por `skin-designer` en la auditoría: `flash` valía `#6fdc80`, igual a la paleta CPU (1,00:1), y `line` medía 1,48:1 contra la línea central.
- **Yes:** mando táctil `▲ ▼` (mantener) sin botones de acción. Decidido por nightly-game-builder (opción recomendada): el juego solo tiene movimiento vertical.
- **Yes:** ESPACIO como tecla de inicio, como los demás juegos; no tiene otra función durante el juego.
- **Yes:** tope de `dt` de 50 ms, sub-pasos de 4 ms y tope de puntuación de 9.999.999. Una partida muy buena (nivel 10) ronda los 100.000 puntos.
- **Yes:** migración aplicada con el MCP de Supabase (`apply_migration`). Decidido por nightly-game-builder: es la vía del flujo nocturno.
- **No:** sonido. Fuera de scope.

## Risks

| Risk                                                     | Mitigation                                                                                                                |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Loops o listeners duplicados con Strict Mode o Activity  | `destroy()` idempotente y un motor por montaje.                                                                           |
| Teclas `W`/`S` capturadas al escribir las iniciales      | Se ignoran `input`, `textarea` y `contenteditable`; en `gameover` y en pausa el motor no procesa la entrada.              |
| La pelota atraviesa una paleta en un frame largo         | Tope de `dt` de 50 ms y sub-pasos de 4 ms (3,8 px < 12 px de paleta).                                                     |
| La CPU es imbatible o trivial                            | Todos los valores en `constants.ts`; se verifica con una simulación en Node con un bot. La primera palanca es `aimError`. |
| Rally infinito en ángulo plano                           | La velocidad sube con cada devolución y la CPU añade un desvío de golpe; el ángulo máximo (60°) asegura `vx ≥ speed / 2`. |
| El catálogo cacheado en `npm run dev` sigue en modo demo | Reiniciar el servidor de desarrollo. El build siempre lee el catálogo.                                                    |
| Puntuaciones de prueba en la base real                   | El turno nocturno no guarda puntuaciones; el guardado real lo verifica el usuario.                                        |

## What is **not** in this spec

- Modo de dos jugadores.
- Control por ratón o arrastre.
- Sonido y música.
- Power-ups, varias pelotas, obstáculos.
- Cambios en el título, `short`, cover o color.
- Cambios en el guardado, la RLS o las vistas.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
