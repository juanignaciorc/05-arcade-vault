# SPEC 05 — ROCAS jugable: port del juego de asteroides al Reproductor

> **Status:** Implemented
> **Depends on:** SPEC 01
> **Date:** 2026-12-02
> **Objective:** Portar a TypeScript el juego de asteroides de `references/started-games/02-asteroids/` y montarlo en `/games/rocas/play`, para que ROCAS sea el primer juego real del Reproductor, con el HUD, la pausa y el modal de fin existentes.

## Por qué existe esta spec

Desde SPEC 01, el Reproductor simula todas las partidas: los puntos suben solos cada 220 ms. `references/started-games/02-asteroids/game.js` es un juego completo (510 líneas, canvas 800×600, sin dependencias). Pero no se puede montar tal cual en Next.js:

- Usa estado global y listeners en `window` que nunca se eliminan. Al navegar fuera de la página, el loop y los listeners siguen activos.
- Dibuja su propio HUD y su overlay `GAME OVER` en el canvas, y se reinicia con ESPACIO. Eso duplica el HUD y el modal del Reproductor.
- Las flechas y ESPACIO hacen scroll en una página más alta que la ventana.

Esta spec lo encapsula en un motor con ciclo de vida explícito (`destroy`) y lo comunica con el Reproductor mediante callbacks. También deja un registro `id → juego` que podrán usar los próximos juegos (`03-tetris`, `04-arkanoid`) sin cambiar la interfaz `Game`.

## Scope

**In:**

- Port a TypeScript de `game.js` en `lib/asteroids/`: clases `Bullet`, `Asteroid`, `PowerUp`, `Ship` y `Particle`, más un motor `createAsteroidsGame(canvas, callbacks)` sin estado global.
- Jugabilidad idéntica al original: física, rotación, empuje, fricción, espacio toroidal, división de asteroides, puntos por tamaño (20/50/100), 3 vidas, invencibilidad con parpadeo al reaparecer, niveles (`3 + nivel` asteroides), power-up de disparo triple (`3x`) y el tope de `dt` de 50 ms.
- Paleta neón del Vault en lugar del blanco: nave cyan, asteroides magenta, power-up amarillo, balas `--ink`, llama del propulsor amarilla, partículas magenta con desvanecimiento y un glow suave (`shadowBlur`) en los trazos.
- Canvas con una lógica fija de 800×600, escalado por CSS para llenar `.crt-screen` (que ya es 4:3). El buffer interno se multiplica por `devicePixelRatio` (máximo 2) para que se vea nítido.
- Componente `components/games/AsteroidsGame.tsx` (client) que crea el motor al montarse y lo destruye al desmontarse.
- Registro `components/games/registry.ts` (`{ rocas: AsteroidsGame }`), cargado con `next/dynamic` y `ssr: false`.
- `GamePlayer` usa el juego real si el `id` está en el registro. Si no, sigue con la simulación actual sin cambios.
- Integración con el Reproductor para juegos reales:
  - HUD React (`Puntuación`, `Vidas`, `Nivel`) alimentado por el motor. Se elimina el HUD del canvas, excepto el indicador del power-up (`3x  4.2s`), que queda arriba a la izquierda del canvas en amarillo.
  - Pantalla de inicio sobre el CRT: título del juego, controles y `PULSA ESPACIO PARA EMPEZAR`. Nada se mueve hasta pulsar ESPACIO.
  - `PAUSA` / `REANUDAR` y las teclas `P` / `Escape` congelan y reanudan el loop. Se reutiliza el overlay `EN PAUSA` existente.
  - Pausa automática cuando la pestaña se oculta (`visibilitychange`) o la ventana pierde el foco (`blur`).
  - `FIN` congela el motor y abre el modal con la puntuación actual.
  - Al perder la última vida se abre el mismo modal. Se eliminan el overlay `GAME OVER` del canvas y el reinicio con ESPACIO.
  - `JUGAR DE NUEVO` reinicia el motor y vuelve a la pantalla de inicio con puntuación 0, 3 vidas y nivel 01.
