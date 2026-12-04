# SPEC 09 — SNAKE jugable: snake original de neón en el Reproductor con leaderboard real

> **Status:** Draft
> **Depends on:** SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-03
> **Objective:** Crear un juego de serpiente original con la estética neón del Vault y montarlo en `/games/snake/play` como cuarto juego real del Reproductor, con puntuaciones guardadas en el leaderboard.

## Por qué existe esta spec

`serpentina` (título SERPENTINA) es hoy un juego simulado: los puntos suben solos y el modal muestra `MODO DEMO · ESTA PUNTUACIÓN NO SE GUARDA`. Su texto de catálogo ya describe un snake ("Una serpiente de luz recorre la grilla buscando núcleos magenta. Cada bocado la alarga y la hace más veloz."). Esta spec la renombra a `snake` (título SNAKE).

No hay código de referencia en `references/started-games/`. Es un juego nuevo, así que esta spec define todo el diseño: grilla, reglas, puntuación, curva de dificultad y fin de partida.

El usuario aportó `references/source-assets/snake-assets/` (`fruits.png` de 3790×442 y `sprites.js`). Según `sprites.js`, la hoja sale del Google Snake Game vía spriters-resource. Es arte de un juego comercial concreto, sin licencia clara, así que **no se usa ni se copia a `public/`**. La comida se dibuja con vectores en el canvas.

La plataforma ya está generalizada desde SPEC 07 (`PlayableGameEntry`, `lives`/`level` opcionales): esta spec no toca `GamePlayer` ni `types.ts`.

## Scope

**In:**

- **Juego nuevo en TypeScript** en `lib/snake/`: grilla, serpiente, núcleos y bonus, más un motor `createSnakeGame(canvas, callbacks)` sin estado global.
- **Reglas:**
  - Canvas lógico de 800×600 y grilla de 32×24 celdas de 25 px, que ocupa todo el canvas.
  - La serpiente empieza con 3 segmentos en las celdas `(14,12)`, `(15,12)` y `(16,12)`, con la cabeza en `(16,12)` y rumbo a la derecha.
  - Avanza una celda por tick. El tick dura `max(150 − 10 × (nivel − 1), 60)` ms: 150 ms en el nivel 1 y 60 ms desde el nivel 10.
  - Siempre hay un **núcleo magenta** en una celda libre al azar. Comerlo alarga la serpiente 1 segmento y suma `10 × nivel`.
  - Cada 5 núcleos magenta comidos se sube un nivel: `nivel = 1 + floor(comidos / 5)`.
  - Cada 4 núcleos magenta comidos aparece un **núcleo bonus amarillo** en otra celda libre, si no hay uno ya. Dura 5 s de juego, y un anillo a su alrededor se vacía con el tiempo. Comerlo alarga 1 segmento y suma `50 × nivel`, pero no cuenta para subir de nivel.
  - **Una vida.** Chocar con un borde o con el propio cuerpo termina la partida. Entrar en la celda que deja la cola en ese mismo tick no es choque, salvo que la serpiente esté creciendo.
  - Si no queda ninguna celda libre para un núcleo nuevo (grilla llena), la partida termina.
  - Tope de puntuación de 9.999.999 en el motor y tope de `dt` de 50 ms, como en los otros juegos.
- **Giros:**
  - Una cola de hasta 2 giros pendientes. Cada tick consume uno.
  - Se ignora un giro de 180° o en la misma dirección, comparado con el último giro de la cola (o con el rumbo actual si la cola está vacía). Así se pueden hacer giros rápidos en U sin morderse.
- **Paleta neón del Vault** sobre negro, con vectores:
  - Fondo `#000` con una retícula de puntos `--ink-faint` `#4a4f70` al 35 % en cada intersección de la grilla.
  - Serpiente en `--green` `#00ff88`: segmentos cuadrados con esquinas redondeadas y 2 px de separación. La cabeza en `--ink` `#e6e9ff` con glow verde y dos ojos hacia el rumbo. El brillo baja hasta el 45 % hacia la cola.
  - Núcleo magenta `#ff006e`: círculo con glow que late suavemente (escala 0,85–1,0, período de 1 s).
  - Bonus amarillo `#f5ff00` con anillo de tiempo restante. Sin glow en el anillo.
  - Al comer, un destello de 200 ms (anillo que se expande y se desvanece, sin glow) del color del núcleo.
  - Al chocar, la cabeza se dibuja en magenta en el último frame.
