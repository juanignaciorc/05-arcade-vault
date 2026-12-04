# Contrato de integración de un juego real

Así se conecta un juego al Reproductor. Se basa en lo que SPEC 05 implementó para ROCAS. Antes de escribir código, verifica en el repo que los archivos siguen así: si una spec posterior cambió el contrato, manda el código.

## Índice

1. Piezas y archivos
2. El motor (`lib/<juego>/`)
3. El componente puente (`components/games/<Juego>Game.tsx`)
4. El registro
5. Qué hace `GamePlayer` por ti
6. Port desde `references/started-games/`: qué se quita y qué se conserva
7. Canvas, tamaño y nitidez
8. Paleta
9. Assets y sonido
10. Checklist de verificación en el navegador

---

## 1. Piezas y archivos

```
lib/<juego>/constants.ts        tamaño lógico, valores de jugabilidad, COLORS
lib/<juego>/entities.ts         clases/funciones puras del juego (si las hay)
lib/<juego>/engine.ts           create<Juego>Game(canvas, callbacks) → { setPaused, reset, destroy }
components/games/<Juego>Game.tsx  "use client": canvas + ciclo de vida del motor
components/games/registry.ts    entrada <id> con next/dynamic y ssr:false
public/games/<id>/…             assets, solo si el juego los usa
```

Usa `lib/<juego>/`, no `lib/games/<juego>/`: existe `lib/games.ts` y una carpeta `lib/games/` haría ambiguo el import `@/lib/games` (decisión de SPEC 05). Nombra la carpeta por el juego original (`lib/tetris/`, `lib/arkanoid/`) o por el id del catálogo, y sé consistente con la spec.

## 2. El motor

Mismo patrón que `lib/asteroids/engine.ts`:

```ts
export type <Juego>Phase = "ready" | "playing" | … | "gameover";

export interface <Juego>Callbacks {
  onStats(stats: PlayableStats): void; // solo cuando cambia algún valor
  onStart(): void;                     // ready → playing (tecla de inicio)
  onGameOver(finalScore: number): void; // una sola vez
  onPauseToggle(): void;               // P / Escape
}

export interface <Juego>Game {
  setPaused(paused: boolean): void; // congela update(); el último frame sigue dibujado
  reset(): void;                    // partida nueva en fase "ready"
  destroy(): void;                  // cancela rAF y quita todos los listeners; idempotente
}

export function create<Juego>Game(canvas: HTMLCanvasElement, callbacks: <Juego>Callbacks): <Juego>Game;
```

Reglas:

- **Sin estado global.** Todo vive dentro de `create<Juego>Game`. Las constantes de módulo están bien, pero el estado mutable no.
- **Fase `ready`.** Al crear el motor y tras `reset()`, la escena se dibuja quieta. La tecla de inicio llama a `onStart()` y pasa a `playing`. Así no se pierde una vida mientras carga la página.
- **Pausa externa.** `P`/`Escape` no pausan solas: llaman a `onPauseToggle()` (sin `e.repeat`). Quien pausa es `GamePlayer` vía `setPaused`. Al reanudar, `lastTime = null` para que el primer frame tenga `dt = 0`. `setPaused` y `reset` vacían el mapa de teclas.
- **`dt` con tope** (ROCAS usa 50 ms). Si el original mide en ms (tetris: `dropAccum` contra `dropInterval`), conserva su unidad, pero el tope sigue aplicando.
- **Game over.** Al pasar a `gameover`, `onGameOver(score)` se llama una sola vez (flag `gameOverSent`). Después el motor ignora la entrada de juego.
- **Stats.** `emitStats()` compara con el último valor enviado y solo llama a `onStats` si algo cambió. Tras `reset()`, `lastStats = null` y se emite de nuevo.
- **Input:**
  - `keydown`/`keyup` en `window`, registrados en `create…` y quitados en `destroy()`. `blur` vacía el mapa de teclas.
  - Ignorar eventos cuyo `target` sea `INPUT`, `TEXTAREA` o `isContentEditable` (las iniciales del modal).
  - Ignorar eventos con `ctrlKey`/`metaKey`/`altKey`, para no romper los atajos del navegador.
  - Con el motor pausado o en `gameover`, las teclas de juego no hacen nada y conservan su acción por defecto (ESPACIO activa el botón enfocado del modal).
  - `preventDefault()` solo para las teclas de juego que hacen scroll (flechas, ESPACIO) y solo cuando el motor las consume.
  - Usa `e.code` (`"Space"`, `"ArrowLeft"`, `"KeyP"`), como ROCAS, no `e.key`.
  - Patrón `keys` (mantenida) + `justPressed` (flanco) cuando el juego distingue mantener de pulsar. Tetris, por ejemplo, rota con un toque y hace soft drop manteniendo.
