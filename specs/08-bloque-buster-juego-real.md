# SPEC 08 — BLOQUE BUSTER jugable: port del juego de paleta y bloques al Reproductor con leaderboard real

> **Status:** Implemented
> **Depends on:** SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-03
> **Objective:** Portar a TypeScript el juego de paleta y bloques de `references/started-games/04-arkanoid/` y montarlo en `/games/bloque-buster/play` como tercer juego real del Reproductor, con puntuaciones guardadas en el leaderboard.

## Por qué existe esta spec

`bloque-buster` es hoy un juego simulado: los puntos suben solos y el modal muestra `MODO DEMO · ESTA PUNTUACIÓN NO SE GUARDA`. `references/started-games/04-arkanoid/` es un juego de paleta y bloques completo (`game.js` de 268 líneas, `levels.js` con 5 niveles y `assets/spritesheet.js`), y su texto de catálogo ya lo describe ("rebota un núcleo de plasma… cada nivel reorganiza la grilla en patrones"). No se puede montar tal cual:

- Estado global, y listeners `keydown`/`keyup` en `document` más `click`/`mousemove` en el canvas que nunca se eliminan.
- El loop no tiene tope de `dt`, y la pelota se mueve un paso entero por frame, así que un frame largo la hace atravesar bloques.
- El HUD (score, nivel y vidas como pelotitas) se dibuja en el canvas. También hay overlays propios de PAUSA, `GAME OVER` y `¡Completaste el juego!`.
- La pausa tiene un selector de nivel 1–5: cualquiera podría saltar niveles en una partida que va al leaderboard.
- Los sprites salen de un spritesheet de terceros (firmado "Petraheim — Credits Appreciated") y los sonidos son dos mp3 sin origen declarado.
- Dos reglas no sirven para un leaderboard. El rebote en la paleta solo invierte `vy`, así que el jugador no puede apuntar. Además, la partida termina al completar el nivel 5, con un máximo de 2.080 puntos (208 bloques × 10): los buenos jugadores empatarían en el primer puesto.

La plataforma ya está generalizada desde SPEC 07 (`PlayableGameEntry`, `lives`/`level` opcionales): esta spec no toca `GamePlayer` ni `types.ts`.

## Scope

**In:**

- **Port a TypeScript** de `game.js` y `levels.js` en `lib/bloque-buster/`: paleta, pelota, bloques, niveles, colisiones y explosiones, más un motor `createBloqueBusterGame(canvas, callbacks)` sin estado global.
- **Jugabilidad del original**, valor por valor:
  - Canvas lógico de 800×600 y fondo negro.
  - Paleta de 81×14 px en `y = 560`, centrada al empezar. Se mueve a 400 px/s con `←`/`→` o sigue al ratón sobre el canvas, siempre dentro de los bordes.
  - Pelota de 16×16 px que sale desde encima del centro de la paleta con `vx = 200 × velocidad` y `vy = −300 × velocidad` (px/s).
  - Rebote en las paredes izquierda, derecha y superior.
  - Bloques de 64×24 px en una grilla de 10×6 con origen en `(80, 80)`. Colisión AABB, un bloque por paso: el bloque desaparece, suma 10 puntos y la pelota invierte `vy`.
  - 3 vidas. Si la pelota pasa de `y = 600` se pierde una vida, y si quedan vidas, la pelota vuelve a salir desde la paleta.
  - Los 5 patrones de `levels.js` (parrilla completa, pirámide, ajedrez, filas con huecos, marco y cruz) con sus colores y velocidades ×1.00, ×1.10, ×1.21, ×1.33 y ×1.46.
  - Al romper el último bloque se carga el nivel siguiente al instante. La pelota vuelve a salir desde la paleta, y la puntuación y las vidas se conservan.
  - Explosión de 150 ms en la posición de cada bloque roto, del color del bloque. No bloquea colisiones.