- **Canvas** de 800×600 lógicos, que ya es 4:3, escalado por CSS para llenar `.crt-screen`, con el buffer multiplicado por `devicePixelRatio` (máx. 2).
- `components/games/SnakeGame.tsx` (client) y su entrada `snake` en el registro, con `next/dynamic` y `ssr: false`.
- **Integración con el Reproductor:**
  - HUD: `Puntuación`, `Vidas` `—` y `Nivel` (el número real).
  - Pantalla de inicio con `← ↑ → ↓ / WASD MOVER · P PAUSA` y `PULSA ESPACIO PARA EMPEZAR`. La serpiente y el núcleo están quietos y dibujados hasta pulsar ESPACIO.
  - Pausa con `PAUSA`, `P`, `Escape`, `visibilitychange` y `blur`. El temporizador del bonus también se congela.
  - `FIN` y el choque abren el modal. `JUGAR DE NUEVO` vuelve a la pantalla de inicio.
- **Teclado:**
  - Flechas y `W`/`A`/`S`/`D` giran. ESPACIO empieza. `P`/`Escape` piden pausa.
  - Las flechas y ESPACIO no hacen scroll.
  - Las teclas dentro de `input`, `textarea` o `contenteditable` y las que llevan modificadores se ignoran.
- **Catálogo:** una migración nueva, sobre la fila `serpentina`, cambia el `id` a `snake`, el `title` a `SNAKE` y pone `accepts_scores = true`. Los textos, el cover `cover-snake`, la categoría, el color green y el `sort_order` 3 no cambian. La ruta pasa a ser `/games/snake`; `/games/serpentina` da 404, sin redirección.
- **Textos de la home:** en `lib/home.ts`, las menciones a "Serpentina" pasan a "Snake".
- **Guardado de puntuaciones** con el flujo de SPEC 06, sin cambios en `saveScore`, las vistas ni la RLS.

**Out of scope (para specs futuras):**

- Sprites de `references/source-assets/snake-assets/` o cualquier otro sprite.
- Controles táctiles o por gestos.
- Sonido y música.
- Bordes que se atraviesan, obstáculos, mapas, varias vidas.
- Interpolación suave entre celdas (el movimiento es por celdas).
- Cambiar los textos, el cover o el color de SNAKE.
- Redirigir las URLs antiguas `/games/serpentina*`.
- Cambios en `saveScore`, la RLS o las vistas del leaderboard.
- Modificar `references/source-assets/`.
- Tests automatizados.

## Data model

No se crean tablas. Cambia una fila del catálogo y hay estructuras nuevas en memoria.

```sql
-- supabase/migrations/<timestamp>_snake_id_y_accepts_scores.sql
-- SPEC 09: the catalog id "serpentina" becomes "snake" (title SNAKE), now a real game that saves scores.
-- scores.game_id has no ON UPDATE CASCADE, but serpentina never accepted scores, so no row references it.
update public.games
set id = 'snake', title = 'SNAKE', accepts_scores = true
where id = 'serpentina';
```

```ts
// components/games/registry.ts (nueva entrada)
snake: {
  component: dynamic(() => import("./SnakeGame"), { ssr: false }),
  controls: "← ↑ → ↓ / WASD MOVER · P PAUSA",
  startKey: "ESPACIO",
  initialStats: { score: 0, level: 1 },
},
```

