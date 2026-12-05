# SPEC 12 — RANARIA jugable: cruce de carretera y río original con skins, mando táctil y leaderboard real

> **Status:** Implemented
> **Depends on:** SPEC 05, SPEC 06, SPEC 09, SPEC 10, SPEC 11
> **Date:** 2026-12-05
> **Objective:** Crear RANARIA, un juego original de cruzar carriles con la estética neón del Vault, y montarlo en `/games/ranaria/play` como quinto juego real del Reproductor, con sus 3 skins, mando táctil y puntuaciones guardadas en el leaderboard.

## Por qué existe esta spec

`ranaria` (título RANARIA) es hoy un juego simulado: la puntuación sube sola y el modal muestra `MODO DEMO · ESTA PUNTUACIÓN NO SE GUARDA`. Su texto de catálogo ya describe el juego ("Salta entre carriles de coches a toda velocidad y troncos a la deriva en el río. Llega a los nenúfares antes de que se acabe el tiempo.").

No hay código de referencia en `references/started-games/`. Es un juego nuevo y esta spec define el diseño completo. Parte de la idea de `specs/game-jam/frogger/01-frogger-core.md`, que **no se usa tal cual**: copiaba nombre y mecánica "canónica" de un juego comercial concreto y no seguía la arquitectura del Vault (página de juego propia, INSERT manual, columnas `player_name`/`user_id` que no existen, canvas fuera de 4:3). RANARIA toma solo el género (cruzar carriles con temporizador) y añade elementos propios: **nenúfares a la deriva que se hunden**, **4 nenúfares meta** y **orilla de juncos** que mata.

La plataforma ya está generalizada (SPEC 07), tiene sistema de skins (SPEC 10) y mando táctil (SPEC 11): esta spec no toca `GamePlayer`, `TouchPad`, `types.ts`, `lib/skins.ts` ni `lib/input.ts`.

## Scope

**In:**

- **Juego nuevo en TypeScript** en `lib/ranaria/`: carriles, vehículos, troncos, nenúfares a la deriva, rana y metas, más un motor `createRanariaGame(canvas, callbacks)` sin estado global.
- **Mapa** — canvas lógico 800×600 (4:3), grilla de **16 columnas × 12 filas de 50 px**:

  | Fila | Zona         | Contenido                                                   |
  | ---- | ------------ | ----------------------------------------------------------- |
  | 0    | Orilla meta  | Juncos + **4 nenúfares meta** en las columnas 1, 5, 10 y 14 |
  | 1–4  | Río          | 4 carriles: troncos de luz y nenúfares a la deriva          |
  | 5    | Orilla media | Segura                                                      |
  | 6–10 | Carretera    | 5 carriles de vehículos                                     |
  | 11   | Salida       | Segura; la rana aparece en la columna 7                     |

- **Carriles (nivel 1)** — velocidades en px/s, sentidos alternos, entidades separadas por huecos de al menos 2 celdas (carretera) o 1 celda (río) y que reaparecen por el lado opuesto al salir:

  | Fila | Tipo      | Entidades                | Velocidad | Sentido |
  | ---- | --------- | ------------------------ | --------- | ------- |
  | 10   | Carretera | coches (1 celda)         | 70        | ←       |
  | 9    | Carretera | furgones (2 celdas)      | 95        | →       |
  | 8    | Carretera | coches (1 celda)         | 130       | ←       |
  | 7    | Carretera | camiones (3 celdas)      | 60        | →       |
  | 6    | Carretera | coches (1 celda)         | 150       | ←       |
  | 4    | Río       | troncos (3 celdas)       | 55        | →       |
  | 3    | Río       | cadenas de nenúfares (3) | 70        | ←       |
  | 2    | Río       | troncos (4 celdas)       | 85        | →       |
  | 1    | Río       | cadenas de nenúfares (2) | 65        | ←       |