- **Cambios de reglas aprobados** (los únicos):
  - **Rebote con ángulo:** el ángulo de salida de la paleta depende del punto de impacto. En el centro sale vertical y en los extremos sale a 60° de la vertical, con la rapidez del nivel actual.
  - **Niveles en ciclo:** después del nivel 5 viene el 6, con el patrón del nivel 1, y así sucesivamente (patrón `(n − 1) mod 5`). Desde el nivel 6 la velocidad es `min(1.1^(n−1), 2.0)`. La partida solo termina al perder las 3 vidas.
  - **Tope de `dt`** de 50 ms por frame, como en ROCAS y TETRIS.
  - **Sub-pasos de física** de como máximo 1/240 s para la pelota, para que a ×2.0 no atraviese bloques ni la paleta.
  - **Tope de puntuación** de 9.999.999 en el motor (inalcanzable en la práctica, pero es el máximo de la base).
- **Paleta neón del Vault** sobre negro, dibujada con vectores en el canvas. No se copia ningún asset:
  - Paleta en cyan `#00f5ff` con glow suave. Pelota en `--ink` `#e6e9ff` con glow cyan.
  - Bloques con 2 px de separación, brillo superior y glow suave. Cada nombre de color del original tiene un tono del Vault: `red` `#ff006e`, `yellow` `#f5ff00`, `cyan` `#00f5ff`, `magenta` `#aa00ff`, `hotpink` `#ffae00`, `green` `#00ff88` y `gray` `#8a8fb5`.
  - La explosión parte el bloque en 4 fragmentos que se alejan y se desvanecen en 150 ms, sin glow.
- **Canvas** de 800×600 lógicos, que ya es 4:3. Se escala por CSS para llenar `.crt-screen`, con el buffer multiplicado por `devicePixelRatio` (máx. 2).
- `components/games/BloqueBusterGame.tsx` (client) y su entrada `bloque-buster` en el registro, con `next/dynamic` y `ssr: false`.
- **Integración con el Reproductor:**
  - HUD: `Puntuación`, `Vidas` (3) y `Nivel` (el número real, que sigue subiendo después del 5).
  - Pantalla de inicio con `← → / RATÓN MOVER · P PAUSA` y `PULSA ESPACIO PARA EMPEZAR`. La paleta y la pelota están quietas hasta pulsar ESPACIO.
  - Pausa con `PAUSA`, `P`, `Escape`, `visibilitychange` y `blur`.
  - `FIN` y la pérdida de la última vida abren el modal. `JUGAR DE NUEVO` vuelve a la pantalla de inicio.
- **Se elimina del original:** el HUD del canvas, los overlays de PAUSA, `GAME OVER` y `¡Completaste el juego!`, el selector de nivel de la pausa, el spritesheet y los sonidos.
- **Teclado y ratón:**
  - `←`/`→` mueven la paleta mientras se mantienen. ESPACIO empieza la partida. `P`/`Escape` piden pausa.
  - El ratón mueve la paleta solo con un `mousemove` sobre el canvas, en fase `playing` y sin pausa.
  - Las flechas y ESPACIO no hacen scroll.
  - Las teclas dentro de `input`, `textarea` o `contenteditable` y las que llevan modificadores se ignoran.
- **Catálogo:** una migración nueva pone `accepts_scores = true` en `bloque-buster`. El título, los textos, el cover `cover-bricks`, el color cyan y el `sort_order` 1 no cambian.
- **Guardado de puntuaciones** con el flujo de SPEC 06, sin cambios en `saveScore`, las vistas ni la RLS.

**Out of scope (para specs futuras):**

- Controles táctiles.
- Sonido y música.
- Sprites del original.
- Mecánicas que el original no tiene: power-ups, bloques de varios golpes, varias pelotas, vidas extra y saque manual tras perder una vida.
- Selector de nivel o elegir el nivel inicial.
- Bonus por vidas o por tiempo.
- Cambiar el título, los textos, el cover o el color de BLOQUE BUSTER.
- Cambios en `saveScore`, la RLS o las vistas del leaderboard.
- Modificar `references/started-games/04-arkanoid/`.
- Tests automatizados.