```ts
// lib/snake/constants.ts
export const W = 800;
export const H = 600;
export const CELL = 25;
export const COLS = 32; // W / CELL
export const ROWS = 24; // H / CELL
export const START_BODY = [
  { x: 16, y: 12 },
  { x: 15, y: 12 },
  { x: 14, y: 12 },
]; // cabeza primero
export const BASE_TICK_MS = 150;
export const TICK_STEP_MS = 10; // menos por nivel
export const MIN_TICK_MS = 60;
export const CORES_PER_LEVEL = 5;
export const CORE_POINTS = 10; // × nivel
export const BONUS_EVERY = 4; // núcleos magenta
export const BONUS_POINTS = 50; // × nivel
export const BONUS_MS = 5000;
export const MAX_QUEUED_TURNS = 2;
export const EAT_FLASH_MS = 200;
export const MAX_DT_MS = 50;
export const MAX_SCORE = 9_999_999;
export const COLORS = {
  background: "#000",
  grid: "#4a4f70",
  snake: "#00ff88",
  head: "#e6e9ff",
  crash: "#ff006e",
  core: "#ff006e",
  bonus: "#f5ff00",
} as const;
```

```ts
// lib/snake/entities.ts — tipos y funciones puras
export type Dir = "up" | "down" | "left" | "right";
export interface Cell {
  x: number;
  y: number;
}
export interface Bonus {
  cell: Cell;
  remaining: number;
} // ms
export interface Flash {
  cell: Cell;
  color: string;
  elapsed: number;
} // ms
export function tickMs(level: number): number; // max(150 − 10·(level − 1), 60)
export function isOpposite(a: Dir, b: Dir): boolean;
export function step(cell: Cell, dir: Dir): Cell;
export function outOfBounds(cell: Cell): boolean;
export function randomFreeCell(occupied: Set<number>): Cell | null; // clave = y·COLS + x; null si la grilla está llena
```

```ts
// lib/snake/engine.ts
export type SnakePhase = "ready" | "playing" | "gameover";

export interface SnakeCallbacks {
  onStats(stats: { score: number; level: number }): void; // solo cuando cambia algún valor
  onStart(): void; // ready → playing (ESPACIO)
  onGameOver(finalScore: number): void; // una sola vez
  onPauseToggle(): void; // P / Escape
}

export interface SnakeGame {
  setPaused(paused: boolean): void; // congela ticks, bonus y animaciones; el último frame queda dibujado
  reset(): void; // partida nueva en fase "ready"
  destroy(): void; // cancela rAF y elimina todos los listeners; idempotente
}

export function createSnakeGame(
  canvas: HTMLCanvasElement,
  callbacks: SnakeCallbacks,
): SnakeGame;
```

Convenciones:

