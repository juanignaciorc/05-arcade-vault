# SPEC 17 — Skins de TETRIS, BLOCK BUSTER y SNAKE: CLÁSICO, NEÓN y RETRO

> **Status:** Approved
> **Depends on:** SPEC 10, SPEC 07, SPEC 08, SPEC 09
> **Date:** 2026-12-05
> **Objective:** Dar a TETRIS, BLOCK BUSTER y SNAKE sus tres skins (`classic`, `neon`, `retro`) con el contrato de SPEC 10 sin cambios, sacando de sus motores todos los colores, alfas y glows hardcodeados, con `classic` idéntica a la paleta actual y `neon`/`retro` medidas contra los mínimos de contraste.

## Por qué existe esta spec

SPEC 10 creó el sistema de skins (`lib/skins.ts`, selector `SkinPicker` en `GamePlayer`, persistencia `av:skin:<gameId>`) y lo estrenó en ROCAS. Dejó fuera a TETRIS, BLOCK BUSTER y SNAKE para "una spec siguiente que reutiliza este contrato". Desde entonces RANARIA, INVASORES, DUELO PIXEL y GLOTÓN nacieron con skins, así que estos tres son los únicos juegos jugables sin `lib/<game>/skins.ts`. Incumplen la regla del usuario de que todo juego jugable tenga al menos tres skins.

Los tres motores pintan hoy desde un `COLORS` fijo en `constants.ts`. Además tienen literales de color y números de estilo dentro de `engine.ts`: brillos `rgba(…)`, el alfa del fantasma de TETRIS, el degradado de la cola y la grilla de SNAKE, y los radios de glow. Para que una skin controle todo lo que se ve, esos valores pasan a la skin. En `classic` conservan el valor actual, así que un jugador que nunca toca el selector no nota ningún cambio.

El skin-designer midió la auditoría de base (los `COLORS` actuales) y las paletas nuevas con la fórmula de contraste WCAG 2.x en un script fuera del repo. Todos los valores de esta spec están medidos.

## Scope

**In:**

- **Contrato:** se reutiliza `lib/skins.ts` de SPEC 10 **sin cambios** (`SkinId`, `SKIN_IDS`, `DEFAULT_SKIN`, `SKIN_NAMES`, `SkinBase`, `isSkinId`, persistencia). Cada juego extiende `SkinBase` con sus claves propias.
- **Paletas** en archivos nuevos `lib/tetris/skins.ts`, `lib/block-buster/skins.ts` y `lib/snake/skins.ts`. Cada uno exporta `<Game>Skin`, `SKINS: Record<SkinId, <Game>Skin>` y reexporta `DEFAULT_SKIN`, como `lib/asteroids/skins.ts`. Las tres skins de cada juego tienen exactamente las mismas claves; lo garantiza el tipo, sin claves opcionales salvo `glow` (heredada de `SkinBase`).
- **`classic` = `COLORS` actual 1:1**, incluidas las claves anidadas (`pieces` de TETRIS, `blocks` de BLOCK BUSTER) y los `rgba` de `grid`/`border` de TETRIS, que se conservan como cadena. Las claves nuevas toman en `classic` el valor que hoy está hardcodeado en el motor.
- **Claves nuevas** para sacar literales, alfas y glows de los motores (ver "Claves nuevas: set mínimo").
- **Motores** (`lib/tetris/engine.ts`, `lib/block-buster/engine.ts`, `lib/snake/engine.ts`):
  - `create<Game>Game(canvas, { ...callbacks, skin?: SkinId })`. Sin `skin`, o con un valor inválido, usan `DEFAULT_SKIN`.
  - El objeto devuelto suma `setSkin(id: SkinId)`, que valida con `isSkinId` (un id inválido se ignora). Cambia la paleta activa **sin reiniciar la partida**: no toca puntuación, nivel, vidas, tablero, pieza, bloques, serpiente, cola de giros, temporizadores ni fase. Marca `needsDraw = true` para que el cambio se vea también en pausa y en la pantalla de inicio. Si el motor ya fue destruido, no hace nada.
  - `destroy()`, `reset()`, `setPaused()`, `press/release/releaseAll` y el bucle no cambian.
  - Ningún literal de color (`#…`, `rgb(`, `rgba(`) queda en `engine.ts`, `entities.ts`, `board.ts` ni en los puentes React.
- **`constants.ts`** de los tres juegos deja de exportar `COLORS` (sus valores pasan a `SKINS.classic`). En BLOCK BUSTER, `BlockColor` sigue exportado desde `constants.ts`, ahora como unión literal. `levels.ts` y `entities.ts` no cambian de comportamiento.
- **SNAKE:** los destellos al comer guardan el **tipo** (`kind: "core" | "bonus"`) en lugar del color. Así un cambio de skin también se aplica a un destello en curso.
- **Puentes React** `components/games/TetrisGame.tsx`, `BlockBusterGame.tsx` y `SnakeGame.tsx`: prop `skin`, `skinRef` para el valor inicial y un efecto que llama a `engine.setSkin(skin)`, el mismo patrón que `AsteroidsGame.tsx`.
- **Registro** `components/games/registry.ts`: las entradas `tetris`, `block-buster` y `snake` suman `skins` derivado de cada `SKINS`, con `swatch` de 3 colores (fondo + elemento principal + secundario). Con eso `GamePlayer` muestra el `SkinPicker` existente sin cambios.

**Out of scope:**

- Gameplay, reglas, velocidades, puntaje, niveles, patrones de bloques, controles de teclado y táctiles, `touch`/`TouchLayout` del registro.
- HUD, `components/GamePlayer.tsx`, `components/SkinPicker.tsx` (ya existen y no cambian).
- `lib/skins.ts` (contrato de SPEC 10, sin cambios).
- Supabase, migraciones, `saveScore` y leaderboard.
- Formas, tamaños, radios, separaciones, tipografía del canvas y animaciones (pulso del núcleo, explosiones, destellos): solo cambian sus colores.
- Skins de otros juegos y scanlines propias del canvas (el `.crt-screen::after` ya las dibuja).
- Tests automatizados.

## Reglas de medición

Fórmula de contraste WCAG 2.x (luminancia relativa sRGB) contra el `background` de cada skin. Los colores con alfa se miden ya compuestos sobre el fondo. Mínimos (skin-designer §4):

| Rol                                                                                                                      | Mínimo vs. `background` |
| ------------------------------------------------------------------------------------------------------------------------ | ----------------------- |
| Lo que el jugador sigue con la vista: pieza activa de TETRIS (las 7), paleta y pelota, cabeza de SNAKE (también chocada) | ≥ 7:1                   |
| Piezas fijadas, bloques, cuerpo de la serpiente **incluido el extremo de la cola**, núcleo, bonus, texto del canvas      | ≥ 4,5:1                 |
| Decoración: fantasma de pieza, grilla, borde del tablero                                                                 | 1,5:1 – 3:1             |

- **Distinguibles:** elementos con significado distinto deben diferir en tono ≥ 25° **o** en luminancia ≥ 1,5:1 entre ellos.
- **Cola de SNAKE:** se clasifica como cuerpo (elemento ≥ 4,5:1), la opción más conservadora. Con `tailAlpha` aplicado, el último segmento debe llegar a 4,5:1 en `neon` y `retro`.
- `classic` no se corrige: sus fallos se documentan como excepciones aceptadas, igual que las partículas de ROCAS en SPEC 10.
- `neon`: tokens de `:root` siempre que el contraste lo permita. Sin blanco puro (`#ffffff`) en ninguna clave de color.
- `retro`: verde fósforo, de 4 a 6 colores opacos por juego, sin glow. Es la misma familia que las demás skins retro del Vault, con dos tonos nuevos (`#268c3e`, `#42b258`) para escalonar la luminancia.