## Data model

No se crean tablas. Cambia una fila del catálogo y hay estructuras nuevas en memoria.

```sql
-- supabase/migrations/<timestamp>_bloque_buster_accepts_scores.sql
-- SPEC 08: BLOQUE BUSTER becomes a real game and saves scores.
update public.games
set accepts_scores = true
where id = 'bloque-buster';
```

```ts
// components/games/registry.ts (nueva entrada)
"bloque-buster": {
  component: dynamic(() => import("./BloqueBusterGame"), { ssr: false }),
  controls: "← → / RATÓN MOVER · P PAUSA",
  startKey: "ESPACIO",
  initialStats: { score: 0, lives: 3, level: 1 },
},
```

```ts
// lib/bloque-buster/constants.ts
export const W = 800;
export const H = 600;
export const PADDLE = { y: 560, w: 81, h: 14, speed: 400 } as const; // speed en px/s
export const BALL_SIZE = 16;
export const BASE_VX = 200; // px/s, salida de cada saque
export const BASE_VY = -300;
export const BASE_SPEED = Math.hypot(BASE_VX, BASE_VY); // ≈ 360.6 px/s
export const MAX_BOUNCE_ANGLE = Math.PI / 3; // 60° desde la vertical
export const BLOCK = {
  w: 64,
  h: 24,
  cols: 10,
  rows: 6,
  originX: 80,
  originY: 80,
} as const;
export const BLOCK_POINTS = 10;
export const START_LIVES = 3;
export const SPEED_GROWTH = 1.1; // por nivel, desde el 6
export const MAX_SPEED_MULT = 2.0;
export const EXPLOSION_MS = 150;
export const MAX_DT = 0.05; // s
export const PHYSICS_STEP = 1 / 240; // s
export const MAX_SCORE = 9_999_999;
export const COLORS = {
  background: "#000",
  paddle: "#00f5ff",
  ball: "#e6e9ff",
  ballGlow: "#00f5ff",
  blocks: {
    red: "#ff006e",
    yellow: "#f5ff00",
    cyan: "#00f5ff",
    magenta: "#aa00ff",
    hotpink: "#ffae00",
    green: "#00ff88",
    gray: "#8a8fb5",
  },
} as const;
export type BlockColor = keyof typeof COLORS.blocks;
```

```ts
// lib/bloque-buster/levels.ts — los 5 patrones de levels.js, sin cambios
export interface LevelDef {
  speed: number; // 1.00, 1.10, 1.21, 1.33, 1.46
  blocks: { col: number; row: number; color: BlockColor }[];
}
export const LEVELS: readonly LevelDef[];
export function levelPattern(n: number): LevelDef; // LEVELS[(n - 1) % 5]
export function levelSpeed(n: number): number;
// n ≤ 5 → LEVELS[n - 1].speed; n ≥ 6 → min(1.1^(n - 1), 2.0)
```

```ts
// lib/bloque-buster/entities.ts — tipos y funciones puras
export interface Paddle {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Ball {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
}
export interface Block {
  x: number;
  y: number;
  w: number;
  h: number;
  color: BlockColor;
  alive: boolean;
}
export interface Explosion {
  x: number;
  y: number;
  w: number;
  h: number;
  color: BlockColor;
  elapsed: number;
} // elapsed en ms
export function buildBlocks(level: LevelDef): Block[];
export function collideAABB(ball: Ball, block: Block): boolean;
export function paddleBounce(ball: Ball, paddle: Paddle, speed: number): void;
// offset = (centro de la pelota − centro de la paleta) / (paddle.w / 2 + ball.w / 2), recortado a [−1, 1]
// ángulo = offset × MAX_BOUNCE_ANGLE; vx = speed·sin(ángulo); vy = −speed·cos(ángulo)
```