- Teclado: flechas para rotar y propulsar, ESPACIO para disparar, `P`/`Escape` para pausar. Las flechas y ESPACIO no hacen scroll en la página. Las teclas pulsadas dentro de un `input` o `textarea` se ignoran, para que se puedan escribir las iniciales en el modal.
- En dispositivos sin teclado (`(hover: none) and (pointer: coarse)`), la pantalla de inicio muestra además `ESTE JUEGO REQUIERE TECLADO`.

**Out of scope (para specs futuras):**

- Guardar puntuaciones (Supabase, localStorage o cualquier otro medio). `GUARDAR PUNTUACIÓN` sigue siendo solo visual.
- Leaderboard y Salón de la Fama reales para ROCAS. Siguen con `seededScores`.
- Controles táctiles en pantalla.
- Cambiar los textos de ROCAS en `lib/games.ts`. El texto largo menciona OVNIs que el juego no tiene. Se corrige en otra spec si hace falta.
- Elementos de juego nuevos (OVNIs, hiperespacio, sonido, música).
- Port de `03-tetris` y `04-arkanoid`. El registro queda preparado, pero cada juego tendrá su propia spec.
- Pausa automática y pantalla de inicio en los juegos simulados.
- Modificar o borrar `references/started-games/02-asteroids/`.
- Tests automatizados (no hay test runner configurado).

## Data model

No se crean datos persistentes. Las estructuras nuevas son en memoria.

```ts
// lib/asteroids/constants.ts
export const W = 800;
export const H = 600;
export const RADII = [0, 16, 30, 50] as const; // por tamaño 1, 2, 3
export const SPEEDS = [0, 85, 55, 32] as const;
export const POINTS = [0, 100, 50, 20] as const;
export const POWERUP_DROP_CHANCE = 0.15;
export const POWERUP_DURATION = 5;
export const POWERUP_TTL = 12;
export const TRIPLE_SPREAD = 0.18;
export const COLORS = {
  ship: "#00f5ff", // --cyan
  asteroid: "#ff006e", // --magenta
  powerUp: "#f5ff00", // --yellow
  bullet: "#e6e9ff", // --ink
  flame: "#f5ff00",
  particle: "255, 0, 110", // rgb de --magenta, alpha variable
  background: "#000",
} as const;
```

```ts
// lib/asteroids/entities.ts — mismas clases que game.js; draw recibe el contexto
export class Bullet {
  update(dt: number): void;
  draw(ctx: CanvasRenderingContext2D): void;
  dead: boolean; /* … */
}
export class Asteroid {
  size: 1 | 2 | 3;
  split(): Asteroid[]; /* update, draw, dead … */
}
export class PowerUp {
  /* update, draw, dead … */
}
export class Ship {
  tripleShot: number;
  invincible: number;
  reset(): void;
  update(dt: number, keys: KeyState): void;
  tryShoot(): Bullet[]; /* draw … */
}
export class Particle {
  /* update, draw, dead … */
}
export type KeyState = Readonly<Record<string, boolean>>;
```

```ts
// lib/asteroids/engine.ts
export type AsteroidsPhase = "ready" | "playing" | "dead" | "gameover";

export interface AsteroidsStats {
  score: number;
  lives: number;
  level: number;
}

export interface AsteroidsCallbacks {
  onStats(stats: AsteroidsStats): void; // solo cuando cambia algún valor
  onStart(): void; // ready → playing (ESPACIO)
  onGameOver(finalScore: number): void; // se queda sin vidas
  onPauseToggle(): void; // P / Escape
}

export interface AsteroidsGame {
  setPaused(paused: boolean): void; // congela update(); sigue dibujando el último frame
  reset(): void; // partida nueva en fase "ready"
  destroy(): void; // cancela rAF y elimina todos los listeners; idempotente
}

export function createAsteroidsGame(
  canvas: HTMLCanvasElement,
  callbacks: AsteroidsCallbacks,
): AsteroidsGame;
```

```ts
// components/games/types.ts — contrato común para cualquier juego real
export interface PlayableGameProps {
  paused: boolean; // PAUSA del Reproductor, o modal abierto
  runId: number; // al cambiar, el juego llama a reset()
  onStats(stats: { score: number; lives: number; level: number }): void;
  onStart(): void;
  onGameOver(finalScore: number): void;
  onPauseToggle(): void;
}

// components/games/registry.ts
export const PLAYABLE_GAMES: Partial<
  Record<string, ComponentType<PlayableGameProps>>
>;
// { rocas: dynamic(() => import("./AsteroidsGame"), { ssr: false }) }
```