## Claves nuevas: set mínimo

| Juego        | Clave             | Tipo   | `classic` (valor actual del motor) | Reemplaza en el motor                            | Por qué es necesaria                                                                                                                       |
| ------------ | ----------------- | ------ | ---------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| TETRIS       | `highlight`       | color  | `"rgba(255, 255, 255, 0.12)"`      | `HIGHLIGHT` (`engine.ts:86`)                     | Es un literal de color. `neon` lo tiñe de `--ink` y `retro` lo apaga (transparente, pixel plano).                                          |
| TETRIS       | `ghostAlpha`      | number | `0.2`                              | `ghost ? 0.2 : 1` (`engine.ts:291`)              | Con 0,2 el fantasma de las piezas de `neon`/`retro` no llega a 1,5:1. Hace falta 0,3.                                                      |
| TETRIS       | `glow` (SkinBase) | number | `8`                                | `GLOW` (`engine.ts:85`)                          | Un único radio de glow, el de las piezas no fantasma.                                                                                      |
| BLOCK BUSTER | `blockHighlight`  | color  | `"rgba(255, 255, 255, 0.45)"`      | literal en `drawBlocks` (`engine.ts:355`)        | Literal de color (brillo superior del bloque).                                                                                             |
| BLOCK BUSTER | `blockShade`      | color  | `"rgba(0, 0, 0, 0.35)"`            | literal en `drawBlocks` (`engine.ts:357`)        | Literal de color (borde inferior oscuro).                                                                                                  |
| BLOCK BUSTER | `paddleHighlight` | color  | `"rgba(255, 255, 255, 0.55)"`      | literal en `drawPaddle` (`engine.ts:395`)        | Literal de color (brillo de la paleta).                                                                                                    |
| BLOCK BUSTER | `glow` (SkinBase) | number | `8`                                | `BLOCK_GLOW` 8, `PADDLE_GLOW` 14, `BALL_GLOW` 12 | Intensidad base = glow de los bloques. Paleta y pelota usan multiplicadores fijos en el motor: `glow * 1.75` (= 14) y `glow * 1.5` (= 12). |
| SNAKE        | `headGlow`        | color  | `"#00ff88"` (= `snake`)            | `shadowColor = … COLORS.snake` (`engine.ts:435`) | El glow de la cabeza usa hoy el color del cuerpo. Separarlo permite que `neon` brille con el color de la cabeza.                           |
| SNAKE        | `tailAlpha`       | number | `0.45`                             | `TAIL_ALPHA` (`engine.ts:105`)                   | Con 0,45 la cola de `classic` queda en 3,52:1. `neon`/`retro` necesitan 0,6 y 0,65 para llegar a 4,5:1.                                    |
| SNAKE        | `gridAlpha`       | number | `0.35`                             | `GRID_ALPHA` (`engine.ts:100`)                   | Con 0,35 la grilla de puntos no llega a 1,5:1 sobre los fondos de `neon`/`retro`.                                                          |
| SNAKE        | `glow` (SkinBase) | number | `14`                               | `HEAD_GLOW` 14, `ITEM_GLOW` 12                   | Intensidad base = glow de la cabeza. Núcleo y bonus usan `glow * 6 / 7` (= 12 exacto en `classic`).                                        |

Por qué un único `glow` con multiplicadores fijos y no una clave numérica por elemento: es el campo que `SkinBase` ya define, mantiene `classic` idéntica con aritmética exacta en coma flotante (`8 * 1.75 === 14`, `8 * 1.5 === 12`, `14 * 6 / 7 === 12`, en ese orden de operaciones) y `retro` apaga todo el glow con un solo `0`. Los multiplicadores son constantes del motor (`PADDLE_GLOW_SCALE = 1.75`, `BALL_GLOW_SCALE = 1.5`, `ITEM_GLOW_SCALE = 6 / 7` aplicado como `(glow * 6) / 7`), no colores.

No se añaden claves para lo que ya se deriva de una existente. Los ojos de SNAKE usan `background`; el anillo de tiempo del bonus usa `bonus`; los destellos usan `core`/`bonus` según su `kind`; las explosiones de BLOCK BUSTER usan `blocks[color]`; el texto `SIGUIENTE`/`LÍNEAS` de TETRIS usa `label`/`value`, y el marco de la vista previa usa `border`. En TETRIS se mantiene el comportamiento actual: el fantasma no tiene glow y su brillo superior se pinta con el mismo `globalAlpha` que el fantasma.

## Paletas de TETRIS

`pieces` es una tupla indexada por tipo de pieza (1–7, como `PIECES` de `constants.ts`) con `null` en el índice 0, igual que el `COLORS.pieces` actual. El motor sigue haciendo `skin.pieces[type]`.

| Clave        | Rol                        | `classic` (CLÁSICO)                  | ratio       | `neon` (NEÓN)               | ratio     | `retro` (RETRO)    | ratio     |
| ------------ | -------------------------- | ------------------------------------ | ----------- | --------------------------- | --------- | ------------------ | --------- |
| `background` | fondo                      | `#000`                               | —           | `#0a0a0f` (`--bg`)          | —         | `#050a06`          | —         |
| `pieces[1]`  | I                          | `#00f5ff`                            | 15,50:1     | `#f5ff00` (`--yellow`)      | 18,05:1   | `#d8ffdb`          | 18,29:1   |
| `pieces[2]`  | O                          | `#f5ff00`                            | 19,19:1     | `#00f5ff` (`--cyan`)        | 14,58:1   | `#6fdc80`          | 11,62:1   |
| `pieces[3]`  | T                          | `#aa00ff`                            | 4,15:1\*    | `#00ff88` (`--green`)       | 14,73:1   | `#d8ffdb`          | 18,29:1   |
| `pieces[4]`  | S                          | `#00ff88`                            | 15,66:1     | `#ff66aa`                   | 7,27:1    | `#6fdc80`          | 11,62:1   |
| `pieces[5]`  | Z                          | `#ff006e`                            | 5,48:1\*    | `#c77dff`                   | 7,34:1    | `#42b258`          | 7,35:1    |
| `pieces[6]`  | J                          | `#3d6bff`                            | 4,75:1\*    | `#ff8c1a`                   | 8,48:1    | `#42b258`          | 7,35:1    |
| `pieces[7]`  | L                          | `#ff7700`                            | 7,89:1      | `#7aa0ff`                   | 7,81:1    | `#d8ffdb`          | 18,29:1   |
| `ghostAlpha` | fantasma (alfa)            | `0.2`                                | 1,12–1,60\* | `0.3`                       | 1,62–2,47 | `0.3`              | 1,62–2,47 |
| `grid`       | grilla (decoración)        | `rgba(0, 245, 255, 0.08)`            | 1,11:1\*    | `#2c3350`                   | 1,60:1    | `#143a1d`          | 1,57:1    |
| `border`     | borde (decoración)         | `rgba(0, 245, 255, 0.18)` (`--line`) | 1,40:1\*    | `#4a4f70` (`--ink-faint`)   | 2,49:1    | `#1a5c29`          | 2,48:1    |
| `label`      | texto `SIGUIENTE`/`LÍNEAS` | `#8a8fb5` (`--ink-dim`)              | 6,68:1      | `#8a8fb5` (`--ink-dim`)     | 6,28:1    | `#42b258`          | 7,35:1    |
| `value`      | número de líneas           | `#e6e9ff` (`--ink`)                  | 17,46:1     | `#e6e9ff` (`--ink`)         | 16,43:1   | `#d8ffdb`          | 18,29:1   |
| `highlight`  | brillo superior            | `rgba(255, 255, 255, 0.12)`          | —           | `rgba(230, 233, 255, 0.12)` | —         | `rgba(0, 0, 0, 0)` | —         |
| `glow`       | `shadowBlur` de piezas     | `8`                                  |             | `12`                        |           | `0` (sin glow)     |           |