```ts
// lib/bloque-buster/engine.ts
export type BloqueBusterPhase = "ready" | "playing" | "gameover";

export interface BloqueBusterCallbacks {
  onStats(stats: { score: number; lives: number; level: number }): void; // solo cuando cambia algún valor
  onStart(): void; // ready → playing (ESPACIO)
  onGameOver(finalScore: number): void; // una sola vez
  onPauseToggle(): void; // P / Escape
}

export interface BloqueBusterGame {
  setPaused(paused: boolean): void; // congela update() y la entrada; el último frame queda dibujado
  reset(): void; // partida nueva en fase "ready"
  destroy(): void; // cancela rAF y elimina todos los listeners; idempotente
}

export function createBloqueBusterGame(
  canvas: HTMLCanvasElement,
  callbacks: BloqueBusterCallbacks,
): BloqueBusterGame;
```

Convenciones:

- **Fase `ready`:** se dibujan los bloques del nivel 1, la paleta centrada y la pelota encima. ESPACIO llama a `onStart` y pasa a `playing`. La pelota sale con `vx = +200`, `vy = −300`, como en el original.
- **Fase `playing`:** cada frame se recorta `dt` a `MAX_DT`. La paleta se mueve con el teclado una vez por frame. La pelota avanza en `ceil(dt / PHYSICS_STEP)` sub-pasos iguales, y en cada uno se comprueban, en el orden del original, las paredes, la paleta, un bloque y la caída. Las explosiones avanzan una vez por frame.
- **Rebote en la paleta:** se mantiene la condición del original (`vy > 0`, solapamiento horizontal y el borde inferior de la pelota entre `paddle.y` y `paddle.y + h + 8`). Después se coloca la pelota encima de la paleta y se aplica `paddleBounce` con `BASE_SPEED × levelSpeed(nivel)`.
- **Saque:** tras perder una vida o cambiar de nivel, la pelota se coloca sobre el centro de la paleta (que no se mueve) con `vx = 200 × velocidad`, `vy = −300 × velocidad`, sin esperar tecla, como en el original.
- **Fase `gameover`:** al llegar a 0 vidas, el motor llama a `onGameOver` una vez (flag `gameOverSent`) y deja de procesar la entrada. El último frame queda dibujado.
- **Entrada:**
  - `keydown`/`keyup` en `window`, con `e.code` (`ArrowLeft`, `ArrowRight`, `Space`, `KeyP`, `Escape`). `blur` vacía el mapa de teclas, y también `setPaused` y `reset`.
  - En pausa o en `gameover` no hay `preventDefault`, así ESPACIO activa el botón enfocado del modal.
  - `P`/`Escape` llaman a `onPauseToggle` solo si `!e.repeat`.
  - `mousemove` en el canvas: `x` lógico = `(clientX − rect.left) × W / rect.width`. La paleta se centra en esa `x`, recortada a `[0, W − w]`.
- **Tiempo:** al reanudar o tras `reset()`, `lastTime = null`, así que el primer frame tiene `dt = 0`.
- **Puntuación:** todo suma pasa por `addScore(n)`, que satura en `MAX_SCORE`.
- **Stats:** `emitStats()` compara con el último envío. Tras `reset()`, `lastStats = null` y se vuelve a emitir.
- **Dibujo:** cada `draw()` empieza con `setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0)` y `shadowBlur = 0`. El canvas no dibuja puntuación, vidas, nivel, `PAUSA` ni `GAME OVER`.

## Estructura de archivos

```
lib/bloque-buster/constants.ts          (nuevo)
lib/bloque-buster/levels.ts             (nuevo: los 5 patrones, levelPattern, levelSpeed)
lib/bloque-buster/entities.ts           (nuevo: tipos y funciones puras)
lib/bloque-buster/engine.ts             (nuevo: createBloqueBusterGame, loop, input, fases, dibujo)
components/games/BloqueBusterGame.tsx   (nuevo, client: canvas + ciclo de vida del motor)
components/games/registry.ts            (modificado: entrada bloque-buster)
supabase/migrations/<timestamp>_bloque_buster_accepts_scores.sql (nuevo)
lib/supabase/database.types.ts          (regenerado; sin cambios esperados)
```