- **Nenúfares a la deriva** (elemento propio): cada cadena tiene su propio ciclo, desfasado al azar al crear el carril: **3,0 s a flote → 0,8 s parpadeando (aviso) → 1,4 s hundida**. Hundida no sostiene a la rana.
- **Rana:** salta exactamente 1 celda (50 px) por pulsación en 4 direcciones, con una animación de **110 ms**. Durante el salto se guarda como máximo 1 dirección pendiente. No puede salir por los bordes laterales ni por debajo de la fila 11 (el salto se ignora). En el río la arrastra la entidad que la sostiene; su `x` es continua (px) y los saltos laterales parten de esa `x`.
- **Muerte** (cada una resta 1 vida):
  1. un vehículo se solapa con la rana (caja de colisión de la rana de 30 px de ancho, centrada);
  2. la rana termina un salto en el río sin tronco ni nenúfar a flote debajo (centro de la rana dentro del rango de la entidad, ampliado en un margen de **8 px** por cada extremo para perdonar los bordes); se dibuja como una salpicadura en el agua en lugar del anillo de muerte;
  3. el nenúfar que la sostiene se hunde;
  4. el arrastre del río saca el centro de la rana del canvas;
  5. la rana llega a la fila 0 fuera de un nenúfar meta (juncos) o a un nenúfar meta ya ocupado;
  6. el temporizador llega a 0.
- Al morir: 600 ms de animación de "salpicón/choque" (anillo que se expande, sin glow) con el juego de fondo en marcha y la entrada bloqueada; luego la rana reaparece en la salida y el temporizador se reinicia. Con 0 vidas, la partida termina.
- **Temporizador por rana:** `max(25 − (nivel − 1), 15)` s. Se dibuja como una barra fina (6 px) en el borde inferior de la fila 11, que se vacía; cambia al color de aviso con ≤ 5 s. Es información del juego en curso (como `SIGUIENTE` en TETRIS), no HUD.
- **Puntuación** (toda suma satura en 9.999.999):
  - +10 cada vez que la rana alcanza una fila más alta que la más alta alcanzada en el viaje actual (el viaje se reinicia al morir o al llegar a una meta).
  - +50 al ocupar un nenúfar meta, más **+10 × segundos enteros restantes** del temporizador.
  - +1000 × nivel al ocupar los 4 nenúfares meta (ronda completa).
- **Niveles:** el juego empieza en nivel 1. Completar la ronda sube el nivel, vacía las metas, reconstruye los carriles y multiplica todas las velocidades por `min(1 + 0,12 × (nivel − 1), 2)`.
- **Vidas:** 3.
- **Skins (SPEC 10)** en `lib/ranaria/skins.ts`: `classic` (default), `neon` y `retro`, todas con las mismas claves (ver Data model). El motor dibuja siempre desde la skin activa, sin literales de color en `engine.ts`/`entities.ts`, y `setSkin(id)` cambia la paleta sin reiniciar la partida. Se miden los contrastes (WCAG 2.x, script en el scratchpad) antes de dar el paso por terminado:
  - rana ≥ 7:1 contra `background`, `road` y `river`;
  - vehículos, troncos, nenúfares y metas ≥ 4,5:1 contra el fondo de su zona;
  - marcas de carril, juncos y salpicón entre 1,5:1 y 3:1;
  - `road`, `river` y `bank` con luminancia relativa ≤ 0,05.
- **Mando táctil (SPEC 11):** entrada `touch` en el registro con cruceta como SNAKE (`up`, `left`, `down`, `right` en el grupo izquierdo; grupo derecho vacío). Cada toque es un salto (`press`); `release` no hace nada. El toque en la pantalla de inicio empieza la partida como en los otros juegos.
- **Canvas** 800×600 lógicos escalado por CSS dentro de `.crt-screen`, buffer × `devicePixelRatio` (máx. 2).
- `components/games/RanariaGame.tsx` (client, misma estructura que `AsteroidsGame.tsx`: `skin`, `inputRef`) y su entrada `ranaria` en el registro con `next/dynamic` y `ssr: false`, `skins` (swatch: fondo, rana, coche) y `touch`.
- **Integración con el Reproductor:**
  - HUD: `Puntuación`, `Vidas` (3) y `Nivel` (el número real).
  - Pantalla de inicio con `← ↑ → ↓ / WASD SALTAR · P PAUSA` y `PULSA ESPACIO PARA EMPEZAR`. Los carriles y la rana están dibujados y quietos hasta pulsar ESPACIO.
  - Pausa con `PAUSA`, `P`, `Escape`, `visibilitychange` y `blur`: congela carriles, ciclos de los nenúfares, temporizador y animaciones.
  - `FIN` y la última muerte abren el modal. `JUGAR DE NUEVO` vuelve a la pantalla de inicio.