Convenciones:

- Las fases de `game.js` se conservan (`playing`, `dead`, `gameover`) y se agrega `ready`. En `ready`, el campo de asteroides se dibuja quieto y ESPACIO llama a `onStart` y pasa a `playing`.
- En `gameover`, el motor llama a `onGameOver` una sola vez y deja de procesar entrada. No dibuja texto: el modal lo reemplaza.
- Al reanudar, el motor descarta el tiempo acumulado (`lastTime = null`), así el primer frame tiene `dt = 0`.
- Los listeners `keydown`/`keyup` van en `window` y se registran en `createAsteroidsGame`. `destroy()` los elimina. Ante `blur`, el mapa de teclas pulsadas se vacía para que ninguna tecla quede "pegada".
- `preventDefault()` solo para `ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown` y `Space`, y nunca si el evento viene de `input`, `textarea` o `contenteditable`.
- Los colores son literales en `constants.ts`, copiados de `app/globals.css`. El canvas no lee variables CSS.
- `GamePlayer` reinicia su estado (puntuación, vidas, nivel, `over`, `paused`, `saved`, `started`) cuando se monta el juego real. Así, al volver a la página con `cacheComponents`/Activity, el HUD coincide con la partida nueva.

## Estructura de archivos

```
lib/asteroids/constants.ts         (nuevo: tamaños, puntos, power-up, colores)
lib/asteroids/entities.ts          (nuevo: Bullet, Asteroid, PowerUp, Ship, Particle)
lib/asteroids/engine.ts            (nuevo: createAsteroidsGame, loop, input, fases)
components/games/types.ts          (nuevo: PlayableGameProps)
components/games/AsteroidsGame.tsx (nuevo, client: canvas + ciclo de vida del motor)
components/games/registry.ts       (nuevo, client: PLAYABLE_GAMES con next/dynamic)
components/GamePlayer.tsx          (modificado: juego real vs simulación, inicio, auto-pausa)
app/globals.css                    (modificado solo si hace falta: estilo del canvas dentro de .crt-screen)
```

`lib/games.ts` y `app/games/[id]/play/page.tsx` no cambian.

## Implementation plan

1. Consultar `node_modules/next/dist/docs/` para confirmar en Next 16.4: `next/dynamic` con `ssr: false` (solo se permite desde Client Components) y cómo afecta `cacheComponents` (Activity) a los efectos al salir de una ruta y volver. `npm run build` pasa antes de empezar.
2. Crear `lib/asteroids/constants.ts` y `lib/asteroids/entities.ts`. Portar las clases de `game.js` a TypeScript sin cambiar ningún valor de jugabilidad. `draw` recibe `ctx` y usa `COLORS` con glow. `Ship.update` recibe el mapa de teclas en lugar de leer un global. `npm run lint` pasa.
3. Crear `lib/asteroids/engine.ts` con `createAsteroidsGame`: estado encapsulado, loop con `requestAnimationFrame`, fases (`ready` incluida), input con las reglas de `preventDefault` y de `input`/`textarea`, callbacks, `setPaused`, `reset` y `destroy`. Eliminar el HUD del canvas (excepto el indicador `3x`), el overlay `GAME OVER` y el reinicio con ESPACIO. `npm run build` pasa (todavía no se usa en ninguna página).
4. Crear `components/games/types.ts`, `components/games/AsteroidsGame.tsx` y `components/games/registry.ts`. `AsteroidsGame` renderiza un `<canvas>` de 800×600 lógicos, escalado al 100% de `.crt-screen`, con el buffer multiplicado por `devicePixelRatio` (máx. 2). Crea el motor en un `useEffect`, lo destruye en el cleanup (es seguro con el doble montaje de Strict Mode), sincroniza `paused` con `setPaused` y llama a `reset()` cuando cambia `runId`. `npm run build` pasa.
5. Modificar `components/GamePlayer.tsx`. Si `PLAYABLE_GAMES[game.id]` existe:
   - no corre la simulación;
   - el HUD muestra los stats del motor;
   - el CRT muestra el juego en lugar de `.game-arena`;
   - la pantalla de inicio se ve hasta `onStart`;
   - `paused` que se pasa al juego es `paused || over`;
   - `FIN` abre el modal;
   - `onGameOver` abre el modal con la puntuación final;
   - `JUGAR DE NUEVO` incrementa `runId` y reinicia el estado;
   - `onPauseToggle` alterna PAUSA (solo si el modal está cerrado);
   - `visibilitychange`/`blur` activan PAUSA;
   - el estado se reinicia al montar.
     Sin entrada en el registro, el comportamiento es exactamente el de hoy.