`components/GamePlayer.tsx`, `components/games/types.ts`, los motores de ROCAS y TETRIS, `saveScore`, `lib/catalog.ts`, `lib/scores.ts` y `app/globals.css` no cambian. No se crea `public/games/bloque-buster/`.

## Implementation plan

1. Consultar `node_modules/next/dist/docs/` solo si algo difiere de lo usado en SPEC 05–07. `npm run build` pasa antes de empezar.
2. Crear `lib/bloque-buster/constants.ts` y `lib/bloque-buster/levels.ts`, portando `levels.js` sin cambiar ningún patrón, color ni velocidad, y añadiendo `levelPattern` y `levelSpeed`. `npm run lint` pasa.
3. Crear `lib/bloque-buster/entities.ts` con los tipos, `buildBlocks`, `collideAABB` y `paddleBounce`. `npm run lint` pasa.
4. Crear `lib/bloque-buster/engine.ts`: estado encapsulado, loop con `requestAnimationFrame`, tope de `dt` y sub-pasos, fases, entrada de teclado y ratón con las reglas de `preventDefault`, callbacks, tope de puntuación, niveles en ciclo y `setPaused`, `reset` y `destroy`. Todavía sin dibujo de neón (rectángulos planos). `npm run build` pasa.
5. Añadir al motor el dibujo neón: paleta, pelota, bloques con brillo y glow, y explosiones en fragmentos. `npm run build` pasa.
6. Crear `components/games/BloqueBusterGame.tsx` (misma estructura que `AsteroidsGame.tsx`) y la entrada `bloque-buster` en el registro. `npm run build` y `npm run lint` pasan.
7. Crear la migración y aplicarla con `npx supabase db push`. `npx supabase migration list --remote` la muestra aplicada, `npm run db:types` no produce diff y `get_advisors` (security) no reporta alertas nuevas.
8. Verificar en el navegador todos los criterios de aceptación en `/games/bloque-buster/play`, `/games/bloque-buster`, `/hall-of-fame`, `/games/rocas/play`, `/games/tetris/play` y un simulado (p. ej. `/games/serpentina/play`). `npm run build` y `npm run lint` pasan.

## Acceptance criteria