\* Excepciones de `classic`, aceptadas por fidelidad 1:1 (no se corrigen):

- Pieza T `#aa00ff` 4,15:1: no llega a 7:1 como activa ni a 4,5:1 como fijada. Z `#ff006e` 5,48:1 y J `#3d6bff` 4,75:1 no llegan a 7:1 como activas.
- Fantasma al 20 %: 1,12:1 (T) a 1,49:1 (I, S). Solo O llega a 1,60:1.
- Grilla 1,11:1 y borde 1,40:1, por debajo del rango de decoración.

Fantasma por pieza (ratio compuesto sobre el fondo): `neon` I 2,47 · O 2,19 · T 2,19 · S 1,62 · Z 1,65 · J 1,72 · L 1,68; `retro` I/T/L 2,47 · O/S 1,96 · Z/J 1,62.

Distinguibilidad de las 7 piezas (21 pares). Se muestran los pares más justos:

| Par   | `classic`     | `neon`        | `retro`              |
| ----- | ------------- | ------------- | -------------------- |
| I / O | 120° · 1,24:1 | 120° · 1,24:1 | **1,57:1**           |
| I / S | 30° · 1,01:1  | 89° · 2,48:1  | **1,57:1**           |
| O / T | 142° · 4,62:1 | 30° · 1,01:1  | **1,57:1**           |
| S / Z | 178° · 2,86:1 | 59° · 1,01:1  | **1,58:1**           |
| J / L | 162° · 1,66:1 | 167° · 1,09:1 | **2,49:1**           |
| Z / L | 54° · 1,44:1  | 51° · 1,06:1  | **2,49:1**           |
| T / J | 54° · 1,14:1  | 122° · 1,74:1 | **2,49:1**           |
| I / T | 98° · 3,73:1  | 90° · 1,23:1  | 1,00:1 (mismo tono)† |
| I / L | 154° · 1,96:1 | 161° · 2,31:1 | 1,00:1 (mismo tono)† |
| T / L | 108° · 1,90:1 | 71° · 1,89:1  | 1,00:1 (mismo tono)† |
| O / S | 90° · 1,23:1  | 151° · 2,01:1 | 1,00:1 (mismo tono)† |
| Z / J | 108° · 1,15:1 | 116° · 1,16:1 | 1,00:1 (mismo tono)† |

`classic` y `neon`: los 21 pares pasan. Los más justos pasan solo por tono: 30° (`classic` I/S, `neon` O/T).

† **Compromiso de `retro`:** con 6 colores en total (fondo, grilla, borde y 3 tonos de pieza ≥ 7:1) es imposible dar a 7 piezas tonos separados ≥ 1,5:1. Los tres tonos de pieza (`#42b258` 7,35 · `#6fdc80` 11,62 · `#d8ffdb` 18,29) están separados entre sí ≥ 1,57:1. Las piezas que comparten tono se distinguen por forma, que en TETRIS es la señal principal. El reparto separa los pares espejo: S (`#6fdc80`) frente a Z (`#42b258`), y J (`#42b258`) frente a L (`#d8ffdb`). Comparten tono: I/T/L, O/S y Z/J.

Notas de diseño:

- **CLÁSICO:** los `COLORS` actuales 1:1, con fondo `#000`, grilla y borde `rgba` cyan, brillo blanco al 12 %, fantasma al 20 % y glow 8.
- **NEÓN:** tokens `--yellow`, `--cyan` y `--green` reordenados (la I pasa a amarilla, la O a cyan y la T a verde). Las otras cuatro piezas son tonos aclarados del Vault (rosa, lila, naranja y azul) para pasar 7:1 como pieza activa, porque `--magenta` (5,15:1) no llega. El glow sube a 12 (×1,5 y no ×2 como ROCAS) porque las celdas están pegadas y un blur de 16 taparía la grilla. Grilla y borde opacos en tonos `--ink-faint`.
- **RETRO:** terminal de fósforo verde, sin glow, sin brillo (pixel plano), 6 colores: `#050a06`, `#143a1d`, `#1a5c29`, `#42b258`, `#6fdc80`, `#d8ffdb`.

## Paletas de BLOCK BUSTER

`blocks` conserva las 7 claves de `levels.ts` (`red`, `yellow`, `cyan`, `magenta`, `hotpink`, `green`, `gray`). Son los nombres de color del original y no describen el color pintado: ya en `classic`, `red` es magenta y `hotpink` es naranja. En `neon` y `retro` se reasignan libremente.

| Clave             | Rol                         | `classic` (CLÁSICO)         | ratio    | `neon` (NEÓN)               | ratio   | `retro` (RETRO)    | ratio   |
| ----------------- | --------------------------- | --------------------------- | -------- | --------------------------- | ------- | ------------------ | ------- |
| `background`      | fondo                       | `#000`                      | —        | `#0a0a0f` (`--bg`)          | —       | `#050a06`          | —       |
| `paddle`          | paleta (jugador)            | `#00f5ff` (`--cyan`)        | 15,50:1  | `#00ff88` (`--green`)       | 14,73:1 | `#d8ffdb`          | 18,29:1 |
| `ball`            | pelota                      | `#e6e9ff` (`--ink`)         | 17,46:1  | `#e6e9ff` (`--ink`)         | 16,43:1 | `#d8ffdb`          | 18,29:1 |
| `ballGlow`        | color del glow de la pelota | `#00f5ff` (`--cyan`)        | —        | `#ff006e` (`--magenta`)     | —       | `#d8ffdb`          | —       |
| `blocks.red`      | bloque                      | `#ff006e`                   | 5,48:1   | `#00f5ff` (`--cyan`)        | 14,58:1 | `#268c3e`          | 4,66:1  |
| `blocks.yellow`   | bloque                      | `#f5ff00`                   | 19,19:1  | `#ff006e` (`--magenta`)     | 5,15:1  | `#6fdc80`          | 11,62:1 |
| `blocks.cyan`     | bloque                      | `#00f5ff`                   | 15,50:1  | `#f5ff00` (`--yellow`)      | 18,05:1 | `#d8ffdb`          | 18,29:1 |
| `blocks.magenta`  | bloque                      | `#aa00ff`                   | 4,15:1\* | `#c77dff`                   | 7,34:1  | `#268c3e`          | 4,66:1  |
| `blocks.hotpink`  | bloque                      | `#ffae00`                   | 11,31:1  | `#ff8c1a`                   | 8,48:1  | `#42b258`          | 7,35:1  |
| `blocks.green`    | bloque                      | `#00ff88`                   | 15,66:1  | `#ff85d6`                   | 9,01:1  | `#d8ffdb`          | 18,29:1 |
| `blocks.gray`     | bloque                      | `#8a8fb5` (`--ink-dim`)     | 6,68:1   | `#8a8fb5` (`--ink-dim`)     | 6,28:1  | `#42b258`          | 7,35:1  |
| `blockHighlight`  | brillo superior del bloque  | `rgba(255, 255, 255, 0.45)` | —        | `rgba(230, 233, 255, 0.45)` | —       | `rgba(0, 0, 0, 0)` | —       |
| `blockShade`      | borde inferior del bloque   | `rgba(0, 0, 0, 0.35)`       | —        | `rgba(0, 0, 0, 0.35)`       | —       | `rgba(0, 0, 0, 0)` | —       |
| `paddleHighlight` | brillo de la paleta         | `rgba(255, 255, 255, 0.55)` | —        | `rgba(230, 233, 255, 0.55)` | —       | `rgba(0, 0, 0, 0)` | —       |
| `glow`            | bloque / paleta / pelota    | `8` → 8 / 14 / 12           |          | `12` → 12 / 21 / 18         |         | `0` (sin glow)     |         |