6. Verificar en el navegador todos los criterios de aceptación en `/games/rocas/play` y en un juego simulado (p. ej. `/games/caida/play`). `npm run lint` y `npm run build` pasan.

## Acceptance criteria

- [ ] `npm run build` termina sin errores.
- [ ] `npm run lint` termina sin errores.
- [ ] `/games/rocas/play` muestra el canvas dentro del CRT con la pantalla de inicio y `PULSA ESPACIO PARA EMPEZAR`. Los asteroides están quietos y la puntuación está en 0.
- [ ] Al pulsar ESPACIO desaparece la pantalla de inicio y los asteroides empiezan a moverse.
- [ ] Las flechas rotan y propulsan la nave. ESPACIO dispara. Ninguna de esas teclas hace scroll en la página.
- [ ] Destruir un asteroide grande suma 20 en el HUD React, uno mediano 50 y uno pequeño 100. El grande se divide en 2 medianos y el mediano en 2 pequeños.
- [ ] Al chocar con un asteroide, `Vidas` baja de 3 a 2 corazones y la nave reaparece en el centro parpadeando.
- [ ] Al destruir todos los asteroides, `Nivel` pasa a `02` y aparecen 5 asteroides grandes.
- [ ] Al recoger el power-up aparece `3x` con cuenta regresiva en el canvas, y cada disparo lanza 3 balas.
- [ ] El canvas no dibuja `SCORE`, `NIVEL`, vidas ni `GAME OVER`.
- [ ] `PAUSA`, `P` y `Escape` congelan el juego y muestran `EN PAUSA`. `REANUDAR`, `P` y `Escape` lo reanudan sin que la nave dé un salto.
- [ ] Cambiar de pestaña y volver deja el juego en `EN PAUSA`.
- [ ] `FIN` congela el juego y abre el modal con la puntuación actual.
- [ ] Al perder la tercera vida se abre el modal `FIN DEL JUEGO` con la puntuación final. Pulsar ESPACIO no reinicia la partida.
- [ ] En el modal se pueden escribir iniciales con espacios. Las teclas no mueven la nave ni se disparan balas.
- [ ] `JUGAR DE NUEVO` vuelve a la pantalla de inicio con puntuación 0, 3 vidas y nivel `01`.
- [ ] Navegar de `/games/rocas/play` a `/games` y volver muestra una partida nueva en la pantalla de inicio. Antes de volver, las teclas no generan errores en la consola.
- [ ] El juego se ve nítido y con proporción 4:3 en 1440 px y 375 px de ancho, y la jugabilidad es la misma en ambos tamaños.
- [ ] Con la emulación táctil de DevTools, la pantalla de inicio muestra `ESTE JUEGO REQUIERE TECLADO`.
- [ ] `/games/caida/play` se comporta igual que antes: la puntuación sube sola, sin pantalla de inicio ni canvas.
- [ ] Recargar `/games/rocas/play` no genera warnings de hidratación en la consola.
- [ ] `references/started-games/02-asteroids/` no tiene cambios en `git diff`.

## Decisions