- [x] `npm run build` y `npm run lint` terminan sin errores.
- [x] `/games/bloque-buster/play` muestra el canvas en el CRT con los 60 bloques del nivel 1 (6 filas: magenta, amarillo, cyan, violeta, naranja y verde), la paleta centrada y la pelota encima, más la pantalla de inicio con `← → / RATÓN MOVER · P PAUSA` y `PULSA ESPACIO PARA EMPEZAR`.
- [x] Nada se mueve hasta pulsar ESPACIO. Al pulsarlo, la pelota sale hacia arriba y a la derecha.
- [x] El HUD muestra `Puntuación` 0, `Vidas` 3 y `Nivel` `01`.
- [x] `←`/`→` mueven la paleta mientras se mantienen, y el ratón sobre el canvas la mueve a su posición. En ningún caso sale del canvas.
- [x] La pelota rebota en las paredes izquierda, derecha y superior.
- [x] Al pegar en el centro de la paleta la pelota sale casi vertical, y al pegar cerca de un extremo sale muy inclinada hacia ese lado.
- [x] Romper un bloque lo hace desaparecer con una explosión de su color y suma exactamente 10 puntos en el HUD.
- [x] Si la pelota cae bajo la paleta, `Vidas` baja en 1 y la pelota vuelve a salir desde la paleta.
- [x] Al romper el último bloque de un nivel aparece el patrón siguiente (pirámide, ajedrez, filas con huecos y marco con cruz), `Nivel` sube en 1, y la puntuación y las vidas se conservan.
- [x] Al completar el nivel 5, `Nivel` pasa a `06` con el patrón del nivel 1, y la pelota es más rápida que en el nivel 5.
- [x] A la velocidad máxima (×2.0) la pelota no atraviesa bloques ni la paleta.
- [x] Al perder la tercera vida se abre `FIN DEL JUEGO` con la puntuación final. ESPACIO no reinicia la partida.
- [x] El canvas no dibuja puntuación, vidas, nivel, `PAUSA` ni `GAME OVER`, y la pausa no ofrece selector de nivel.
- [x] Las flechas y ESPACIO no hacen scroll en la página.
- [x] `PAUSA`, `P` y `Escape` congelan el juego y muestran `EN PAUSA`. Ni las teclas ni el ratón mueven la paleta en pausa. `REANUDAR`, `P` y `Escape` lo reanudan sin que la pelota salte.
- [x] Cambiar de pestaña y volver deja el juego en `EN PAUSA`.
- [x] `FIN` congela el juego y abre el modal con la puntuación actual.
- [x] En el modal se escriben iniciales sin mover la paleta. `GUARDAR PUNTUACIÓN` muestra `GUARDANDO…` y después `▸ PUNTUACIÓN GUARDADA_`.
- [x] Tras guardar, sin reiniciar el servidor, `/games/bloque-buster` muestra la puntuación en el leaderboard, y "Mejor global" y "Puntuaciones" se actualizan. También aparece en la pestaña BLOQUE BUSTER de `/hall-of-fame`.
- [x] `JUGAR DE NUEVO` vuelve a la pantalla de inicio con los bloques del nivel 1, `Puntuación` 0, `Vidas` 3 y `Nivel` `01`.
- [x] Navegar de `/games/bloque-buster/play` a `/games` y volver muestra una partida nueva en la pantalla de inicio. Antes de volver, las teclas no generan errores en la consola.
- [x] Recargar `/games/bloque-buster/play` no genera warnings de hidratación.
- [x] El juego se ve nítido y en 4:3 a 1440 px y a 375 px de ancho, con los bloques sin deformar.
- [x] Con la emulación táctil de DevTools, la pantalla de inicio muestra `ESTE JUEGO REQUIERE TECLADO`.
- [x] `/games/rocas/play` y `/games/tetris/play` se ven y se comportan igual que antes.
- [x] Un juego simulado (p. ej. `/games/serpentina/play`) sigue igual: la puntuación sube sola y aparece `MODO DEMO · ESTA PUNTUACIÓN NO SE GUARDA`.
- [x] `npx supabase migration list --remote` muestra la migración aplicada. `select id, accepts_scores from games order by sort_order` da `true` solo en `bloque-buster`, `tetris` y `rocas`.
- [x] `npm run db:types` no produce cambios en `git diff`.
- [x] `get_advisors` (security) no reporta alertas nuevas.
- [x] `references/started-games/04-arkanoid/` no tiene cambios en `git diff`.

## Decisions