\* Excepciones de `classic`, aceptadas por fidelidad 1:1: bloque `magenta` `#aa00ff` 4,15:1 (bajo 4,5:1), y paleta = bloque `cyan` (mismo `#00f5ff`; se distinguen por forma y posición).

Distinguibilidad. Se comprueban tres grupos: los 7 bloques entre sí (21 pares), cada bloque frente a la paleta, y los 12 pares de bloques **adyacentes** que aparecen en los 5 niveles de `levels.ts`, calculados con vecindad de 8 celdas: red/yellow, cyan/yellow, cyan/magenta, hotpink/magenta, green/hotpink, cyan/gray, cyan/hotpink, hotpink/yellow, magenta/yellow, green/magenta, green/yellow y hotpink/red.

| Comprobación                       | `classic`                                  | `neon`                                                                    | `retro`                                                                            |
| ---------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| 21 pares de bloques                | pasan (más justo: cyan/green 30° · 1,01:1) | pasan (más justos: magenta/green 46° · 1,23:1; magenta/gray 41° · 1,17:1) | 3 pares comparten tono† (red/magenta, cyan/green, hotpink/gray); el resto ≥ 1,57:1 |
| 12 pares adyacentes en los niveles | pasan                                      | pasan                                                                     | **pasan todos** (mín. 1,57:1)                                                      |
| Paleta vs. 7 bloques               | falla vs. `cyan`\* (resto pasa; green 30°) | pasan (más justo: red `#00f5ff` 30° · 1,01:1)                             | paleta = `cyan` y `green`†; resto ≥ 2,49:1                                         |
| Paleta vs. pelota                  | 50° · 1,13:1                               | 81° · 1,12:1                                                              | mismo tono†                                                                        |

† **Compromiso de `retro`:** 5 colores opacos en total (`#050a06`, `#268c3e` 4,66 · `#42b258` 7,35 · `#6fdc80` 11,62 · `#d8ffdb` 18,29). Los cuatro tonos de bloque están separados ≥ 1,57:1 entre sí. El reparto (red/magenta → T1, hotpink/gray → T2, yellow → T3, cyan/green → T4) es un coloreo del grafo de adyacencias de los niveles: dos bloques vecinos nunca comparten tono. `yellow`, `cyan`, `magenta` y `hotpink` son vecinos entre sí en algún nivel, así que hacen falta 4 tonos. Paleta y pelota comparten el tono más brillante con los bloques `cyan`/`green`. Se distinguen por forma (barra de 81×14 px y círculo de 16 px) y por posición (la paleta está fija en y = 560 y los bloques entre y = 80 y y = 224), como la pelota y la paleta de DUELO PIXEL.

Notas de diseño:

- **CLÁSICO:** los `COLORS` actuales 1:1, con brillos `rgba` blancos, borde oscuro al 35 % y glow 8 / 14 / 12.
- **NEÓN:** paleta `--green`, pelota `--ink` con halo `--magenta`. Los bloques rotan los tokens (`red` → cyan, `yellow` → magenta, `cyan` → yellow) para que las filas se vean distintas de `classic`. Los dos tonos aclarados (`#c77dff` y `#ff85d6`) son los que pasan contra todos los demás. Brillos en `--ink` en lugar de blanco puro. Glow ×1,5.
- **RETRO:** fósforo verde plano: sin brillos ni sombras (las tres claves son transparentes) y sin glow.

## Paletas de SNAKE

| Clave        | Rol                             | `classic` (CLÁSICO)       | ratio    | `neon` (NEÓN)             | ratio   | `retro` (RETRO) | ratio   |
| ------------ | ------------------------------- | ------------------------- | -------- | ------------------------- | ------- | --------------- | ------- |
| `background` | fondo + ojos                    | `#000`                    | —        | `#0a0a0f` (`--bg`)        | —       | `#050a06`       | —       |
| `head`       | cabeza (jugador)                | `#e6e9ff` (`--ink`)       | 17,46:1  | `#f5ff00` (`--yellow`)    | 18,05:1 | `#d8ffdb`       | 18,29:1 |
| `headGlow`   | color del glow de la cabeza     | `#00ff88` (= `snake`)     | —        | `#f5ff00` (`--yellow`)    | —       | `#6fdc80`       | —       |
| `crash`      | cabeza chocada                  | `#ff006e` (`--magenta`)   | 5,48:1\* | `#ff8c1a`                 | 8,48:1  | `#42b258`       | 7,35:1  |
| `snake`      | cuerpo                          | `#00ff88` (`--green`)     | 15,66:1  | `#00f5ff` (`--cyan`)      | 14,58:1 | `#6fdc80`       | 11,62:1 |
| `tailAlpha`  | brillo del último segmento      | `0.45` → 3,52:1\*         |          | `0.6` → 5,58:1            |         | `0.65` → 5,32:1 |         |
| `core`       | núcleo (comida)                 | `#ff006e` (`--magenta`)   | 5,48:1   | `#ff006e` (`--magenta`)   | 5,15:1  | `#42b258`       | 7,35:1  |
| `bonus`      | bonus + anillo de tiempo        | `#f5ff00` (`--yellow`)    | 19,19:1  | `#c77dff`                 | 7,34:1  | `#268c3e`       | 4,66:1  |
| `grid`       | grilla de puntos (color)        | `#4a4f70` (`--ink-faint`) |          | `#4a4f70` (`--ink-faint`) |         | `#1a5c29`       |         |
| `gridAlpha`  | grilla (alfa) → ratio compuesto | `0.35` → 1,24:1\*         |          | `0.7` → 1,78:1            |         | `0.7` → 1,76:1  |         |
| `glow`       | cabeza / núcleo y bonus         | `14` → 14 / 12            |          | `21` → 21 / 18            |         | `0` (sin glow)  |         |

\* Excepciones de `classic`, aceptadas por fidelidad 1:1:

- Cola al 45 % = 3,52:1, bajo el 4,5:1 de cuerpo.
- Cabeza chocada `#ff006e` 5,48:1, bajo 7:1.
- Grilla 1,24:1, bajo el rango de decoración.
- `crash` = `core` (mismo color). No es un par que se confunda: uno es la cabeza cuadrada con ojos y el otro un círculo que late.

Ojos (`background` sobre la cabeza): `classic` 17,46:1 (5,48:1 sobre `crash`), `neon` 18,05:1 (8,48:1), `retro` 18,29:1 (7,35:1).

Distinguibilidad (pares con significado distinto):

| Par              | `classic`     | `neon`        | `retro`    |
| ---------------- | ------------- | ------------- | ---------- |
| núcleo / bonus   | 88° · 3,50:1  | 60° · 1,43:1  | **1,58:1** |
| cabeza / cuerpo  | 81° · 1,12:1  | 120° · 1,24:1 | **1,57:1** |
| núcleo / cuerpo  | 178° · 2,86:1 | 152° · 2,83:1 | **1,58:1** |
| bonus / cuerpo   | 90° · 1,23:1  | 92° · 1,99:1  | **2,49:1** |
| chocada / cabeza | 101° · 3,19:1 | 32° · 2,13:1  | **2,49:1** |
| chocada / cuerpo | 178° · 2,86:1 | 152° · 1,72:1 | **1,58:1** |
| cabeza / núcleo  | 101° · 3,19:1 | 88° · 3,50:1  | **2,49:1** |
| cabeza / bonus   | 170° · 1,10:1 | 148° · 2,46:1 | **3,93:1** |
| chocada / bonus  | 88° · 3,50:1  | 116° · 1,16:1 | **1,58:1** |

Todos pasan en las tres skins. `retro` separa todo por luminancia (en negrita). Informativo (no exigido): en `retro` el extremo de la cola (`#4a9355`) queda cerca del bonus (1,14:1) y del núcleo (1,38:1). Se distinguen por forma: segmento cuadrado frente a círculo con anillo de tiempo y círculo que late.