- **Yes:** conectar el juego a la entrada `rocas` existente. Ya tiene cover, textos y categoría SHOOTER. Fue la elección del usuario.
- **No:** crear una entrada nueva `asteroides`. Habría dos juegos de asteroides en el catálogo.
- **No:** editar los textos de ROCAS en esta spec. El usuario prefirió mantenerlos. La mención a OVNIs queda pendiente.
- **Yes:** portar a TypeScript con un motor encapsulado y `destroy()`. Permite limpiar el loop y los listeners al navegar y comunicarse con el HUD React.
- **No:** cargar `game.js` con `<Script>` desde `public/`. Sus globals y listeners seguirían activos al salir de la página, y no puede hablar con el Reproductor.
- **Yes:** usar `lib/asteroids/` en lugar de `lib/games/asteroids/`. Ya existe `lib/games.ts`, y una carpeta `lib/games/` haría ambiguo el import `@/lib/games`.
- **Yes:** el HUD React es la única fuente visible de puntuación, vidas y nivel. Evita duplicar el HUD y reutiliza el diseño de SPEC 01.
- **Yes:** mantener en el canvas solo el indicador `3x`. Es información del momento que el HUD React no tiene.
- **No:** ambos HUDs, o un canvas autónomo con su propio GAME OVER. Duplicaría la información o dejaría sin uso el modal del Reproductor.
- **Yes:** reemplazar el reinicio con ESPACIO por `JUGAR DE NUEVO`. ESPACIO también dispara, y un reinicio accidental borraría la puntuación del modal.
- **Yes:** pantalla de inicio antes de jugar. Evita perder una vida mientras carga la página o antes de que el jugador esté listo.
- **Yes:** pausa automática con `visibilitychange` y `blur`. El tope de `dt` evita saltos, pero no marcaba la pausa. Así el estado queda claro.
- **Yes:** lógica fija de 800×600 escalada por CSS. La dificultad y la física son iguales en cualquier pantalla, y `.crt-screen` ya es 4:3.
- **No:** un mundo adaptado al tamaño del contenedor. En pantallas chicas habría menos espacio y más dificultad.
- **Yes:** paleta neón del Vault con glow. Encaja con la estética de la plataforma. Los valores de jugabilidad no cambian.
- **Yes:** solo teclado, con aviso en dispositivos táctiles. Los controles táctiles son un diseño aparte.
- **Yes:** registro `id → componente` con `next/dynamic` y `ssr: false`. El canvas no se renderiza en el servidor, y los próximos juegos se agregan sin tocar `Game` ni `GamePlayer`.
- **No:** agregar un campo `playable` a `Game`. Mezcla datos del catálogo con la carga de código y obliga a un `switch` en `GamePlayer`.
- **Yes:** no persistir nada. Guardar puntuaciones necesita tablas, RLS y probablemente auth, y eso va en su propia spec.
- **Yes:** colores como literales en `constants.ts`. Leer variables CSS desde el canvas agrega dependencia del DOM al motor a cambio de poco.

## Risks

| Risk                                                                                                                     | Mitigation                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Strict Mode monta, desmonta y vuelve a montar el efecto en desarrollo. Pueden quedar dos loops o listeners duplicados    | `destroy()` es idempotente y cancela el `requestAnimationFrame` pendiente. Cada montaje crea un motor nuevo.                                              |
| Con `cacheComponents`, Activity puede conservar el estado de `GamePlayer` al salir y volver, mientras el motor se recrea | `GamePlayer` reinicia su estado al montar el juego real. El paso 1 confirma el comportamiento en la documentación.                                        |
| Los listeners en `window` capturan teclas fuera del juego (modal, otros inputs)                                          | Se ignoran los eventos de `input`, `textarea` y `contenteditable`. En `gameover` y en pausa, ESPACIO no hace nada.                                        |
| `shadowBlur` en todos los trazos baja los FPS en equipos lentos                                                          | El glow se aplica con un radio bajo y solo a la nave, los asteroides y el power-up, no a las partículas. Si cae el rendimiento, se reduce o se desactiva. |
| `next/dynamic` con `ssr: false` falla si se importa desde un Server Component                                            | `registry.ts` lleva `"use client"` y solo lo importa `GamePlayer`, que ya es Client Component.                                                            |
| Una tecla queda "pegada" si se suelta con la ventana sin foco                                                            | Al recibir `blur`, el motor vacía el mapa de teclas.                                                                                                      |

## What is **not** in this spec

- Guardar puntuaciones, leaderboard real y Salón de la Fama real.
- Controles táctiles.
- Nuevos textos para ROCAS en el catálogo.
- OVNIs, hiperespacio, sonido y música.
- Port de Tetris y Arkanoid.
- Pantalla de inicio y pausa automática para los juegos simulados.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