- **Teclado:** flechas y `W`/`A`/`S`/`D` saltan (sin auto-repetición: `e.repeat` se ignora), ESPACIO empieza, `P`/`Escape` piden pausa. Flechas y ESPACIO no hacen scroll. Se ignoran teclas en `input`/`textarea`/`contenteditable` y con modificadores.
- **Catálogo:** migración nueva que pone `accepts_scores = true` en `ranaria`. Textos, cover `cover-rana`, categoría ARCADE, color green y `sort_order` 7 no cambian.
- **Documentación:** `CLAUDE.md` y `references/implemented-games.md` pasan a listar RANARIA como juego real.
- **Guardado** con el flujo de SPEC 06, sin cambios en `saveScore`, vistas ni RLS.

**Out of scope (para specs futuras):**

- Sprites o imágenes: todo se dibuja con vectores.
- Sonido y música.
- Bonus en las metas, enemigos en el río o en la orilla, vehículos que cambian de carril.
- Animaciones de muerte elaboradas (partículas).
- Gestos de deslizar sobre el canvas (solo cruceta).
- Cambiar textos, cover, color u orden de RANARIA.
- Cambios en `GamePlayer`, `TouchPad`, `lib/skins.ts`, `lib/input.ts`, `saveScore`, la RLS o las vistas.
- Modificar o borrar `specs/game-jam/frogger/`.
- Tests automatizados.

## Data model

No se crean tablas. Cambia una fila del catálogo y hay estructuras nuevas en memoria.

```sql
-- supabase/migrations/<timestamp>_ranaria_accepts_scores.sql
-- SPEC 12: RANARIA becomes a real game that saves scores.
update public.games
set accepts_scores = true
where id = 'ranaria';
```

```ts
// components/games/registry.ts (nueva entrada)
ranaria: {
  component: dynamic(() => import("./RanariaGame"), { ssr: false }),
  controls: "← ↑ → ↓ / WASD SALTAR · P PAUSA",
  startKey: "ESPACIO",
  initialStats: { score: 0, lives: 3, level: 1 },
  touch: {
    left: [
      { action: "up", label: "▲", ariaLabel: "Saltar arriba" },
      { ...LEFT, ariaLabel: "Saltar a la izquierda" },
      { action: "down", label: "▼", ariaLabel: "Saltar abajo" },
      { ...RIGHT, ariaLabel: "Saltar a la derecha" },
    ],
    right: [],
  },
  skins: SKIN_IDS.map((id) => {
    const skin = RANARIA_SKINS[id];
    return { id, name: skin.name, swatch: [skin.background, skin.frog, skin.car] };
  }),
},
```

```ts
// lib/ranaria/constants.ts
export const W = 800;
export const H = 600;
export const CELL = 50;
export const COLS = 16;
export const ROWS = 12;
export const ROW_GOALS = 0;
export const ROW_RIVER = [1, 2, 3, 4] as const;
export const ROW_MID = 5;
export const ROW_ROAD = [6, 7, 8, 9, 10] as const;
export const ROW_START = 11;
export const START_COL = 7;
export const GOAL_COLS = [1, 5, 10, 14] as const;
export const HOP_MS = 110;
export const DEATH_MS = 600;
export const FROG_HITBOX = 30; // px, centered
export const LIVES = 3;
export const BASE_TIME_S = 25;
export const MIN_TIME_S = 15;
export const LOW_TIME_S = 5;
export const LILY_FLOAT_MS = 3000;
export const LILY_WARN_MS = 800;
export const LILY_SUNK_MS = 1400;
export const SPEED_STEP = 0.12; // per level
export const MAX_SPEED_FACTOR = 2;
export const ROW_POINTS = 10;
export const GOAL_POINTS = 50;
export const TIME_BONUS_PER_S = 10;
export const ROUND_POINTS = 1000; // × level
export const MAX_DT_MS = 50;
export const MAX_SCORE = 9_999_999;
export const LANES: LaneSpec[]; // la tabla de carriles de Scope, sin cambiar valores
```