Notas de diseño:

- **CLÁSICO:** los `COLORS` actuales 1:1, con el glow de la cabeza en verde del cuerpo y glow 14 / 12.
- **NEÓN:** cuerpo `--cyan`, cabeza `--yellow` con glow amarillo, núcleo `--magenta` y bonus lila. La cabeza chocada es naranja, porque `--magenta` no llega a 7:1 y además es el color del núcleo. Cola al 60 %, grilla `--ink-faint` al 70 % y glow ×1,5.
- **RETRO:** fósforo verde sin glow, 6 colores: `#050a06`, `#1a5c29`, `#268c3e`, `#42b258`, `#6fdc80`, `#d8ffdb`. El bonus es el tono más apagado. Sigue siendo ≥ 4,5:1 y es el único tono que pasa ≥ 1,5:1 contra núcleo, cabeza, cuerpo y cabeza chocada a la vez. Además lleva el anillo de tiempo.

## Peores casos por rol (resumen)

| Juego        | Skin    | Principal (≥ 7)               | Elemento (≥ 4,5)           | Decoración (1,5–3)                |
| ------------ | ------- | ----------------------------- | -------------------------- | --------------------------------- |
| TETRIS       | classic | T `#aa00ff` 4,15\*            | T `#aa00ff` 4,15\*         | grilla 1,11\* · fantasma T 1,12\* |
| TETRIS       | neon    | S `#ff66aa` 7,27              | label `#8a8fb5` 6,28       | grilla `#2c3350` 1,60             |
| TETRIS       | retro   | Z/J `#42b258` 7,35            | label `#42b258` 7,35       | grilla `#143a1d` 1,57             |
| BLOCK BUSTER | classic | paleta `#00f5ff` 15,50        | magenta `#aa00ff` 4,15\*   | —                                 |
| BLOCK BUSTER | neon    | paleta `#00ff88` 14,73        | yellow `#ff006e` 5,15      | —                                 |
| BLOCK BUSTER | retro   | paleta/pelota `#d8ffdb` 18,29 | red/magenta `#268c3e` 4,66 | —                                 |
| SNAKE        | classic | chocada `#ff006e` 5,48\*      | cola `#00ff88`@0,45 3,52\* | grilla 1,24\*                     |
| SNAKE        | neon    | chocada `#ff8c1a` 8,48        | núcleo `#ff006e` 5,15      | grilla 1,78                       |
| SNAKE        | retro   | chocada `#42b258` 7,35        | bonus `#268c3e` 4,66       | grilla 1,76                       |

\* Excepción de `classic` (ver cada juego). `neon` y `retro` pasan todos los mínimos.

## Data model

No hay cambios en Supabase. `localStorage` usa las claves `av:skin:tetris`, `av:skin:block-buster` y `av:skin:snake` (valor `"classic" | "neon" | "retro"`; cualquier otro valor se trata como `classic`), con los helpers de `lib/skins.ts`.

```ts
// lib/tetris/skins.ts
import { DEFAULT_SKIN, SKIN_NAMES, type SkinBase, type SkinId } from "../skins";

export { DEFAULT_SKIN };

/** Colors by piece type (1–7, as PIECES); index 0 is unused. */
export type PieceColors = readonly [
  null,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
];

export interface TetrisSkin extends SkinBase {
  pieces: PieceColors;
  grid: string;
  border: string;
  label: string;
  value: string;
  /** Top highlight stripe of every block. */
  highlight: string;
  /** globalAlpha of the ghost piece (0–1). */
  ghostAlpha: number;
}

export const SKINS: Record<SkinId, TetrisSkin> = {
  classic: {
    name: SKIN_NAMES.classic,
    background: "#000",
    pieces: [
      null,
      "#00f5ff", // I cyan
      "#f5ff00", // O yellow
      "#aa00ff", // T violet
      "#00ff88", // S green
      "#ff006e", // Z magenta
      "#3d6bff", // J blue
      "#ff7700", // L orange
    ],
    grid: "rgba(0, 245, 255, 0.08)",
    border: "rgba(0, 245, 255, 0.18)", // --line
    label: "#8a8fb5", // --ink-dim
    value: "#e6e9ff", // --ink
    highlight: "rgba(255, 255, 255, 0.12)",
    ghostAlpha: 0.2,
    glow: 8,
  },
  neon: {
    name: SKIN_NAMES.neon,
    background: "#0a0a0f", // --bg
    pieces: [
      null,
      "#f5ff00", // I --yellow
      "#00f5ff", // O --cyan
      "#00ff88", // T --green
      "#ff66aa", // S pink
      "#c77dff", // Z lilac
      "#ff8c1a", // J orange
      "#7aa0ff", // L blue
    ],
    grid: "#2c3350",
    border: "#4a4f70", // --ink-faint
    label: "#8a8fb5", // --ink-dim
    value: "#e6e9ff", // --ink
    highlight: "rgba(230, 233, 255, 0.12)", // --ink
    ghostAlpha: 0.3,
    glow: 12,
  },
  retro: {
    name: SKIN_NAMES.retro,
    background: "#050a06",
    pieces: [
      null,
      "#d8ffdb", // I
      "#6fdc80", // O
      "#d8ffdb", // T
      "#6fdc80", // S
      "#42b258", // Z
      "#42b258", // J
      "#d8ffdb", // L
    ],
    grid: "#143a1d",
    border: "#1a5c29",
    label: "#42b258",
    value: "#d8ffdb",
    highlight: "rgba(0, 0, 0, 0)", // flat pixels
    ghostAlpha: 0.3,
    glow: 0,
  },
};
```

```ts
// lib/block-buster/constants.ts (only the change)
/** Original color names, kept in levels.ts; each skin maps them to a color. */
export type BlockColor =
  "red" | "yellow" | "cyan" | "magenta" | "hotpink" | "green" | "gray";

// lib/block-buster/skins.ts
import { DEFAULT_SKIN, SKIN_NAMES, type SkinBase, type SkinId } from "../skins";
import type { BlockColor } from "./constants";

export { DEFAULT_SKIN };

export interface BlockBusterSkin extends SkinBase {
  paddle: string;
  ball: string;
  ballGlow: string;
  blocks: Record<BlockColor, string>;
  blockHighlight: string;
  blockShade: string;
  paddleHighlight: string;
}

export const SKINS: Record<SkinId, BlockBusterSkin> = {
  classic: {
    name: SKIN_NAMES.classic,
    background: "#000",
    paddle: "#00f5ff", // --cyan
    ball: "#e6e9ff", // --ink
    ballGlow: "#00f5ff", // --cyan
    blocks: {
      red: "#ff006e", // --magenta
      yellow: "#f5ff00", // --yellow
      cyan: "#00f5ff", // --cyan
      magenta: "#aa00ff", // violet, from cover-tetro
      hotpink: "#ffae00", // orange, from cover-bricks
      green: "#00ff88", // --green
      gray: "#8a8fb5", // --ink-dim
    },
    blockHighlight: "rgba(255, 255, 255, 0.45)",
    blockShade: "rgba(0, 0, 0, 0.35)",
    paddleHighlight: "rgba(255, 255, 255, 0.55)",
    glow: 8, // blocks 8, paddle ×1.75 = 14, ball ×1.5 = 12
  },
  neon: {
    name: SKIN_NAMES.neon,
    background: "#0a0a0f", // --bg
    paddle: "#00ff88", // --green
    ball: "#e6e9ff", // --ink
    ballGlow: "#ff006e", // --magenta
    blocks: {
      red: "#00f5ff", // --cyan
      yellow: "#ff006e", // --magenta
      cyan: "#f5ff00", // --yellow
      magenta: "#c77dff", // lilac
      hotpink: "#ff8c1a", // orange
      green: "#ff85d6", // pink
      gray: "#8a8fb5", // --ink-dim
    },
    blockHighlight: "rgba(230, 233, 255, 0.45)", // --ink
    blockShade: "rgba(0, 0, 0, 0.35)",
    paddleHighlight: "rgba(230, 233, 255, 0.55)", // --ink
    glow: 12, // 12 / 21 / 18
  },
  retro: {
    name: SKIN_NAMES.retro,
    background: "#050a06",
    paddle: "#d8ffdb",
    ball: "#d8ffdb",
    ballGlow: "#d8ffdb",
    blocks: {
      red: "#268c3e",
      yellow: "#6fdc80",
      cyan: "#d8ffdb",
      magenta: "#268c3e",
      hotpink: "#42b258",
      green: "#d8ffdb",
      gray: "#42b258",
    },
    blockHighlight: "rgba(0, 0, 0, 0)",
    blockShade: "rgba(0, 0, 0, 0)",
    paddleHighlight: "rgba(0, 0, 0, 0)",
    glow: 0,
  },
};
```

