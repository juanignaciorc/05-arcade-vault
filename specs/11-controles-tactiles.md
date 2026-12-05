# SPEC 11 — Controles táctiles: jugar en el móvil

> **Status:** Implemented
> **Depends on:** SPEC 05, SPEC 07, SPEC 08, SPEC 09, SPEC 10
> **Date:** 2026-12-05
> **Objective:** Permitir jugar ROCAS, TETRIS, BLOCK BUSTER y SNAKE en dispositivos con pantalla táctil mediante un mando virtual en pantalla que envía acciones semánticas a cada motor.

## Por qué existe esta spec

Los cuatro motores reales solo escuchan `keydown`/`keyup` en `window` (BLOCK BUSTER además `mousemove` en el canvas). En un móvil no hay teclado: hoy `GamePlayer` detecta el puntero táctil con `(hover: none) and (pointer: coarse)` y solo muestra **ESTE JUEGO REQUIERE TECLADO**. El usuario quiere poder jugar desde el móvil.

El cambio es transversal (los 4 motores, sus puentes React, el registro, `GamePlayer` y CSS), pero el mecanismo es uno solo y compartido, así que se hace en una única spec para los cuatro juegos.

La clave del diseño es separar **qué hace el jugador** (acción: `left`, `fire`, `rotate`…) de **cómo lo hace** (tecla o botón táctil). Cada motor pasa a exponer `press(action)` / `release(action)`; el teclado se traduce a acciones dentro del motor y el mando táctil llama a las mismas funciones. El comportamiento con teclado no cambia.

## Scope

**In:**

- **Tipos y preferencia compartidos** en `lib/input.ts` (nuevo, sin dependencias de React):
  - `GameAction = "left" | "right" | "up" | "down" | "rotate" | "thrust" | "fire" | "drop" | "launch" | "start"`.
  - `GameInput = { press(action: GameAction): void; release(action: GameAction): void; releaseAll(): void }`.
  - Preferencia del mando: clave `av:touch-controls` en `localStorage`, valores `"on"` | `"off"`; ausente = automático. Funciones `readTouchPref(): "on" | "off" | "auto"`, `writeTouchPref(value: "on" | "off")`, `subscribeTouchPref(onChange)`. Mismo patrón que `lib/skins.ts`: `try/catch`, sin `window` → `"auto"`, valor inválido → `"auto"`, suscripción al evento `storage` + evento propio al escribir.
- **API de acciones en los 4 motores** (`lib/asteroids/engine.ts`, `lib/tetris/engine.ts`, `lib/block-buster/engine.ts`, `lib/snake/engine.ts`):
  - El objeto devuelto por `create<Game>Game` suma `press(action)`, `release(action)` y `releaseAll()` (cumple `GameInput`).
  - El `onKeyDown`/`onKeyUp` actual traduce `e.code` → `GameAction` con una tabla `KEY_ACTIONS` y llama a `press`/`release`. Se conservan tal cual: `isEditable`, ignorar Ctrl/Meta/Alt, `PAUSE_KEYS` (siguen siendo solo de teclado), `preventDefault` de flechas y ESPACIO, `e.repeat` donde hoy importa.
  - En pausa o en `gameover`, `press` no hace nada (igual que hoy con las teclas). Acciones que el juego no usa se ignoran sin error.
  - Fase `ready`: `press("start")` **y** la acción que hoy hace ESPACIO en ese juego inician la partida; el resto se ignora. Así el teclado se comporta idéntico y el táctil puede empezar con `start`.
  - `releaseAll()` suelta todo lo mantenido. Se llama en `blur` (lo que hoy hace `clearKeys`/`clearTurns`), en `setPaused(true)` y desde el mando cuando se oculta.
  - Estado mantenido indexado por **acción**, no por `e.code` (ROCAS: `keys`/`justPressed`; BLOCK BUSTER: `keys`).
- **Mapeo teclado → acción por juego** (sin cambios de comportamiento):

  | Juego        | Teclas → acción                                                                                         | Semántica                                                                                                        |
  | ------------ | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
  | ROCAS        | `ArrowLeft`→`left`, `ArrowRight`→`right`, `ArrowUp`→`thrust`, `Space`→`fire`                            | Mantenidas (`left`/`right`/`thrust`); `fire` por flanco (`justPressed`), como hoy.                               |
  | TETRIS       | `ArrowLeft`→`left`, `ArrowRight`→`right`, `ArrowDown`→`down`, `ArrowUp`/`KeyX`→`rotate`, `Space`→`drop` | Impulso: cada `press` mueve/rota una vez. La auto-repetición de teclado sigue viniendo del sistema (`e.repeat`). |
  | BLOCK BUSTER | `ArrowLeft`→`left`, `ArrowRight`→`right`, `Space`→`launch`                                              | `left`/`right` mantenidas; `launch` inicia en `ready`.                                                           |
  | SNAKE        | flechas y WASD → `up`/`down`/`left`/`right`, `Space`→`start`                                            | Impulso: cada `press` encola un giro (`queueTurn`) con las reglas actuales.                                      |