```ts
// lib/ranaria/skins.ts
export interface RanariaSkin extends SkinBase {
  road: string; // fondo de la carretera
  river: string; // fondo del río (más claro que el fondo, para que se lea como agua)
  wave: string; // ondas que fluyen sobre el río (decoración, 1,5–3:1 contra river)
  bank: string; // orillas (filas 0, 5, 11)
  laneMark: string; // marcas de carril (decoración)
  reeds: string; // juncos de la orilla meta (decoración)
  frog: string;
  frogEye: string;
  car: string;
  van: string;
  truck: string;
  log: string;
  lily: string; // nenúfar a la deriva (a flote y parpadeando)
  goal: string; // nenúfar meta libre
  goalFilled: string; // nenúfar meta ocupado
  timer: string;
  timerLow: string;
  splash: string; // anillo de muerte (decoración)
}
export const SKINS: Record<SkinId, RanariaSkin>; // classic, neon, retro
```

Paletas de partida (el paso de contraste puede ajustarlas solo dentro de `skins.ts`; el valor final queda medido en el comentario de cabecera, como en `lib/asteroids/skins.ts`):

| Clave      | classic   | neon      | retro     |
| ---------- | --------- | --------- | --------- |
| background | `#000000` | `#0a0a0f` | `#050a06` |
| road       | `#0b0b14` | `#0d0618` | `#0a140c` |
| river      | `#00121f` | `#001826` | `#061a10` |
| bank       | `#04140c` | `#061a10` | `#0c1f12` |
| laneMark   | `#4a4f70` | `#5a2f7a` | `#1a5c29` |
| reeds      | `#1f5c3a` | `#00663b` | `#1a5c29` |
| frog       | `#00ff88` | `#f5ff00` | `#c4ffc9` |
| frogEye    | `#000000` | `#0a0a0f` | `#050a06` |
| car        | `#ff006e` | `#ff006e` | `#6fdc80` |
| van        | `#f5ff00` | `#00ff88` | `#9ff0a8` |
| truck      | `#00f5ff` | `#00f5ff` | `#c4ffc9` |
| log        | `#ff7700` | `#ff7700` | `#2e9e45` |
| lily       | `#00f5ff` | `#00ff88` | `#6fdc80` |
| goal       | `#f5ff00` | `#00f5ff` | `#9ff0a8` |
| goalFilled | `#00ff88` | `#f5ff00` | `#c4ffc9` |
| timer      | `#00ff88` | `#00f5ff` | `#6fdc80` |
| timerLow   | `#ff006e` | `#ff006e` | `#c4ffc9` |
| splash     | `#4a4f70` | `#5a2f7a` | `#1a5c29` |
| glow       | 6         | 16        | 0         |

```ts
// lib/ranaria/entities.ts — tipos y funciones puras
export type Dir = "up" | "down" | "left" | "right";
export interface LaneSpec {
  row: number;
  kind: "car" | "van" | "truck" | "log" | "lily";
  length: number;
  gap: number;
  speed: number;
  dir: 1 | -1;
}
export interface Mover {
  x: number;
  length: number;
  phaseMs?: number;
} // x en px; phaseMs solo en nenúfares
export interface Lane {
  spec: LaneSpec;
  speed: number;
  movers: Mover[];
}
export function buildLanes(level: number, rand: () => number): Lane[];
export function speedFactor(level: number): number; // min(1 + 0.12·(level − 1), 2)
export function roundTime(level: number): number; // max(25 − (level − 1), 15) s
export function lilyState(phaseMs: number): "float" | "warn" | "sunk";
export function moverAt(lane: Lane, x: number): Mover | null; // incluye el wrap horizontal
export function hitsVehicle(lane: Lane, frogX: number): boolean; // caja de 30 px
export function goalIndex(col: number): number; // índice en GOAL_COLS o -1
```