```ts
// lib/snake/skins.ts
import { DEFAULT_SKIN, SKIN_NAMES, type SkinBase, type SkinId } from "../skins";

export { DEFAULT_SKIN };

export interface SnakeSkin extends SkinBase {
  grid: string;
  snake: string;
  head: string;
  /** shadowColor of the head while alive. */
  headGlow: string;
  crash: string;
  core: string;
  bonus: string;
  /** Body alpha at the tail end (the head side is 1). */
  tailAlpha: number;
  /** globalAlpha of the grid dots. */
  gridAlpha: number;
}

export const SKINS: Record<SkinId, SnakeSkin> = {
  classic: {
    name: SKIN_NAMES.classic,
    background: "#000",
    grid: "#4a4f70", // --ink-faint
    snake: "#00ff88", // --green
    head: "#e6e9ff", // --ink
    headGlow: "#00ff88", // --green (= snake)
    crash: "#ff006e", // --magenta
    core: "#ff006e", // --magenta
    bonus: "#f5ff00", // --yellow
    tailAlpha: 0.45,
    gridAlpha: 0.35,
    glow: 14, // head 14, core/bonus ×6/7 = 12
  },
  neon: {
    name: SKIN_NAMES.neon,
    background: "#0a0a0f", // --bg
    grid: "#4a4f70", // --ink-faint
    snake: "#00f5ff", // --cyan
    head: "#f5ff00", // --yellow
    headGlow: "#f5ff00", // --yellow
    crash: "#ff8c1a", // orange
    core: "#ff006e", // --magenta
    bonus: "#c77dff", // lilac
    tailAlpha: 0.6,
    gridAlpha: 0.7,
    glow: 21, // 21 / 18
  },
  retro: {
    name: SKIN_NAMES.retro,
    background: "#050a06",
    grid: "#1a5c29",
    snake: "#6fdc80",
    head: "#d8ffdb",
    headGlow: "#6fdc80",
    crash: "#42b258",
    core: "#42b258",
    bonus: "#268c3e",
    tailAlpha: 0.65,
    gridAlpha: 0.7,
    glow: 0,
  },
};
```

```ts
// lib/snake/entities.ts (only the change)
export interface Flash {
  cell: Cell;
  /** What was eaten; the color comes from the active skin when drawing. */
  kind: "core" | "bonus";
  /** ms since the core was eaten */
  elapsed: number;
}
```

Cada `skins.ts` lleva un comentario de cabecera con los mínimos y los peores casos medidos, como `lib/asteroids/skins.ts`.

## Estructura de archivos

```
lib/tetris/skins.ts                     (nuevo: TetrisSkin, PieceColors, SKINS, DEFAULT_SKIN)
lib/tetris/constants.ts                 (modificado: sin COLORS)
lib/tetris/engine.ts                    (modificado: opción skin, setSkin; GLOW/HIGHLIGHT/0.2 → skin)
lib/block-buster/skins.ts               (nuevo: BlockBusterSkin, SKINS, DEFAULT_SKIN)
lib/block-buster/constants.ts           (modificado: sin COLORS; BlockColor como unión literal)
lib/block-buster/engine.ts              (modificado: opción skin, setSkin; glows y rgba → skin)
lib/snake/skins.ts                      (nuevo: SnakeSkin, SKINS, DEFAULT_SKIN)
lib/snake/constants.ts                  (modificado: sin COLORS)
lib/snake/entities.ts                   (modificado: Flash.color → Flash.kind)
lib/snake/engine.ts                     (modificado: opción skin, setSkin; alfas, glows y colores → skin)
components/games/TetrisGame.tsx         (modificado: prop skin → motor)
components/games/BlockBusterGame.tsx    (modificado: prop skin → motor)
components/games/SnakeGame.tsx          (modificado: prop skin → motor)
components/games/registry.ts            (modificado: skins de tetris, block-buster y snake)
```

No cambian: `lib/skins.ts`, `lib/tetris/board.ts`, `lib/block-buster/levels.ts`, `lib/block-buster/entities.ts`, `components/games/types.ts`, `components/GamePlayer.tsx`, `components/SkinPicker.tsx`, `app/globals.css`, Supabase ni las migraciones.

## Implementation plan

1. `npm run build`, `npm run lint` y `npx tsc --noEmit` pasan antes de empezar. Sacar capturas de referencia de `master` de `/games/tetris/play`, `/games/block-buster/play` y `/games/snake/play` en la pantalla de inicio (si hay dev server), para comparar `classic` al final.
2. **TETRIS — paletas.** Crear `lib/tetris/skins.ts` con los valores exactos de esta spec. Quitar `COLORS` de `lib/tetris/constants.ts`. `npx tsc --noEmit` fallará solo en `engine.ts`.
3. **TETRIS — motor** (`lib/tetris/engine.ts`), siguiendo `lib/asteroids/engine.ts`:
   1. Importar `isSkinId`/`SkinId` de `../skins` y `DEFAULT_SKIN`/`SKINS`/`TetrisSkin` de `./skins`. Quitar `COLORS`, `GLOW` y `HIGHLIGHT`.
   2. `TetrisCallbacks` suma `skin?: SkinId` (paleta inicial). `TetrisGame` suma `setSkin(id: SkinId): void`.
   3. Estado: `let skin: TetrisSkin = SKINS[isSkinId(callbacks.skin) ? callbacks.skin : DEFAULT_SKIN];`.
   4. `drawBlock`: `skin.pieces[type]`, `globalAlpha = ghost ? skin.ghostAlpha : 1`, `shadowBlur = skin.glow ?? 0` (solo si no es fantasma, como hoy) y `fillStyle = skin.highlight`.
   5. `drawGrid`, `drawPanel` y `draw` usan `skin.grid`, `skin.border`, `skin.label`, `skin.value` y `skin.background`.
   6. `setSkin(id) { if (destroyed || !isSkinId(id)) return; skin = SKINS[id]; needsDraw = true; }`. TETRIS solo redibuja cuando `needsDraw` es `true`, así que esto basta para verlo en inicio, en pausa y en fin de partida.