- **BLOCK BUSTER, arrastre:** `mousemove` se reemplaza por `pointermove` + `pointerdown` en el canvas (ratón, táctil y lápiz). Con el dedo apoyado y moviéndose, la paleta sigue al dedo con la misma fórmula de hoy. El canvas de BLOCK BUSTER lleva `touch-action: none` para que arrastrar no desplace la página. El ratón se comporta igual que antes.
- **Contrato de juegos** (`components/games/types.ts`):
  - `PlayableGameProps.inputRef?: RefObject<GameInput | null>`. El puente lo rellena con el motor al montarlo (`{ press, release, releaseAll }` delegando en el motor) y lo pone a `null` en el cleanup.
  - `TouchButton = { action: GameAction; label: string; ariaLabel: string; repeat?: boolean }`.
  - `PlayableGameEntry.touch?: { left: TouchButton[]; right: TouchButton[] }` — botones del grupo izquierdo (dirección) y derecho (acciones). Sin `touch`, el juego no ofrece mando.
- **Puentes React** (`AsteroidsGame.tsx`, `TetrisGame.tsx`, `BlockBusterGame.tsx`, `SnakeGame.tsx`): rellenan `inputRef` en el mismo efecto que crea el motor. Siguen siendo seguros con el doble montaje de Strict Mode.
- **Registro** (`components/games/registry.ts`), botones por juego (mapeo aprobado por el usuario):

  | Juego        | Grupo izquierdo                                                   | Grupo derecho                        | Notas                                                      |
  | ------------ | ----------------------------------------------------------------- | ------------------------------------ | ---------------------------------------------------------- |
  | ROCAS        | `◀` (`left`), `▶` (`right`)                                       | `▲` (`thrust`), `FUEGO` (`fire`)     | Multitoque: rotar + propulsar + disparar a la vez.         |
  | TETRIS       | `◀` (`left`, repeat), `▶` (`right`, repeat), `▼` (`down`, repeat) | `ROTAR` (`rotate`), `CAÍDA` (`drop`) |                                                            |
  | BLOCK BUSTER | `◀` (`left`), `▶` (`right`)                                       | `LANZAR` (`launch`)                  | Además, arrastrar el dedo sobre el canvas mueve la paleta. |
  | SNAKE        | cruceta `▲` `◀` `▼` `▶` (`up`/`left`/`down`/`right`)              | —                                    | Sin botones de acción.                                     |

  `ariaLabel` en español (`Rotar a la izquierda`, `Disparar`, `Caída rápida`…).

- **Componente `components/TouchPad.tsx`** (nuevo, diseñado con `/frontend-design`, estética del Vault):
  - Recibe `layout` (`entry.touch`) e `inputRef`. Dibuja el grupo izquierdo y el derecho; SNAKE dibuja su grupo izquierdo como cruceta en cruz.
  - Cada botón usa **Pointer Events**: `pointerdown` → `setPointerCapture` + `press`; `pointerup`, `pointercancel` y `lostpointercapture` → `release`. Varios dedos a la vez funcionan (cada botón sigue su propio `pointerId`).
  - Botones con `repeat: true`: tras `press`, repiten `press` a los **170 ms** y luego cada **50 ms** mientras se mantengan; se cancela al soltar.
  - Estado pulsado visible (no solo por color: también desplazamiento/borde). Área táctil mínima **56 × 56 px**, separación ≥ 8 px.
  - `touch-action: none`, `user-select: none`, `-webkit-user-select: none`, `-webkit-touch-callout: none` y `contextmenu` prevenido en todo el mando: mantener pulsado no hace zoom, ni scroll, ni selecciona texto, ni abre menús.
  - Botones `type="button"`, `tabIndex={-1}` (el teclado ya tiene sus teclas), con `aria-label`. El contenedor tiene `aria-label="Mando táctil"`.
  - Al desmontarse u ocultarse llama a `inputRef.current?.releaseAll()` y cancela temporizadores de repetición.