- **Yes:** conectar el juego a la entrada `bloque-buster` existente sin cambiar textos. Su cover, su categoría ARCADE y su descripción ya describen este juego. Fue la elección del usuario.
- **No:** llamarlo ARKANOID ni crear una entrada nueva. Habría dos juegos de romper bloques en el catálogo, y BLOQUE BUSTER es un nombre propio del Vault.
- **Yes:** carpeta `lib/bloque-buster/` y componente `BloqueBusterGame`, con el id del catálogo, como hizo SPEC 07 con `tetris`.
- **Yes:** ángulo de rebote según el punto de impacto, hasta 60°, con rapidez constante por nivel. Sin él el jugador no puede apuntar y el leaderboard no premia habilidad. Fue la elección del usuario.
- **No:** rebote original (solo invertir `vy`). Con `vx` siempre en ±200, las trayectorias son casi fijas.
- **Yes:** niveles en ciclo, con +10% de velocidad por nivel y tope en ×2.0. La partida solo termina al perder las vidas, así que la puntuación no tiene un techo bajo. Fue la elección del usuario.
- **No:** terminar la partida al completar el nivel 5, ni terminar con bonus por vidas. Con un máximo de 2.080 puntos, el primer puesto se llenaría de empates.
- **Yes:** tope de velocidad ×2.0 (≈ 721 px/s). Más rápido deja de ser jugable en un CRT de 375 px de ancho.
- **Yes:** sub-pasos de física de 1/240 s. A ×2.0 la pelota avanza ~3 px por sub-paso, menos que la altura de un bloque (24 px) y que la franja de rebote de la paleta (22 px).
- **Yes:** tope de `dt` de 50 ms y de puntuación de 9.999.999, como en ROCAS y TETRIS.
- **Yes:** paleta neón del Vault dibujada con vectores. Mantiene la estética de ROCAS y TETRIS y evita publicar assets de terceros. Fue la elección del usuario.
- **No:** usar el spritesheet del original. Es pixel-art de otro autor, distinto del resto del Vault, y pide créditos.
- **Yes:** conservar los nombres de color del original en los niveles y traducirlos a tonos del Vault en `COLORS.blocks`. Así `levels.ts` queda idéntico a `levels.js` y cada nivel sigue teniendo su propia paleta.
- **No:** sonido. Los mp3 no tienen origen declarado, así que queda para otra spec.
- **Yes:** teclado y ratón, como el original. El ratón solo actúa sobre el canvas y en `playing`, así que no interfiere con los botones del HUD ni con el modal.
- **Yes:** ESPACIO como tecla de inicio, como en ROCAS y TETRIS. Durante la partida no hace nada.
- **Yes:** saque automático tras perder una vida o cambiar de nivel, como en el original.
- **No:** saque manual con ESPACIO. Cambia el ritmo del original y no fue pedido.
- **Yes:** eliminar el selector de nivel de la pausa. Permitiría saltar niveles en una partida que va al leaderboard.
- **Yes:** `accepts_scores = true` en una migración nueva. Las de SPEC 06 y SPEC 07 ya están aplicadas y no se editan.

## Risks

| Risk                                                                              | Mitigation                                                                                                                                  |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Loops o listeners duplicados con Strict Mode o Activity                           | `destroy()` idempotente y un motor por montaje. `GamePlayer` ya reinicia su estado al ocultarse la ruta.                                    |
| Teclas capturadas mientras se escriben las iniciales                              | Se ignoran `input`, `textarea` y `contenteditable`. En `gameover` y en pausa el motor no procesa la entrada.                                |
| La pelota atraviesa bloques a alta velocidad                                      | Sub-pasos de 1/240 s y tope de velocidad ×2.0. Hay un criterio de aceptación para esto.                                                     |
| La pelota choca con dos bloques en el mismo sub-paso y rebota mal                 | Se conserva la regla del original: un bloque por paso. Con sub-pasos de ~3 px el caso es raro y el efecto, mínimo.                          |
| Con ángulo 0° la pelota queda en un bucle vertical                                | El jugador cambia el ángulo moviendo la paleta. Es el comportamiento estándar del género.                                                   |
| `shadowBlur` en 60 bloques por frame baja los FPS                                 | Glow con radio bajo. Si el rendimiento cae, se reduce, o los bloques se dibujan en un canvas fuera de pantalla que se rehace al romper uno. |
| El catálogo cacheado en `npm run dev` sigue mostrando el modo demo tras `db push` | Reiniciar el servidor de desarrollo. El build siempre lee el catálogo de nuevo.                                                             |
| Las puntuaciones de prueba quedan en la base real                                 | Al terminar se pregunta al usuario si se borran con `execute_sql`.                                                                          |

## What is **not** in this spec

- Controles táctiles.
- Sonido, música y sprites del original.
- Power-ups, bloques de varios golpes, varias pelotas, vidas extra y saque manual.
- Selector de nivel o nivel inicial.
- Bonus por vidas o por tiempo.
- Cambios en el título, los textos, el cover o el color de BLOQUE BUSTER.
- Cambios en el guardado, la RLS o las vistas.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