- **Fase `ready`:** se dibujan la serpiente inicial y el primer núcleo. ESPACIO llama a `onStart` y pasa a `playing`. Un giro pulsado en `ready` no se encola.
- **Fase `playing`:** cada frame se recorta `dt` a `MAX_DT_MS` y se suma a un acumulador. Mientras el acumulador supere `tickMs(nivel)`, se ejecuta un tick y se resta. En cada tick: se toma un giro de la cola, se calcula la nueva cabeza, se comprueban borde y cuerpo (sin la cola, si no está creciendo), se mueve y se resuelve comer. El bonus y los destellos avanzan con `dt` una vez por frame.
- **Crecimiento:** comer suma 1 a `pendingGrowth`. Mientras sea mayor que 0, el tick no quita la cola y lo descuenta.
- **Fase `gameover`:** al chocar o llenar la grilla, el motor llama a `onGameOver` una vez (flag `gameOverSent`) y deja de procesar la entrada. El último frame queda dibujado, con la cabeza en magenta si fue choque.
- **Entrada:**
  - `keydown`/`keyup` en `window`, con `e.code` (`ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, `KeyW`, `KeyA`, `KeyS`, `KeyD`, `Space`, `KeyP`, `Escape`).
  - Los giros se encolan en `keydown`, con `e.repeat` permitido, pero se descartan los inválidos o si la cola está llena.
  - `blur`, `setPaused` y `reset` vacían la cola de giros.
  - En pausa o en `gameover` no hay `preventDefault`, así ESPACIO activa el botón enfocado del modal.
  - `P`/`Escape` llaman a `onPauseToggle` solo si `!e.repeat`.
- **Tiempo:** al reanudar o tras `reset()`, `lastTime = null`, así que el primer frame tiene `dt = 0`. El acumulador de ticks no se vacía en la pausa.
- **Puntuación:** toda suma pasa por `addScore(n)`, que satura en `MAX_SCORE`.
- **Stats:** `emitStats()` compara con el último envío. Tras `reset()`, `lastStats = null` y se vuelve a emitir.
- **Dibujo:** cada `draw()` empieza con `setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0)` y `shadowBlur = 0`. El canvas no dibuja puntuación, nivel, `PAUSA` ni `GAME OVER`.

## Estructura de archivos

```
lib/snake/constants.ts            (nuevo)
lib/snake/entities.ts             (nuevo: tipos y funciones puras)
lib/snake/engine.ts               (nuevo: createSnakeGame, loop, input, fases, dibujo)
components/games/SnakeGame.tsx    (nuevo, client: canvas + ciclo de vida del motor)
components/games/registry.ts           (modificado: entrada snake)
supabase/migrations/<timestamp>_snake_id_y_accepts_scores.sql (nuevo)
lib/home.ts                            (modificado: "Serpentina" → "Snake")
lib/supabase/database.types.ts         (regenerado; sin cambios esperados)
```

`components/GamePlayer.tsx`, `components/games/types.ts`, los motores de ROCAS, TETRIS y BLOQUE BUSTER, `saveScore`, `lib/catalog.ts`, `lib/scores.ts` y `app/globals.css` no cambian. No se crea `public/games/snake/`.

## Implementation plan

1. Consultar `node_modules/next/dist/docs/` solo si algo difiere de lo usado en SPEC 05–08. `npm run build` pasa antes de empezar.
2. Crear `lib/snake/constants.ts` y `lib/snake/entities.ts` con los tipos y las funciones puras. `npm run lint` pasa.
3. Crear `lib/snake/engine.ts`: estado encapsulado, loop con `requestAnimationFrame`, tope de `dt` y acumulador de ticks, fases, cola de giros, colisiones, comer, bonus, niveles, callbacks, tope de puntuación y `setPaused`, `reset` y `destroy`. Dibujo básico con cuadrados planos. `npm run build` pasa.
4. Añadir al motor el dibujo neón: retícula, serpiente con degradado y ojos, núcleo que late, bonus con anillo, destellos y cabeza de choque. `npm run build` pasa.
5. Crear `components/games/SnakeGame.tsx` (misma estructura que `BloqueBusterGame.tsx`) y la entrada `snake` en el registro. `npm run build` y `npm run lint` pasan.
6. Crear la migración y aplicarla con `npx supabase db push`. `npx supabase migration list --remote` la muestra aplicada, `npm run db:types` no produce diff y `get_advisors` (security) no reporta alertas nuevas.
7. Verificar en el navegador todos los criterios de aceptación en `/games/snake/play`, `/games/snake`, `/hall-of-fame`, `/games/rocas/play`, `/games/bloque-buster/play` y un simulado (p. ej. `/games/gloton/play`). `npm run build` y `npm run lint` pasan.

## Acceptance criteria

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `/games/snake/play` muestra el canvas en el CRT con la retícula, la serpiente de 3 segmentos en el centro mirando a la derecha y un núcleo magenta, más la pantalla de inicio con `← ↑ → ↓ / WASD MOVER · P PAUSA` y `PULSA ESPACIO PARA EMPEZAR`.
- [ ] Nada se mueve hasta pulsar ESPACIO. Al pulsarlo, la serpiente avanza hacia la derecha.
- [ ] El HUD muestra `Puntuación` 0, `Vidas` `—` y `Nivel` `01`.
- [ ] Las flechas y `WASD` giran la serpiente. Pulsar la dirección contraria al rumbo no hace nada.
- [ ] Dos giros rápidos (p. ej. `↑` y `←` yendo a la derecha) hacen una U sin que la serpiente se muerda.
- [ ] Comer un núcleo magenta alarga la serpiente 1 segmento, muestra un destello y suma exactamente `10 × nivel` en el HUD. Aparece un núcleo nuevo en una celda libre.
- [ ] Al comer el 5.º núcleo, `Nivel` pasa a `02` y la serpiente avanza visiblemente más rápido.
- [ ] Al comer el 4.º núcleo aparece un núcleo amarillo con un anillo que se vacía. Comerlo suma `50 × nivel`. Si no se come, desaparece a los 5 s.
- [ ] Chocar con un borde o con el propio cuerpo abre `FIN DEL JUEGO` con la puntuación final, y la cabeza queda en magenta. ESPACIO no reinicia la partida.
- [ ] El canvas no dibuja puntuación, vidas, nivel, `PAUSA` ni `GAME OVER`.
- [ ] Las flechas y ESPACIO no hacen scroll en la página.
- [ ] `PAUSA`, `P` y `Escape` congelan el juego (también el anillo del bonus) y muestran `EN PAUSA`. Las teclas de giro no hacen nada en pausa. `REANUDAR`, `P` y `Escape` lo reanudan sin saltos.
- [ ] Cambiar de pestaña y volver deja el juego en `EN PAUSA`.
- [ ] `FIN` congela el juego y abre el modal con la puntuación actual.
- [ ] En el modal se escriben iniciales (incluidas `W`, `A`, `S` y `D`) sin mover la serpiente. `GUARDAR PUNTUACIÓN` muestra `GUARDANDO…` y después `▸ PUNTUACIÓN GUARDADA_`.
- [ ] Tras guardar, sin reiniciar el servidor, `/games/snake` muestra la puntuación en el leaderboard, y "Mejor global" y "Puntuaciones" se actualizan. También aparece en la pestaña SNAKE de `/hall-of-fame`.
- [ ] `JUGAR DE NUEVO` vuelve a la pantalla de inicio con la serpiente inicial, `Puntuación` 0, `Vidas` `—` y `Nivel` `01`.
- [ ] Navegar de `/games/snake/play` a `/games` y volver muestra una partida nueva en la pantalla de inicio. Antes de volver, las teclas no generan errores en la consola.
- [ ] Recargar `/games/snake/play` no genera warnings de hidratación.
- [ ] El juego se ve nítido y en 4:3 a 1440 px y a 375 px de ancho, con celdas cuadradas.
- [ ] Con la emulación táctil de DevTools, la pantalla de inicio muestra `ESTE JUEGO REQUIERE TECLADO`.
- [ ] `/games/rocas/play`, `/games/tetris/play` y `/games/bloque-buster/play` se ven y se comportan igual que antes.
- [ ] Un juego simulado (p. ej. `/games/gloton/play`) sigue igual: la puntuación sube sola y aparece `MODO DEMO · ESTA PUNTUACIÓN NO SE GUARDA`.
- [ ] `npx supabase migration list --remote` muestra la migración aplicada. `select id, accepts_scores from games order by sort_order` da `true` solo en `bloque-buster`, `tetris`, `snake` y `rocas`, `snake` tiene `title = 'SNAKE'` y `sort_order = 3`, y no existe `serpentina`.
- [ ] `/games/serpentina` y `/games/serpentina/play` dan 404. El catálogo, la ficha, el Reproductor, `/hall-of-fame` y la home muestran SNAKE; no queda "SERPENTINA"/"Serpentina" como nombre del juego en la interfaz ni en el código fuera de las migraciones ya aplicadas y las specs anteriores.
- [ ] `npm run db:types` no produce cambios en `git diff`.
- [ ] `get_advisors` (security) no reporta alertas nuevas.
- [ ] No existe `public/games/snake/`, y ningún archivo del repo referencia `fruits.png`.

## Decisions

- **Yes:** conectar el juego a la entrada `serpentina` existente y renombrarla a `snake` / SNAKE, sin cambiar sus textos. Su cover, su color y su descripción ("serpiente de luz", "núcleos magenta") ya describen este juego. Fue la elección del usuario.
- **No:** crear una entrada `snake` nueva. Habría dos juegos de serpiente en el catálogo.
- **Yes:** "la hace más veloz" del texto de catálogo se cumple por nivel (cada 5 bocados), no en cada bocado. No justifica cambiar el texto.
- **Yes:** carpeta `lib/snake/` y componente `SnakeGame`, con el id del catálogo, como en SPEC 07 y SPEC 08.
- **Yes:** núcleos neón dibujados con vectores. Coinciden con el texto del catálogo y con la estética de los otros juegos reales. Fue la elección del usuario.
- **No:** usar `references/source-assets/snake-assets/fruits.png`. Según `sprites.js` es arte del Google Snake Game, un juego comercial, sin licencia para redistribuirlo.
- **Yes:** bordes que matan y una sola vida, como el snake clásico. El HUD muestra `Vidas` `—`, como TETRIS. Fue la elección del usuario.
- **No:** bordes que se atraviesan o 3 vidas. Se consideraron y se descartaron.
- **Yes:** niveles por bocados (cada 5) con velocidad creciente hasta 60 ms por tick, y puntos multiplicados por el nivel. Premia sobrevivir más tiempo a alta velocidad. Fue la elección del usuario.
- **Yes:** tope de velocidad de 60 ms por tick (≈ 16,7 celdas/s). Más rápido deja de ser jugable en un CRT de 375 px de ancho.
- **Yes:** núcleo bonus amarillo cada 4 núcleos, 5 s, `50 × nivel`. Añade decisiones de riesgo y desempata el leaderboard entre jugadores que llegan a la misma longitud.
- **Yes:** cola de 2 giros. Sin ella, dos teclas pulsadas dentro del mismo tick pierden la primera y la U rápida es imposible.
- **Yes:** grilla de 32×24 con celdas de 25 px. Llena los 800×600 lógicos sin márgenes, con celdas cuadradas y enteras.
- **Yes:** movimiento por celdas, sin interpolación. Es el aspecto clásico del género y simplifica las colisiones.
- **Yes:** flechas y WASD. Ninguna choca con `P`/`Escape`, y WASD dentro del input del modal se ignora porque el motor descarta los eventos de `input`.
- **Yes:** ESPACIO como tecla de inicio, como en ROCAS, TETRIS y BLOQUE BUSTER. Durante la partida no hace nada.
- **Yes:** tope de `dt` de 50 ms y de puntuación de 9.999.999, como en los otros juegos. Con 768 celdas el máximo práctico ronda los 120.000 puntos.
- **Yes:** `accepts_scores = true` en una migración nueva. Las anteriores ya están aplicadas y no se editan.
- **No:** sonido. Queda fuera de scope.

## Risks

| Risk                                                                              | Mitigation                                                                                                   |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Loops o listeners duplicados con Strict Mode o Activity                           | `destroy()` idempotente y un motor por montaje. `GamePlayer` ya reinicia su estado al ocultarse la ruta.     |
| Teclas capturadas mientras se escriben las iniciales (WASD)                       | Se ignoran `input`, `textarea` y `contenteditable`. En `gameover` y en pausa el motor no procesa la entrada. |
| Un frame largo ejecuta varios ticks de golpe y la serpiente "salta"               | Tope de `dt` de 50 ms: como mucho 1 tick extra a 60 ms por tick.                                             |
| El acumulador hace que el primer tick tras reanudar llegue antes de lo esperado   | Se conserva el resto del acumulador, menor que un tick. Es la misma cadencia que sin pausa.                  |
| `randomFreeCell` con la grilla casi llena tarda                                   | Se recorren las celdas libres (máx. 768) y se elige una al azar. Sin reintentos.                             |
| `shadowBlur` en todos los segmentos baja los FPS                                  | Glow solo en la cabeza, el núcleo y el bonus. El cuerpo va sin glow.                                         |
| El catálogo cacheado en `npm run dev` sigue mostrando el modo demo tras `db push` | Reiniciar el servidor de desarrollo. El build siempre lee el catálogo de nuevo.                              |
| Las puntuaciones de prueba quedan en la base real                                 | Al terminar se pregunta al usuario si se borran con `execute_sql`.                                           |

## What is **not** in this spec

- Sprites de `references/source-assets/` o de otro origen.
- Controles táctiles.
- Sonido y música.
- Bordes que se atraviesan, obstáculos, mapas, varias vidas.
- Movimiento interpolado.
- Cambios en los textos, el cover o el color de SNAKE.
- Cambios en el guardado, la RLS o las vistas.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