4. **TETRIS — puente.** `components/games/TetrisGame.tsx`: desestructurar `skin`, `const skinRef = useRef(skin)`, pasar `skin: skinRef.current` a `createTetrisGame` y añadir el efecto `useEffect(() => { skinRef.current = skin; if (skin) engineRef.current?.setSkin(skin); }, [skin]);`, igual que `AsteroidsGame.tsx`.
5. **BLOCK BUSTER — paletas.** En `lib/block-buster/constants.ts`, quitar `COLORS` y declarar `BlockColor` como unión literal de las 7 claves (mismo tipo resultante: `levels.ts` y `entities.ts` compilan sin tocarse). Crear `lib/block-buster/skins.ts` con `blocks: Record<BlockColor, string>`.
6. **BLOCK BUSTER — motor** (`lib/block-buster/engine.ts`):
   1. Mismos pasos de importación, opción `skin` en `BlockBusterCallbacks`, `setSkin` en `BlockBusterGame` y estado `skin`.
   2. Reemplazar `BLOCK_GLOW`/`PADDLE_GLOW`/`BALL_GLOW` por `PADDLE_GLOW_SCALE = 1.75` y `BALL_GLOW_SCALE = 1.5`. El glow es `skin.glow ?? 0` en bloques, `(skin.glow ?? 0) * PADDLE_GLOW_SCALE` en la paleta y `(skin.glow ?? 0) * BALL_GLOW_SCALE` en la pelota.
   3. `draw`/`drawBlocks`/`drawExplosions`/`drawPaddle`/`drawBall` usan `skin.background`, `skin.blocks[…]`, `skin.blockHighlight`, `skin.blockShade`, `skin.paddle`, `skin.paddleHighlight`, `skin.ball` y `skin.ballGlow`. Las explosiones ya guardan la clave (`exp.color: BlockColor`), así que respetan un cambio de skin a mitad de animación.
   4. `setSkin` igual que en TETRIS. En pausa, el bucle redibuja cuando `needsDraw` es `true`.
7. **BLOCK BUSTER — puente.** `components/games/BlockBusterGame.tsx` con el mismo patrón del paso 4.
8. **SNAKE — paletas.** Crear `lib/snake/skins.ts` y quitar `COLORS` de `lib/snake/constants.ts`, actualizando su comentario de cabecera (ya no contiene colores).
9. **SNAKE — destellos.** En `lib/snake/entities.ts`, `Flash.color: string` pasa a `Flash.kind: "core" | "bonus"`. En `engine.ts` se empuja `{ cell: head, kind: "core", elapsed: 0 }` y `{ …, kind: "bonus", … }`, y `drawFlashes` pinta con `skin[f.kind]`.
10. **SNAKE — motor** (`lib/snake/engine.ts`):
    1. Importaciones, opción `skin` en `SnakeCallbacks`, `setSkin` en `SnakeGame` y estado `skin`, igual que en los pasos anteriores.
    2. Quitar `GRID_ALPHA`, `TAIL_ALPHA`, `HEAD_GLOW` e `ITEM_GLOW`, y añadir `ITEM_GLOW_SCALE` aplicado como `((skin.glow ?? 0) * 6) / 7`.
    3. `drawGrid` usa `globalAlpha = skin.gridAlpha` y `skin.grid`. `drawCore`/`drawBonus` usan `skin.core`/`skin.bonus` con el glow de ítem.
    4. `drawSnake` usa `skin.snake` y `1 - (1 - skin.tailAlpha) * (i / (n - 1))`. La cabeza usa `shadowBlur = skin.glow ?? 0`, `shadowColor = crashed ? skin.crash : skin.headGlow` y `fillStyle = crashed ? skin.crash : skin.head`. `drawEyes` y `draw` usan `skin.background`.
    5. Actualizar los comentarios que nombran colores ("Magenta core", "Yellow bonus", "--ink-faint at 35 %", "fading to 45 %") para que describan el rol y no el color.
11. **SNAKE — puente.** `components/games/SnakeGame.tsx` con el mismo patrón del paso 4.
12. **Registro.** En `components/games/registry.ts`, importar `SKINS as TETRIS_SKINS`, `SKINS as BLOCK_BUSTER_SKINS` y `SKINS as SNAKE_SKINS`, y sumar `skins: SKIN_IDS.map((id) => …)` a cada entrada, como `rocas`. Muestras: TETRIS `[background, pieces[1], pieces[5]]`, BLOCK BUSTER `[background, paddle, blocks.red]` y SNAKE `[background, snake, core]`. No tocar `touch`, `controls`, `startKey` ni `initialStats`.
13. `npm run lint`, `npx tsc --noEmit` y `npm run build` pasan. Correr el grep de literales del criterio de aceptación.
14. Verificar los criterios en el navegador (si hay dev server) y guardar capturas en `.playwright/screenshots/skins/<game>-<skin>.png` (9 capturas).
15. Pasar el agente `skin-designer` para que vuelva a medir las paletas desde los `skins.ts` reales y marque los tres juegos en su memoria y en `references/games-with-themes.md`.

## Acceptance criteria

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [ ] `lib/tetris/skins.ts`, `lib/block-buster/skins.ts` y `lib/snake/skins.ts` existen, tipan `SKINS` como `Record<SkinId, <Game>Skin>` y contienen exactamente los valores de esta spec. Las tres skins de cada juego tienen las mismas claves.
- [ ] `lib/skins.ts` no cambia (`git diff master -- lib/skins.ts` vacío).
- [ ] `constants.ts` de los tres juegos ya no exporta `COLORS` (`grep -n "COLORS" lib/tetris lib/block-buster lib/snake -r` no devuelve nada). `BlockColor` sigue exportado desde `lib/block-buster/constants.ts`, y `levels.ts` y `entities.ts` de BLOCK BUSTER no tienen diff.
- [ ] Sin literales de color fuera de `skins.ts`: `grep -nE "#[0-9a-fA-F]{3,8}\b|rgba?\(" lib/tetris/engine.ts lib/tetris/board.ts lib/tetris/constants.ts lib/block-buster/engine.ts lib/block-buster/entities.ts lib/block-buster/constants.ts lib/snake/engine.ts lib/snake/entities.ts lib/snake/constants.ts components/games/TetrisGame.tsx components/games/BlockBusterGame.tsx components/games/SnakeGame.tsx` no devuelve nada.
- [ ] Sin alfas ni glows de estilo hardcodeados: `grep -nE "GLOW\s*=|HIGHLIGHT|TAIL_ALPHA|GRID_ALPHA|0\.2 : 1" lib/tetris/engine.ts lib/block-buster/engine.ts lib/snake/engine.ts` solo devuelve los multiplicadores `*_GLOW_SCALE`.
- [ ] **`classic` idéntica:** sin nada en `localStorage`, los tres juegos se ven igual que en `master`. Se compara la pantalla de inicio de TETRIS (tablero vacío y SIGUIENTE), de BLOCK BUSTER (nivel 1 quieto) y de SNAKE (serpiente inicial y núcleo). Los tableros de inicio son deterministas salvo la pieza siguiente y la posición del núcleo. La revisión de código confirma que cada valor de `SKINS.classic` coincide con el `COLORS`, la constante o el literal que reemplaza.
- [ ] Las pantallas de inicio de `/games/tetris/play`, `/games/block-buster/play` y `/games/snake/play` muestran el selector `SKIN` (`CLÁSICO` activa, `NEÓN`, `RETRO`) con la muestra de 3 colores de cada skin.
- [ ] Elegir `NEÓN` o `RETRO` cambia el canvas al instante en la pantalla de inicio. Capturas `tetris-{classic,neon,retro}.png`, `block-buster-{…}.png` y `snake-{…}.png` en `.playwright/screenshots/skins/`.
- [ ] **`setSkin` sin reiniciar:** en pausa, cambiar de skin redibuja con la nueva paleta y, al reanudar, se conservan exactamente la puntuación, el nivel, las vidas, el tablero (TETRIS), los bloques restantes (BLOCK BUSTER) y la serpiente (SNAKE). La pieza actual y la siguiente, la pelota, el núcleo, el bonus y su tiempo restante tampoco cambian.
- [ ] En SNAKE, un destello en curso toma el color de la skin nueva (`Flash.kind`). Un id inválido pasado a `setSkin` no cambia nada ni lanza error.
- [ ] **Persistencia:** recargar conserva la skin elegida (`localStorage["av:skin:tetris"]`, `["av:skin:block-buster"]` y `["av:skin:snake"]`), sin warnings de hidratación. Con el valor `"xyz"` la página carga en `CLÁSICO` sin errores.
- [ ] Tras elegir una skin, ESPACIO empieza la partida y las flechas mueven (el selector no retiene el foco). Comportamiento ya cubierto por `SkinPicker`; solo se verifica.
- [ ] Controles táctiles, HUD, guardado de puntuación y leaderboard de los tres juegos funcionan igual que antes.
- [ ] El skin-designer re-mide los `skins.ts` reales y obtiene los ratios de esta spec (±0,01). `neon` y `retro` no tienen fallos, y las únicas excepciones son las de `classic` documentadas aquí.