- **Loop:** `requestAnimationFrame` y `if (destroyed) return` al inicio. En pausa no hay `update`, y solo se redibuja si `needsDraw` (tras `reset`).
- **Dibujo:** `ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0)` al principio de cada `draw()` y luego coordenadas lógicas.

## 3. El componente puente

Copia la estructura de `components/games/AsteroidsGame.tsx` y cambia solo el motor y el `aria-label`:

- `callbacksRef` actualizado en cada render: el motor nunca guarda closures viejas.
- `useEffect(() => { crear motor; return () => engine.destroy(); }, [])`. Es seguro con el doble montaje de Strict Mode porque cada montaje crea su propio motor.
- `useEffect` sobre `paused` → `engine.setPaused(paused)`. `pausedRef` aplica el valor inicial.
- `useEffect` sobre `runId` → `engine.reset()` cuando cambia (no en el primer render).
- Buffer del canvas: `W * dpr` × `H * dpr`, con `dpr = min(devicePixelRatio, 2)`. Estilo `position:absolute; inset:0; width/height:100%`.

## 4. El registro

`components/games/registry.ts` lleva `"use client"` (porque `ssr: false` solo se permite desde Client Components) y solo lo importa `GamePlayer`. Agrega la entrada con el **id del catálogo**, no con el nombre de la carpeta de referencia (en TETRIS coinciden: id `tetris`, carpeta `lib/tetris/`, componente `TetrisGame`):

```ts
tetris: dynamic(() => import("./TetrisGame"), { ssr: false }),
```

Si el registro ya lleva metadatos (ver `generalization.md`), completa `controls` y `startKey` con los textos que aprobó la spec.

## 5. Qué hace `GamePlayer` por ti (no lo dupliques)

- HUD: Jugador, Puntuación, Vidas, Nivel; botones PAUSA/REANUDAR, FIN y SALIR.
- Pantalla de inicio sobre el CRT hasta `onStart`, con el aviso táctil.
- Overlay `EN PAUSA`; pausa automática con `visibilitychange`/`blur` mientras hay partida.
- `paused` que recibe el juego = `paused || over`.
- `FIN` y `onGameOver` abren el modal `FIN DEL JUEGO` con la puntuación.
- Guardado: input de 3 iniciales `A-Z0-9`, `GUARDAR PUNTUACIÓN` → `saveScore`, estados `GUARDANDO…`, error con reintento y `▸ PUNTUACIÓN GUARDADA_`. Solo se muestra si `PLAYABLE_GAMES[id] && game.acceptsScores`. Si no, muestra `MODO DEMO · ESTA PUNTUACIÓN NO SE GUARDA`.
- `JUGAR DE NUEVO` incrementa `runId` y reinicia el estado.
- Reinicio del estado al ocultarse la ruta (Activity), para que el HUD coincida con el motor nuevo.

Por eso el juego no necesita su propio menú, overlay de pausa, game over, input de nombre ni almacenamiento de récords. Si el original guarda un high score en `localStorage`, se elimina: el récord es el leaderboard.

## 6. Port desde `references/started-games/`