- **`components/GamePlayer.tsx`:**
  - **Visibilidad del mando:** `showPad = entry?.touch && (pref === "on" || (pref === "auto" && isTouch))`, con `pref` leído vía `useSyncExternalStore` (snapshot de servidor `"auto"`) e `isTouch` con la query actual. Solo juegos reales; nunca en simulados.
  - **Botón `MANDO`** en `hud-actions` (solo juegos reales con `touch`): alterna mostrar/ocultar y guarda `"on"`/`"off"` con `writeTouchPref`. Muestra `aria-pressed` según `showPad`. Al hacer clic pierde el foco (`blur()`).
  - **Inicio:** si `showPad`, la pantalla de inicio dice `TOCA LA PANTALLA PARA EMPEZAR` en lugar de `PULSA {startKey} PARA EMPEZAR`. Tocar/hacer clic en el overlay de inicio llama `press("start")` + `release("start")` (también con ratón). Los clics dentro del selector de skins no inician la partida (`stopPropagation`).
  - Se elimina el aviso `ESTE JUEGO REQUIERE TECLADO`.
  - **Pausa:** sin cambios (botón `PAUSA` del HUD y autopausa por `visibilitychange`/`blur`). Al pausar o abrir el modal de fin, `inputRef.current?.releaseAll()`.
  - El mando se renderiza fuera de `.crt-screen` y **no** se muestra con el modal de fin abierto.
  - Input de iniciales: suma `autoCapitalize="characters"` e `inputMode="text"` para el teclado del móvil.
  - `.crt-screen` suma `touch-action: manipulation` (sin zoom por doble toque sobre el CRT).
- **Layout responsive** (`app/globals.css`, clases nuevas con prefijo `touch-pad`):
  - **Vertical:** CRT arriba, mando debajo, grupo izquierdo a la izquierda y derecho a la derecha.
  - **Horizontal** (`(orientation: landscape) and (max-height: 520px)`): el CRT en el centro y los grupos a sus lados, pegados a los bordes.
  - No se fuerza ni bloquea la orientación.

**Out of scope (para specs futuras):**

- Gestos (swipe, tocar para disparar).
- Vibración (`navigator.vibrate`).
- Pantalla completa (Fullscreen API) y bloqueo de orientación.
- Mandos físicos (Gamepad API).
- Personalizar posición, tamaño u opacidad de los botones; modo zurdo.
- Controles táctiles para los juegos simulados.
- PWA / instalación.
- Tests automatizados.

## Data model

No hay cambios en Supabase. Estructuras nuevas en el cliente:

```ts
// lib/input.ts
export type GameAction =
  | "left"
  | "right"
  | "up"
  | "down"
  | "rotate"
  | "thrust"
  | "fire"
  | "drop"
  | "launch"
  | "start";

export interface GameInput {
  press(action: GameAction): void;
  release(action: GameAction): void;
  /** Releases every held action (blur, pause, pad hidden). */
  releaseAll(): void;
}

export type TouchPref = "on" | "off" | "auto";
export const TOUCH_PREF_KEY = "av:touch-controls";
export function readTouchPref(): TouchPref;
export function writeTouchPref(value: "on" | "off"): void;
export function subscribeTouchPref(onChange: () => void): () => void;
```

```ts
// components/games/types.ts (additions)
export interface PlayableGameProps {
  // …existing props
  /** Filled by the bridge with the engine's input API while mounted. */
  inputRef?: RefObject<GameInput | null>;
}

export interface TouchButton {
  action: GameAction;
  label: string; // "◀", "FUEGO"
  ariaLabel: string; // "Rotar a la izquierda"
  /** Auto-repeat press while held: 170 ms delay, then every 50 ms. */
  repeat?: boolean;
}

export interface TouchLayout {
  left: TouchButton[]; // direction cluster
  right: TouchButton[]; // action cluster (may be empty)
}

export interface PlayableGameEntry {
  // …existing fields
  /** On-screen controls. Absent → no pad. */
  touch?: TouchLayout;
}
```

```ts
// each engine's returned object (example: SNAKE)
export interface SnakeGame extends GameInput {
  setPaused(paused: boolean): void;
  reset(): void;
  destroy(): void;
}
```

`localStorage`: `av:touch-controls` = `"on"` | `"off"`.

## Estructura de archivos

```
lib/input.ts                         (nuevo) acciones, GameInput, preferencia del mando
lib/asteroids/engine.ts              press/release/releaseAll; teclado → acciones
lib/tetris/engine.ts                 ídem
lib/block-buster/engine.ts           ídem + pointermove/pointerdown en el canvas
lib/snake/engine.ts                  ídem
components/games/types.ts            inputRef, TouchButton, TouchLayout, entry.touch
components/games/registry.ts         touch por juego
components/games/*Game.tsx (×4)      rellenan inputRef
components/TouchPad.tsx              (nuevo) mando virtual
components/GamePlayer.tsx            visibilidad, botón MANDO, inicio por toque, releaseAll
app/globals.css                      estilos touch-pad, layout vertical/horizontal, touch-action
```