## Decisions

- **Yes:** aprobada por skin-guardian (checklist §4) en la misma ejecución desatendida (2026-12-05): objetivo en una oración, scope in/out explícito, 3 juegos × 3 skins con claves idénticas, `classic` verificado clave por clave contra `constants.ts`/motor de `origin/master`, ratios re-medidos por skin-guardian con un script propio (coinciden ±0,03), retro de 5–6 colores con compromisos documentados, plan con archivos concretos (`destroy()` intacto, `setSkin` sin reiniciar), paletas originales. El usuario la revisa en la PR.
- **Yes:** esta spec se escribió en una **ejecución desatendida** del agente skin-guardian (programada, 2026-12-05), por el agente skin-designer, sin nadie presente para responder preguntas. Ante cada ambigüedad se eligió la opción más conservadora y coherente con SPEC 10 (ROCAS), y se anota aquí. Necesita la aprobación del usuario antes de `/spec-impl 17-skins-tetris-block-buster-snake`.
- **Yes:** reutilizar el contrato de SPEC 10 sin cambios. Las claves numéricas nuevas (`ghostAlpha`, `tailAlpha`, `gridAlpha`) viven en el tipo de cada juego, que extiende `SkinBase`; `lib/skins.ts` no se toca.
- **Yes:** `classic` = `COLORS` actual 1:1, incluidos los `rgba` de grilla y borde de TETRIS y los literales y alfas que hoy están en el motor. Sus fallos de contraste se documentan como excepciones, igual que las partículas de ROCAS.
- **Yes:** las 7 piezas de TETRIS cuentan como "pieza activa" (≥ 7:1) en `neon`/`retro`, porque cualquiera puede ser la activa. Por eso `neon` aclara rosa, lila, naranja y azul en lugar de usar `--magenta` (5,15:1).
- **Yes:** la cola de SNAKE se clasifica como cuerpo (≥ 4,5:1 en el último segmento), la lectura más conservadora. Por eso `tailAlpha` sube a 0,6 en `neon` y a 0,65 en `retro`.
- **Yes:** la cabeza chocada de SNAKE se mide como cabeza (≥ 7:1) en `neon`/`retro`.
- **Yes:** un único `glow` (de `SkinBase`) por juego con multiplicadores fijos en el motor (BLOCK BUSTER ×1,75 / ×1,5; SNAKE ×6/7), en lugar de una clave numérica por elemento. Es el mínimo de claves que mantiene `classic` exacta (8/14/12 y 14/12) y apaga todo con `0` en `retro`.
- **Yes:** `neon` sube el glow ×1,5 (TETRIS 12, BLOCK BUSTER 12, SNAKE 21), no ×2 como ROCAS: celdas pegadas (TETRIS), filas densas de bloques (BLOCK BUSTER) y celdas de 25 px (SNAKE).
- **Yes:** `pieces` de TETRIS como tupla `[null, …7]` indexada por tipo, la misma forma que hoy, para que el motor no cambie su indexación.
- **Yes:** `BlockColor` queda en `lib/block-buster/constants.ts` como unión literal, así `levels.ts` y `entities.ts` no se tocan. `skins.ts` lo importa para tipar `blocks`.
- **Yes:** los destellos de SNAKE guardan el tipo (`core`/`bonus`), no el color, para respetar un cambio de skin durante el destello.
- **Yes:** `retro` en verde fósforo para los tres juegos, como todas las skins retro del Vault, con dos tonos nuevos (`#268c3e` 4,66 y `#42b258` 7,35) para escalonar la luminancia en pasos ≥ 1,5:1. TETRIS usa 6 colores, BLOCK BUSTER 5 y SNAKE 6.
- **Yes:** en `retro`, los bloques de BLOCK BUSTER se asignan coloreando el grafo de adyacencias real de los 5 niveles (4 tonos), así dos bloques vecinos nunca comparten tono.
- **Yes:** en `retro`, los brillos y sombras de bloques, paleta y piezas son transparentes (`rgba(0, 0, 0, 0)`): pixel plano, sin colores derivados extra.
- **Yes:** muestras del selector con el formato fondo + elemento principal + secundario: TETRIS `[background, I, Z]`, BLOCK BUSTER `[background, paddle, blocks.red]` y SNAKE `[background, snake, core]`.
- **Yes:** este criterio de SPEC 10 queda reemplazado: "`/games/tetris/play`, `/games/block-buster/play` y `/games/snake/play` … no muestran selector". Con esta spec, sí lo muestran.
- **No:** cambiar `GamePlayer`, `SkinPicker`, `types.ts`, el HUD o los controles táctiles. El selector aparece solo porque las entradas del registro suman `skins`.
- **No:** corregir el contraste de `classic` (TETRIS T/Z/J, fantasma, grilla y borde; BLOCK BUSTER `magenta`; SNAKE cola, cabeza chocada y grilla). Rompería la regla de que `classic` es la paleta actual.
- **No:** blanco puro en `neon`/`retro`. Los brillos de `neon` usan `--ink` (`230, 233, 255`) y `retro` no tiene brillos.

## Risks

| Risk                                                                                        | Mitigation                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `classic` cambia sin querer (orden del glow, alfa del fantasma, brillo dentro del fantasma) | Valores 1:1 en esta spec. Multiplicadores con aritmética exacta. Revisión línea a línea de cada reemplazo y capturas contra `master`.                                       |
| Un literal o alfa queda en el motor                                                         | Dos greps en los criterios de aceptación (colores y constantes de estilo).                                                                                                  |
| `setSkin` reinicia o altera la partida (p. ej. llamando a `initGame`)                       | `setSkin` solo reasigna `skin` y marca `needsDraw`. Criterio explícito de "cambiar en pausa y reanudar".                                                                    |
| Glow de `neon` (21 en paleta y cabeza) baja los FPS                                         | Glow solo en los mismos elementos que hoy. Si baja de 60 FPS, reducir el `glow` de `neon` (los multiplicadores escalan solos) y re-medir: el contraste no depende del glow. |
| En `retro`, piezas, bloques o paleta que comparten tono confunden al jugador                | Compromiso documentado: pares espejo de TETRIS y bloques vecinos siempre en tonos distintos; paleta y pelota separadas por forma y posición.                                |
| Cambiar `Flash.color` a `kind` rompe otro consumidor                                        | `Flash` solo se usa en `lib/snake/engine.ts`. `tsc` lo detecta si hubiera otro.                                                                                             |
| Las claves de color de BLOCK BUSTER (`green` pintado rosa en `neon`) confunden al mantener  | Comentario en `skins.ts`: las claves son los nombres del original (`levels.ts`), no el color pintado (ya pasa en `classic`).                                                |

## What is **not** in this spec

- Cambios de gameplay, reglas, velocidades, puntaje, niveles o controles (teclado y `touch`).
- Cambios en `lib/skins.ts`, `GamePlayer`, `SkinPicker`, el HUD o los modales.
- Corregir el contraste de `classic`.
- Skins de otros juegos, skins desbloqueables o guardadas en Supabase.
- Scanlines propias del canvas.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