| Del original                                                         | Qué hacer                                                                                                  |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Física, reglas, puntuación, velocidades, niveles, colisiones         | Portar **sin cambiar valores**. La jugabilidad es la del original salvo que la spec diga otra cosa.         |
| HUD dibujado en canvas o en el DOM (`#score`, `#lines`, vidas)        | Eliminar. Va por `onStats` al HUD React.                                                                   |
| Overlays PAUSA / GAME OVER / "press to restart"                       | Eliminar. Los reemplazan el overlay `EN PAUSA` y el modal.                                                  |
| Reinicio con una tecla                                                | Eliminar. Solo `JUGAR DE NUEVO` (`reset()`).                                                                |
| Pausa propia con `P`                                                  | Pasa a `onPauseToggle()`.                                                                                   |
| Indicadores del momento sin lugar en el HUD (power-up activo, combo)  | Se pueden quedar en el canvas, discretos, como el `3x 4.2s` de ROCAS. Decídelo en la spec.                  |
| Paneles secundarios (pieza siguiente de tetris)                       | Dibujarlos dentro del mismo canvas lógico (p. ej. un lateral del área 4:3). Un único canvas por juego.      |
| `localStorage` high score                                             | Eliminar (lo reemplaza el leaderboard).                                                                    |
| Listeners en `window`/`document` sin limpiar, `setInterval`           | Encapsular y limpiar en `destroy()`. Preferir rAF + `dt` a `setInterval`.                                   |
| Carga de imágenes/sonidos por ruta relativa                           | Copiar a `public/games/<id>/` y cargar desde `/games/<id>/…` dentro del motor. Un asset que no carga no debe romper el loop. |

`references/started-games/` no se modifica nunca. Es material de referencia, y `git diff` sobre esa carpeta debe quedar vacío.

## 7. Canvas, tamaño y nitidez

`.crt-screen` es 4:3. ROCAS usa una lógica fija de 800×600, escalada por CSS. Si el área del original no es 4:3 (tetris: tablero de 300×600 más un preview), **no deformes el tablero**: elige un tamaño lógico 4:3 (p. ej. 800×600) y centra el tablero con un tamaño de celda entero, usando los laterales para el preview u otros paneles. Deja esta decisión en la spec. Física y dificultad iguales en cualquier tamaño de pantalla: el mundo no se adapta al contenedor.

## 8. Paleta

Colores como literales en `constants.ts`, copiados de `app/globals.css`. El canvas no lee variables CSS:

```ts
cyan    "#00f5ff"   magenta "#ff006e"   yellow "#f5ff00"
ink     "#e6e9ff"   background "#000"
```

Para `green` y otros tonos, lee el valor actual en `app/globals.css`. Glow con `shadowBlur` bajo, solo en los elementos principales (no en las partículas), y `shadowBlur = 0` al empezar cada frame. Si el juego conserva sprites, la paleta aplica a lo que no es sprite.

## 9. Assets y sonido

- Ruta: `public/games/<id>/…`. Respeta las licencias. Si el original no indica de dónde salen sus assets, pregunta antes de publicarlos.
- Imágenes: cárgalas en el motor (`new Image()`), y mientras no estén listas dibuja un fallback o la fase `ready`.
- Sonido: `new Audio(...)` o Web Audio, solo después de la primera tecla (política de autoplay), con volumen moderado y silenciado en pausa. Si la spec no lo pide, el sonido queda fuera de scope.

## 10. Checklist en el navegador

En `/games/<id>/play`:

- [ ] Pantalla de inicio con el título, los controles aprobados y la tecla de inicio; nada se mueve antes de pulsarla.
- [ ] Controles y puntuación como dice la spec; el HUD React refleja score/vidas/nivel; el canvas no dibuja HUD ni `GAME OVER`.
- [ ] Las teclas de juego no hacen scroll.
- [ ] `PAUSA`, `P` y `Escape` congelan y reanudan sin salto; cambiar de pestaña deja `EN PAUSA`.
- [ ] `FIN` y el fin natural abren el modal con la puntuación; la tecla de inicio no reinicia.
- [ ] En el modal se escriben iniciales sin mover el juego; guardar funciona y la puntuación aparece en `/games/<id>` y en el Salón de la Fama.
- [ ] `JUGAR DE NUEVO` vuelve al inicio con stats iniciales.
- [ ] Ir a `/games` y volver da una partida nueva, sin errores en consola; recargar no da warnings de hidratación.
- [ ] Nítido y 4:3 a 1440 px y 375 px; aviso de teclado con emulación táctil.

Regresión: `/games/rocas/play` sigue igual y un simulado (p. ej. uno que siga sin motor) sigue en modo demo.