```ts
// lib/ranaria/engine.ts
export type RanariaPhase = "ready" | "playing" | "dying" | "gameover";

export interface RanariaCallbacks {
  onStats(stats: { score: number; lives: number; level: number }): void; // solo cuando cambia algún valor
  onStart(): void; // ready → playing
  onGameOver(finalScore: number): void; // una sola vez
  onPauseToggle(): void; // P / Escape
  skin?: SkinId; // paleta inicial; DEFAULT_SKIN si falta o es inválida
}

export interface RanariaGame extends GameInput {
  setPaused(paused: boolean): void;
  reset(): void; // partida nueva en fase "ready"
  destroy(): void; // cancela rAF y quita todos los listeners; idempotente
  setSkin(id: SkinId): void; // cambia la paleta sin tocar la partida; ids inválidos se ignoran
}

export function createRanariaGame(
  canvas: HTMLCanvasElement,
  callbacks: RanariaCallbacks,
): RanariaGame;
```

Convenciones:

- **Fase `ready`:** carriles y rana dibujados y quietos. `start` (ESPACIO o toque) llama a `onStart` y pasa a `playing`. Un salto pulsado en `ready` no se guarda.
- **Fase `dying`:** dura `DEATH_MS`; los carriles siguen moviéndose, la entrada se ignora y el temporizador no corre. Al terminar: respawn o `gameover`.
- **Fase `gameover`:** `onGameOver` una sola vez (flag `gameOverSent`); el motor ignora la entrada; el último frame queda dibujado.
- **Entrada:** `keydown`/`keyup` en `window` con `e.code` (`ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, `KeyW`, `KeyA`, `KeyS`, `KeyD`, `Space`, `KeyP`, `Escape`) mapeadas a `GameAction` y enviadas a `press`. `e.repeat` se ignora para los saltos y para `start`. `blur`, `setPaused` y `reset` vacían el salto pendiente. En pausa o `gameover` no hay `preventDefault`.
- **Tiempo:** `dt` recortado a `MAX_DT_MS`; al reanudar o tras `reset()`, `lastTime = null`.
- **Puntuación:** toda suma pasa por `addScore(n)`, que satura en `MAX_SCORE`.
- **Stats:** `emitStats()` compara con el último envío; tras `reset()`, `lastStats = null`.
- **Dibujo:** cada `draw()` empieza con `setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0)` y `shadowBlur = 0`. Glow (`skin.glow`) solo en rana, vehículos y metas. El canvas no dibuja puntuación, vidas, nivel, `PAUSA` ni `GAME OVER`.
- **Formas (vectores, originales):** rana = cuerpo redondeado 34×30 px con dos ojos y patas que se estiran durante el salto; coche = rectángulo redondeado con dos faros; furgón y camión = rectángulos con cabina separada por una línea; tronco = barra redondeada con 2–3 vetas; nenúfar = círculo con una muesca, que parpadea en `warn` y se dibuja solo como contorno tenue (`laneMark`) en `sunk`; meta = nenúfar grande con borde, y una rana pequeña dentro si está ocupada; juncos = trazos verticales en la fila 0 fuera de las metas.

## Estructura de archivos

```
lib/ranaria/constants.ts             (nuevo)
lib/ranaria/entities.ts              (nuevo: tipos y funciones puras)
lib/ranaria/skins.ts                 (nuevo: classic, neon, retro)
lib/ranaria/engine.ts                (nuevo: createRanariaGame, loop, input, fases, dibujo)
components/games/RanariaGame.tsx     (nuevo, client)
components/games/registry.ts         (modificado: entrada ranaria con skins y touch)
supabase/migrations/<timestamp>_ranaria_accepts_scores.sql (nuevo)
lib/supabase/database.types.ts       (regenerado; sin cambios esperados)
CLAUDE.md                            (modificado: RANARIA en la lista de juegos reales)
references/implemented-games.md      (modificado: fila de RANARIA)
```

`components/GamePlayer.tsx`, `components/TouchPad.tsx`, `components/games/types.ts`, `lib/skins.ts`, `lib/input.ts`, los motores de los otros juegos, `saveScore`, `lib/catalog.ts`, `lib/scores.ts` y `app/globals.css` no cambian. No se crea `public/games/ranaria/`.

## Implementation plan

1. Consultar `node_modules/next/dist/docs/` solo si algo difiere de lo usado en SPEC 09–11. `npm run build` pasa antes de empezar.
2. Crear `lib/ranaria/constants.ts`, `lib/ranaria/entities.ts` y `lib/ranaria/skins.ts`. Medir los contrastes de las 3 skins con un script en el scratchpad y ajustar valores solo en `skins.ts` hasta que pasen; anotar los ratios en el comentario de cabecera. `npx tsc --noEmit` y `npm run lint` pasan.
3. Crear `lib/ranaria/engine.ts`: estado encapsulado, loop rAF con tope de `dt`, fases, carriles, saltos con 1 pendiente, arrastre en el río, ciclo de nenúfares, muertes, metas, rondas, niveles, temporizador, puntuación, callbacks, `GameInput` y `setPaused`/`reset`/`destroy`/`setSkin`. Dibujo básico con rectángulos. `npm run build` pasa.
4. Añadir al motor el dibujo final desde la skin: formas de la sección Convenciones, glow, parpadeo de nenúfares, barra de tiempo y anillo de muerte. `npm run build` pasa.
5. Crear `components/games/RanariaGame.tsx` (estructura de `AsteroidsGame.tsx`) y la entrada `ranaria` en el registro con `skins` y `touch`. `npm run build` y `npm run lint` pasan.
6. Crear la migración y aplicarla con `npx supabase db push`. `npx supabase migration list --remote` la muestra aplicada, `npm run db:types` no produce diff y `get_advisors` (security) no reporta alertas nuevas.
7. Actualizar `CLAUDE.md` y `references/implemented-games.md`.
8. Verificar en el navegador (Playwright, capturas en `.playwright/screenshots/ranaria/`) todos los criterios de aceptación en `/games/ranaria/play`, `/games/ranaria`, `/hall-of-fame`, `/games/rocas/play`, `/games/snake/play` y un simulado (`/games/gloton/play`), en escritorio (1280×800) y en emulación móvil (390×844 y 844×390). `npm run build` y `npm run lint` pasan.

## Acceptance criteria

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [ ] `/games/ranaria/play` muestra en el CRT la orilla meta con 4 nenúfares, 4 carriles de río, la orilla media, 5 carriles de carretera y la rana en la salida (columna 7), más `← ↑ → ↓ / WASD SALTAR · P PAUSA` y `PULSA ESPACIO PARA EMPEZAR`. Nada se mueve hasta pulsar ESPACIO.
- [ ] El HUD muestra `Puntuación` 0, `Vidas` 3 y `Nivel` `01`.
- [ ] Cada pulsación de flecha o `WASD` hace exactamente un salto de una celda; mantener la tecla no encadena saltos. La rana no sale por los laterales ni por debajo de la salida.
- [ ] Los vehículos y las entidades del río se mueven en los sentidos y con las velocidades relativas de la tabla, y reaparecen por el lado opuesto.
- [ ] Subir a una fila nueva suma 10; volver a bajar y subir en el mismo viaje no suma de nuevo.
- [ ] Ser alcanzado por un vehículo, caer al agua, quedar sobre un nenúfar que se hunde, ser arrastrado fuera del canvas, llegar a los juncos o a una meta ocupada y agotar el temporizador restan 1 vida cada uno, muestran el anillo de muerte y devuelven la rana a la salida con el temporizador lleno.
- [ ] Los nenúfares a la deriva parpadean antes de hundirse, y hundidos se ven solo como contorno tenue.
- [ ] Sobre un tronco o un nenúfar a flote, la rana se desplaza con él.
- [ ] Llegar a un nenúfar meta libre lo marca con una rana y suma `50 + 10 × segundos restantes`.
- [ ] Ocupar los 4 nenúfares meta suma `1000 × nivel`, sube `Nivel` a `02`, vacía las metas, el tráfico va visiblemente más rápido y el temporizador dura 24 s.
- [ ] La barra de tiempo se vacía y cambia al color de aviso con 5 s o menos.
- [ ] Con la tercera muerte se abre `FIN DEL JUEGO` con la puntuación final; ESPACIO no reinicia.
- [ ] El canvas no dibuja puntuación, vidas, nivel, `PAUSA` ni `GAME OVER`.
- [ ] Las flechas y ESPACIO no hacen scroll.
- [ ] `PAUSA`, `P` y `Escape` congelan el tráfico, los nenúfares y el temporizador y muestran `EN PAUSA`; reanudar no produce saltos. Cambiar de pestaña deja `EN PAUSA`.
- [ ] `FIN` congela el juego y abre el modal con la puntuación actual.
- [ ] En el modal se escriben iniciales (incluidas `W`, `A`, `S`, `D`) sin mover la rana. `GUARDAR PUNTUACIÓN` muestra `GUARDANDO…` y `▸ PUNTUACIÓN GUARDADA_`.
- [ ] Tras guardar, sin reiniciar el servidor, la puntuación aparece en `/games/ranaria` (leaderboard, "Mejor global", "Puntuaciones") y en la pestaña RANARIA de `/hall-of-fame`.
- [ ] `JUGAR DE NUEVO` vuelve a la pantalla de inicio con `Puntuación` 0, `Vidas` 3 y `Nivel` `01`.
- [ ] El selector de skin ofrece CLÁSICO, NEÓN y RETRO; cambiar de skin en plena partida cambia los colores sin reiniciarla, y la elección persiste al recargar (`av:skin:ranaria`).
- [ ] El comentario de cabecera de `lib/ranaria/skins.ts` registra los ratios medidos, y todos cumplen los mínimos de Scope. `engine.ts` y `entities.ts` no contienen literales de color.
- [ ] En emulación móvil (390×844 y 844×390, táctil) aparece la cruceta; tocar la pantalla de inicio empieza la partida y cada toque de la cruceta hace un salto.
- [ ] Navegar de `/games/ranaria/play` a `/games` y volver da una partida nueva en la pantalla de inicio, sin errores en consola. Recargar no da warnings de hidratación.
- [ ] Nítido y 4:3 a 1440 px y 375 px de ancho, con celdas cuadradas.
- [ ] `/games/rocas/play`, `/games/tetris/play`, `/games/block-buster/play` y `/games/snake/play` se comportan igual que antes.
- [ ] Un simulado (`/games/gloton/play`) sigue mostrando `MODO DEMO · ESTA PUNTUACIÓN NO SE GUARDA`.
- [ ] `npx supabase migration list --remote` muestra la migración aplicada; `select id, accepts_scores from games order by sort_order` da `true` en `block-buster`, `tetris`, `snake`, `rocas` y `ranaria`.
- [ ] `npm run db:types` no produce cambios en `git diff`.
- [ ] `get_advisors` (security) no reporta alertas nuevas.
- [ ] `specs/game-jam/frogger/` no tiene cambios y ningún archivo de código menciona "frogger".

## Decisions

- **Yes:** conectar el juego a la entrada `ranaria` existente sin cambiar textos, cover, color ni orden. El texto del catálogo ya describe este diseño (coches, troncos, nenúfares, tiempo). Fue la elección del usuario.
- **No:** usar el nombre, el id o la mecánica "canónica" de la spec de game-jam `frogger`. Era una recreación de un juego comercial concreto; el Vault solo admite juegos originales.
- **Yes:** nenúfares a la deriva que se hunden como peligro propio del río, en lugar de tortugas que se sumergen. Fue la elección del usuario y encaja con "nenúfares" del catálogo.
- **Yes:** 4 nenúfares meta en las columnas 1, 5, 10 y 14 (simétricas en 16 columnas) y juncos letales en el resto de la fila 0.
- **Yes:** grilla de 16×12 celdas de 50 px en 800×600. Llena el canvas lógico estándar sin márgenes, con celdas cuadradas y enteras.
- **Yes:** saltos discretos de una celda con 1 salto pendiente, y `x` continua en el río para el arrastre. Movimiento clásico del género sin colisiones en espacio continuo salvo la caja horizontal.
- **Yes:** 3 vidas, temporizador por rana `max(25 − (nivel − 1), 15)` s y velocidades `× min(1 + 0,12 × (nivel − 1), 2)`. Curva que se nota por nivel y deja de crecer donde deja de ser jugable.
- **Yes:** la barra de tiempo se dibuja en el canvas. Es información del momento, como `SIGUIENTE` en TETRIS; el HUD React no tiene una celda para ella.
- **Yes:** las 3 skins nacen en esta spec, con contraste medido. Fue la elección del usuario; `skin-designer` solo tiene que auditarlas.
- **Yes:** cruceta táctil como SNAKE, un toque = un salto. Fue la elección del usuario.
- **Yes:** carpeta `lib/ranaria/` y componente `RanariaGame`, con el id del catálogo, como SPEC 07–09.
- **Yes:** ESPACIO para empezar, flechas y WASD para saltar, como los otros juegos.
- **Yes:** tope de puntuación de 9.999.999 y de `dt` de 50 ms. Una ronda vale como mucho unos 1.700 + 1000 × nivel puntos, así que el tope es inalcanzable en la práctica.
- **Yes:** `accepts_scores = true` en una migración nueva; las anteriores no se editan.
- **No:** página propia `app/games/ranaria/play/page.tsx`. Todos los juegos reales usan `GamePlayer` desde `/games/[id]/play`.
- **No:** sonido. Queda fuera de scope.

## Risks

| Risk                                                                              | Mitigation                                                                                                                                         |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loops o listeners duplicados con Strict Mode o Activity                           | `destroy()` idempotente y un motor por montaje; `GamePlayer` reinicia su estado al ocultarse.                                                      |
| Teclas capturadas al escribir iniciales (WASD)                                    | Se ignoran `input`, `textarea` y `contenteditable`; en pausa y `gameover` no se procesa la entrada.                                                |
| Muertes "injustas" por redondeo al aterrizar en el río                            | El soporte se decide con el centro de la rana dentro del rango de la entidad; la caja de colisión con vehículos (30 px) es más chica que la celda. |
| El wrap horizontal hace aparecer o desaparecer entidades de golpe                 | Las entidades salen completas del canvas antes de reaparecer; `moverAt` considera el wrap.                                                         |
| Las paletas de partida no pasan contraste                                         | El paso 2 mide y ajusta solo en `skins.ts` antes de seguir; `skin-designer` audita al final.                                                       |
| `shadowBlur` en muchas entidades baja los FPS en móvil                            | Glow solo en rana, vehículos y metas; troncos, nenúfares y decoración sin glow; `retro` con glow 0.                                                |
| El catálogo cacheado en `npm run dev` sigue mostrando el modo demo tras `db push` | Reiniciar el servidor de desarrollo; el build siempre lee el catálogo.                                                                             |
| Las puntuaciones de prueba quedan en la base real                                 | Al terminar se pregunta al usuario si se borran con `execute_sql`.                                                                                 |

## What is **not** in this spec

- Sprites o imágenes.
- Sonido y música.
- Bonus en metas, enemigos extra, vehículos que cambian de carril.
- Animaciones de muerte con partículas.
- Gestos de deslizar.
- Cambios en textos, cover, color u orden de RANARIA.
- Cambios en `GamePlayer`, `TouchPad`, `lib/skins.ts`, `lib/input.ts`, el guardado, la RLS o las vistas.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