## Implementation plan

1. `npm run build` pasa antes de empezar. Consultar `node_modules/next/dist/docs/` solo si algo difiere de SPEC 05–10.
2. Crear `lib/input.ts` y ampliar `components/games/types.ts` (`inputRef`, `TouchButton`, `TouchLayout`, `touch`). `npx tsc --noEmit` y `npm run lint` pasan.
3. SNAKE: `press`/`release`/`releaseAll` en el motor, teclado vía `KEY_ACTIONS`, `SnakeGame.tsx` rellena `inputRef`. Con teclado juega igual que antes.
4. TETRIS: ídem. Con teclado juega igual que antes (incluida la auto-repetición del sistema).
5. ROCAS: ídem, con estado mantenido por acción. Con teclado juega igual que antes.
6. BLOCK BUSTER: ídem + `pointermove`/`pointerdown` y `touch-action: none` en el canvas. Con teclado y ratón juega igual que antes. `npm run build` pasa.
7. Añadir `touch` a las 4 entradas del registro con la tabla de esta spec.
8. Diseñar `components/TouchPad.tsx` y sus estilos con `/frontend-design` (vertical y horizontal).
9. Integrar en `GamePlayer`: visibilidad (`auto`/`on`/`off`), botón `MANDO`, inicio por toque, nuevo texto, quitar el aviso de teclado, `releaseAll` al pausar/fin, atributos del input de iniciales, `touch-action: manipulation` en `.crt-screen`. `npm run build` y `npm run lint` pasan.
10. Verificar los criterios de aceptación con Playwright en emulación móvil (`hasTouch`, `isMobile`) a **390 × 844** y **844 × 390**, y en escritorio a 1280 × 800. Capturas en `.playwright/screenshots/touch/`.

## Acceptance criteria

- [x] `npm run lint` y `npm run build` pasan.
- [x] En emulación móvil (390 × 844, táctil), en `/games/<id>/play` de los 4 juegos el mando aparece sin tocar nada y **ESTE JUEGO REQUIERE TECLADO** ya no existe en el código.
- [x] En escritorio (1280 × 800, ratón) el mando no aparece por defecto; el botón `MANDO` lo muestra, y tras recargar sigue visible (`av:touch-controls = "on"`). Pulsarlo otra vez lo oculta y guarda `"off"`.
- [x] En móvil, `MANDO` oculta el mando y la preferencia `"off"` sobrevive a la recarga.
- [x] El botón `MANDO` no aparece en juegos simulados (p. ej. `/games/gloton/play`), y tampoco el mando.
- [x] Con el mando visible, la pantalla de inicio dice `TOCA LA PANTALLA PARA EMPEZAR`; tocar el CRT empieza la partida en los 4 juegos. Tocar una opción del selector de skins cambia la skin y **no** empieza la partida.
- [x] ROCAS en táctil: `◀`/`▶` rotan mientras se mantienen, `▲` propulsa, `FUEGO` dispara una bala por toque, y mantener `▶` + `▲` mientras se toca `FUEGO` hace las tres cosas a la vez.
- [x] TETRIS en táctil: un toque en `◀`/`▶`/`▼` mueve una celda; mantenerlo repite (primer repetido a ~170 ms); `ROTAR` rota y `CAÍDA` hace caída rápida.
- [x] BLOCK BUSTER en táctil: `◀`/`▶` mueven la paleta mientras se mantienen, `LANZAR` inicia, y arrastrar el dedo sobre el canvas mueve la paleta sin desplazar la página.
- [x] SNAKE en táctil: la cruceta gira la serpiente con las mismas reglas que el teclado (no se puede invertir 180°).
- [x] Mantener pulsado cualquier botón del mando 1 s no hace zoom, no desplaza la página, no selecciona texto y no abre menú contextual.
- [x] Soltar un botón fuera de su área (deslizar el dedo fuera) libera la acción: la nave deja de rotar / la paleta se detiene.
- [x] Al pulsar `PAUSA` con un botón mantenido, al reanudar nada sigue "pegado" (`releaseAll`).
- [x] Con teclado, los 4 juegos se comportan igual que antes de la spec (mover, rotar, disparar, caída, giros, ESPACIO para empezar, `P`/`Escape` para pausar).
- [x] BLOCK BUSTER con ratón mueve la paleta igual que antes.
- [x] Vertical 390 × 844: sin scroll horizontal; CRT y mando completos caben juntos en la ventana una vez desplazado hasta el CRT.
- [x] Horizontal 844 × 390: los grupos del mando quedan a los lados del CRT, sin scroll horizontal y sin tapar el CRT.
- [x] Todo botón del mando mide ≥ 56 × 56 px y tiene `aria-label` en español.
- [x] El mando no aparece con el modal de FIN abierto; el input de iniciales abre el teclado del móvil en mayúsculas.
- [x] Sin errores en la consola; sin warnings de hidratación al cargar en móvil y en escritorio.
- [x] Salir de la ruta (Activity) y volver: el mando sigue funcionando con el motor nuevo (el `inputRef` apunta al motor vivo).

## Decisions

- **Yes:** los 4 juegos reales en una sola spec. Decisión del usuario: el mecanismo es compartido y el cambio por motor es pequeño.
- **Yes:** botones en pantalla (no gestos). Decisión del usuario: consistentes entre juegos y fáciles de descubrir. Única excepción: arrastrar en BLOCK BUSTER, que es el control natural de una paleta.
- **Yes:** API de acciones semánticas en cada motor (`press`/`release`/`releaseAll`), con el teclado pasando por ella. Decisión del usuario.
- **No:** despachar `KeyboardEvent` sintéticos: frágil con `e.repeat`, `preventDefault` y acopla el táctil a teclas.
- **Yes:** la auto-repetición de TETRIS vive en el mando (`repeat: true`), no en el motor: el teclado sigue usando la repetición del sistema y el motor queda simple (impulsos).
- **Yes:** un único tipo `GameAction` compartido; cada motor ignora las acciones que no usa. Evita genéricos en el registro.
- **Yes:** vertical y horizontal, sin forzar orientación. Decisión del usuario.
- **Yes:** visibilidad automática por puntero táctil + botón `MANDO` persistido en `localStorage` (`av:touch-controls`). Decisión del usuario: cubre tablets con teclado y portátiles táctiles.
- **Yes:** empezar tocando el CRT; pausa con el botón `PAUSA` existente. Decisión del usuario: no se añade START/PAUSA al mando.
- **Yes:** bloquear zoom, scroll, selección y menú contextual en el mando. Decisión del usuario.
- **No:** vibración y pantalla completa (descartados por el usuario en esta spec).
- **Yes:** `PAUSE_KEYS` quedan solo en el teclado; no hay acción `pause`. La pausa táctil es el botón del HUD.
- **Yes:** Pointer Events con `setPointerCapture` en lugar de Touch Events: un solo modelo para dedo, ratón y lápiz, y multitoque por `pointerId`.

## Risks

| Risk                                                                                         | Mitigation                                                                                                      |
| -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Refactor del teclado cambia sin querer el comportamiento en escritorio                       | Tabla `KEY_ACTIONS` 1:1 con los `e.code` actuales; un paso por juego verificando con teclado antes de seguir.   |
| Acción "pegada" si el `pointerup` se pierde (gesto del sistema, notificación, cambio de app) | `pointercancel` + `lostpointercapture` liberan; `releaseAll` en `blur`, pausa y al ocultar el mando.            |
| iOS Safari: lupa / menú al mantener pulsado, zoom por doble toque                            | `-webkit-touch-callout: none`, `user-select: none`, `touch-action: none` en el mando, `manipulation` en el CRT. |
| En horizontal la barra del navegador reduce el alto y el CRT no cabe con el mando            | El CRT se dimensiona por alto en ese media query; criterio a 844 × 390.                                         |
| `inputRef` apunta a un motor destruido tras Strict Mode o Activity                           | El puente asigna en el mismo efecto que crea el motor y pone `null` en el cleanup.                              |
| Hydration mismatch al leer la preferencia o la media query                                   | `useSyncExternalStore` con snapshot de servidor `"auto"` / `false`, como `isTouch` y la skin.                   |
| Teclado y mando a la vez en dispositivos híbridos: soltar uno libera la acción del otro      | Aceptado: caso raro y sin consecuencias graves (la acción se vuelve a pulsar).                                  |
| Botón `MANDO` en `"off"` en un móvil deja el juego injugable                                 | El botón sigue visible en el HUD para volver a activarlo.                                                       |

## What is **not** in this spec

- Gestos (swipe) y tocar el canvas para disparar.
- Vibración, pantalla completa, bloqueo de orientación.
- Gamepad API.
- Personalizar el mando.
- Controles para juegos simulados.
- Tests automatizados.
