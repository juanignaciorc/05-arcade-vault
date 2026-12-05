# Diseño — INVASORES · variante CROMA

> **Game jam:** SHOOTER · fixed shooter por oleadas
> **Fecha:** 2026-12-04
> **Carpeta:** `specs/game-jam/invasores-croma/`
> **Id de catálogo al implementar:** `invasores` (fila existente, SHOOTER, `cover-invaders`, color green, `sort_order` 5)
> **Costo:** M

## 1. Pitch

**Tu cañón cambia de color y solo destruye a los enemigos de su mismo color: cada acierto alarga la cadena, cada error la rompe y te devuelve el disparo.**

La formación llega pintada en tres colores (cyan, magenta y amarillo) y el cañón dispara en el color que elijas con `Z`, `X` o `C`. Un disparo del color correcto destruye al enemigo y suma a la cadena, que multiplica los puntos hasta ×8. Un disparo del color equivocado rebota, rompe la cadena y el enemigo responde con un disparo al instante. Fallar el tiro (que el disparo se pierda por arriba) también rompe la cadena. Es un shooter de precisión y lectura: no gana quien más dispara, sino quien dispara bien.

## 2. Cómo interpreta el tema

Mantiene todo lo que define al fixed shooter por oleadas (cañón abajo que solo se mueve en horizontal, formación arriba que desciende, oleadas que crecen, fin si tocan la superficie) y le añade una segunda dimensión de decisión: no solo dónde disparar, sino con qué color. La formación es la misma amenaza de siempre, pero cada oleada es también un pequeño puzle de orden de tiro para no romper la cadena. Cumple el texto del catálogo de `invasores` ("abre fuego con precisión") de forma literal: la precisión es la puntuación.

## 3. Loop de juego

- **Primeros 10 segundos:** la oleada 1 aparece con una fila de cada color (cyan arriba, magenta en medio, amarillo abajo). El cañón empieza en cyan. El jugador dispara a la fila amarilla, ve que el disparo rebota y que el enemigo le devuelve el fuego: entiende la regla. Pulsa `C`, el cañón se vuelve amarillo y limpia la fila de abajo.
- **Primer minuto:** descubre que la cadena (`CADENA 7 ×2` abajo a la izquierda) sube con cada acierto y se reinicia con un fallo o un rebote, y que cambiar de color es gratis. Aprende a vaciar un color entero para cobrar el bonus de "color limpio". La oleada 2 viene por columnas y la 3 ya mezcla colores al azar.
- **A los 5 minutos (oleadas 7–10):** formaciones de 9×5 y 10×5 con colores mezclados, pulsos de descenso cada 1,3–1,7 s y, desde la oleada 6, camaleones: enemigos redondos que cambian de color cada 2 s y avisan 300 ms antes. La pregunta en cada disparo es "¿llego con este color antes de que cambie?", mientras se esquiva y se cuida no perder la cadena ×8.

## 4. Mecánicas

| Mecánica            | Regla                                                                                                                                                              | Propósito                                                                |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| Color del cañón     | `Z` cyan, `X` magenta, `C` amarillo. Cambio instantáneo; los disparos ya lanzados conservan su color.                                                              | Segunda decisión por disparo, sin coste de tiempo.                       |
| Acierto             | Disparo del mismo color que el enemigo → lo destruye.                                                                                                              | Regla principal, legible por color y por forma.                          |
| Rebote              | Disparo de otro color → no daña, el enemigo destella en blanco 120 ms, la cadena se reinicia y el enemigo dispara al instante hacia abajo.                         | Castiga disparar sin pensar; el castigo es inmediato y visible.          |
| Fallo               | Un disparo que sale por arriba sin tocar nada reinicia la cadena (si se lanzó con enemigos activos).                                                               | Premia la puntería; desincentiva el disparo continuo.                    |
| Cadena              | El k-ésimo acierto seguido vale ×`min(1 + floor((k − 1) / 5), 8)`. Se reinicia con un rebote, un fallo o al perder una vida.                                       | Multiplicador que escala con la constancia; ×8 desde el acierto 36.      |
| Formas por color    | Cyan = hexágono, magenta = rombo, amarillo = triángulo invertido.                                                                                                  | Accesibilidad: se juega también sin distinguir colores.                  |
| Patrones de color   | Oleada 1 por filas, oleada 2 por columnas, desde la 3 al azar.                                                                                                     | Curva de aprendizaje suave.                                              |
| Camaleones          | Desde la oleada 6, una fracción de enemigos (10 % → 45 %) son círculos que rotan cyan → magenta → amarillo cada 2 s, con aviso de 300 ms. Valen 25 de base.        | Presión de tiempo sobre la decisión de color; más puntos por más riesgo. |
| Descenso por pulsos | Cada `max(2400 − 120 × (oleada − 1), 960)` ms la formación baja 12 px (animado en 200 ms) y oscila en horizontal (amplitud 60 px, período 4 s).                    | Presión constante con ritmo propio, sin marcha lateral por pasos.        |
| Fuego enemigo       | Un disparo cada `max(1500 − 80 × (oleada − 1), 540)` ms desde un enemigo al azar; más los de represalia.                                                           | Obliga a moverse mientras se piensa el color.                            |
| Bonus               | "Color limpio": +`100 × oleada` al destruir el último enemigo normal de un color. "Oleada perfecta": +`1000 × oleada` si la cadena no se rompió en toda la oleada. | Objetivos intermedios y desempate.                                       |
| Vidas e invasión    | 3 vidas, +1 cada 20.000 puntos (máx. 5), 1,5 s de invulnerabilidad. Si un enemigo llega a la altura del cañón, fin de partida.                                     | Igual que el resto del género; la novedad está en el color.              |

## 5. Puntuación

| Acción                                        | Puntos                                             |
| --------------------------------------------- | -------------------------------------------------- |
| Destruir un enemigo normal                    | `10 × cadena × oleada`                             |
| Destruir un camaleón                          | `25 × cadena × oleada`                             |
| Destruir el último enemigo normal de un color | +`100 × oleada` (color limpio, hasta 3 por oleada) |
| Limpiar la oleada sin romper la cadena        | +`1000 × oleada` (oleada perfecta)                 |
| Rebote o fallo                                | 0 y la cadena vuelve a 0                           |

`cadena` = `min(1 + floor((k − 1) / 5), 8)` con `k` el número de aciertos seguidos incluido el actual. Tope de 9.999.999.

**Ejemplos (aproximados):**

- **Partida mediocre (~2.500 pts):** muere en la oleada 3 con cadena media ×1,5. Muertes: 315 + 630 + ~630 de media oleada 3; bonus de color limpio ≈ 900.
- **Partida buena (~40.000 pts):** llega a la oleada 8 con cadena media ×3. Suma de `enemigos × oleada` de la 1 a la 7 = 1.014; × 10 × 3 ≈ 30.400; color limpio ≈ 6.000; dos oleadas perfectas ≈ 4.000.
- **Partida excelente (~370.000 pts):** llega a la oleada 15 con cadena media ×6. Suma de `enemigos × oleada` de la 1 a la 14 = 4.779; × 10 × 6 ≈ 286.700; color limpio ≈ 31.500; oleadas perfectas ≈ 50.000; camaleones extra.

**Por qué no hay empates en el primer puesto:** el multiplicador de cadena depende del historial exacto de aciertos y errores, los camaleones valen distinto según la cadena del momento, los bonus de oleada perfecta son de todo o nada y las oleadas no terminan. Dos partidas de alto nivel divergen en miles de puntos al primer rebote.

## 6. Curva de dificultad

| Oleada | Formación (col × fil = enemigos) | Pulso de descenso (ms) | Intervalo de fuego (ms) | Velocidad disparo enemigo (px/s) | Camaleones  | Patrón de color |
| ------ | -------------------------------- | ---------------------- | ----------------------- | -------------------------------- | ----------- | --------------- |
| 1      | 7 × 3 = 21                       | 2400                   | 1500                    | 200                              | 0 %         | por filas       |
| 2      | 7 × 3 = 21                       | 2280                   | 1420                    | 210                              | 0 %         | por columnas    |
| 3      | 7 × 4 = 28                       | 2160                   | 1340                    | 220                              | 0 %         | al azar         |
| 4      | 8 × 4 = 32                       | 2040                   | 1260                    | 230                              | 0 %         | al azar         |
| 5      | 8 × 5 = 40                       | 1920                   | 1180                    | 240                              | 0 %         | al azar         |
| 6      | 8 × 5 = 40                       | 1800                   | 1100                    | 250                              | 10 %        | al azar         |
| 7      | 9 × 5 = 45                       | 1680                   | 1020                    | 260                              | 15 %        | al azar         |
| 8      | 9 × 5 = 45                       | 1560                   | 940                     | 270                              | 20 %        | al azar         |
| 9      | 9 × 5 = 45                       | 1440                   | 860                     | 280                              | 25 %        | al azar         |
| 10     | 10 × 5 = 50                      | 1320                   | 780                     | 290                              | 30 %        | al azar         |
| 11     | 10 × 5 = 50                      | 1200                   | 700                     | 300                              | 35 %        | al azar         |
| 12     | 10 × 5 = 50                      | 1080                   | 620                     | 310                              | 40 %        | al azar         |
| 13+    | 10 × 5 = 50                      | 960 (tope)             | 540 (tope)              | 320 (tope)                       | 45 % (tope) | al azar         |

Fórmulas: columnas `min(7 + floor((oleada − 1) / 3), 10)`, filas `min(3 + floor((oleada − 1) / 2), 5)`, camaleones `floor(enemigos × min(0,10 + 0,05 × (oleada − 6), 0,45))` desde la oleada 6.

## 7. Controles

| Tecla          | `ready`            | `playing`                                             | Pausa / `gameover`                            |
| -------------- | ------------------ | ----------------------------------------------------- | --------------------------------------------- |
| `←` / `A`      | —                  | Mover a la izquierda (mantener)                       | —                                             |
| `→` / `D`      | —                  | Mover a la derecha (mantener)                         | —                                             |
| `Z`            | —                  | Cañón cyan                                            | —                                             |
| `X`            | —                  | Cañón magenta                                         | —                                             |
| `C`            | —                  | Cañón amarillo                                        | —                                             |
| `ESPACIO`      | Empezar la partida | Disparar (mantener = cada 260 ms, máx. 2 en pantalla) | Acción por defecto (botón enfocado del modal) |
| `P` / `Escape` | —                  | Pedir pausa (`onPauseToggle`)                         | Pedir reanudar (pausa)                        |

Línea de controles de la pantalla de inicio: `← → / A D MOVER · Z X C COLOR · ESPACIO DISPARAR · P PAUSA`.

## 8. Dirección visual

Mockup del canvas de 800×600 en `playing` (oleada 6, cañón magenta):

```
+--------------------------------------------------------------------------------+
|     .                .                       .                  .              |
|           ⬡    ◇    ▽    ◇    ⬡    ▽    ◇    ⬡                                   |  fila 0
|           ◇    ⬡    ●    ▽    ◇    ⬡    ▽    ◇                                   |  ● = camaleón
|           ▽    ▽    ⬡    ◇    ●    ◇    ⬡    ▽                                   |
|           ⬡    ◇    ▽    ⬡    ▽    ◇    ●    ⬡                                   |
|           ◇    ▽    ◇    ⬡    ◇    ▽    ⬡    ◇                                   |  fila 4
|                     :                 |                                        |
|                     :  (naranja)      |  (disparo magenta)                     |
|                                                                                |
|                                                                                |
|                                     _/^\_                                     |  cañón magenta, base y = 552
|================================================================================|  y = 560 superficie
| CADENA 23 ×5                                                  [Z] [X] [C]      |  y = 586
+--------------------------------------------------------------------------------+
```

- **Fondo:** negro `#000` con 60 estrellas fijas de 1–2 px en `--ink-faint` `#4a4f70`, reubicadas al azar en cada `reset()`.
- **Superficie:** línea de 2 px en `y = 560` en `--line` `rgba(0, 245, 255, 0.18)`.
- **Cañón:** base trapezoidal de 48×14 px y cañón de 8×10 px (48×24 en total, base en `y = 552`), del color actual (cyan `#00f5ff`, magenta `#ff006e` o amarillo `#f5ff00`) con glow 12 del mismo color. Al cambiar de color, un anillo de 30 px de radio del color nuevo se expande y desvanece en 150 ms (sin glow). Al recibir un impacto se dibuja en blanco `--ink` 150 ms y luego parpadea 1,5 s (alfa 0,35 / 1 cada 100 ms).
- **Disparo propio:** 3×14 px del color con que se lanzó, con glow 8 del mismo color.
- **Enemigo cyan:** hexágono plano de 28×24, contorno 2 px y relleno al 25 %, glow 8.
- **Enemigo magenta:** rombo de 28×24, mismo estilo.
- **Enemigo amarillo:** triángulo invertido de 28×24, mismo estilo.
- **Camaleón:** círculo de 26 px de diámetro con el color actual y un anillo exterior blanco `--ink` que se vacía en 2 s. Durante los 300 ms previos al cambio, el anillo se pinta del color siguiente y parpadea cada 75 ms.
- **Rebote:** el enemigo se dibuja en blanco `--ink` 120 ms y aparece una chispa de 4 líneas cortas en el punto de impacto (sin glow).
- **Disparo enemigo:** 4×12 px naranja `#ff7700`, sin glow (ningún enemigo es naranja, así que no se confunde).
- **Explosión:** 8 partículas de 3 px del color del enemigo, a 120 px/s, 300 ms, sin glow.
- **Indicador de cadena:** `CADENA 23 ×5` en `14px monospace` en `(12, 586)`, la palabra y el número en `--ink-dim` `#8a8fb5`, el multiplicador en amarillo `#f5ff00` desde ×2. Al romperse la cadena, el texto se pinta en magenta 300 ms.
- **Leyenda de color:** tres cuadrados de 14×14 px en `x = 676`, `712` y `748`, `y = 578`, en cyan, magenta y amarillo, con las letras `Z`, `X`, `C` en `--ink-faint` a su derecha; el del color activo con un borde `--ink` de 2 px.
- **Materialización:** alfa de 0 a 1 en 600 ms al aparecer cada oleada.

**Cover:** se mantiene `cover-invaders` tal como está en `app/globals.css`: degradado vertical `#001a3a` → `#0a0a18`, una fila de cuatro puntos verdes, una de cuatro magenta y un punto cyan mayor abajo (el cañón), con `drop-shadow` verde. Las filas de colores distintos ya sugieren el juego por color.

## 9. Referencias de género

- **Fixed shooter clásico de finales de los 70:** cañón horizontal, formación que baja, fin si llega al suelo. No toma su marcha lateral por pasos, sus barreras, su nave bonus ni sus siluetas de criaturas.
- **Juegos de "relacionar colores":** la regla "solo el mismo color destruye" viene de los puzles de emparejar color, aplicada a la puntería.
- **Shooters con mecánica de polaridad:** existe un shooter vertical muy conocido con dos polaridades que absorben balas. CROMA se diferencia en que el color no defiende (no se absorben balas ni hay escudo), tiene tres colores en vez de dos, y el color decide qué se puede destruir y qué rompe la cadena.
- **Multiplicadores de cadena por precisión:** comunes en shooters de puntuación; aquí el fallo (disparo perdido) también rompe, lo que premia apuntar y no barrer.

## 10. Costo estimado

**M.** La formación y el descenso por pulsos son simples (grilla con origen). Lo más trabajoso es la lógica de colores: estado del cañón, color de cada disparo, rebote con represalia, camaleones con fase propia y aviso, la cadena con sus tres formas de romperse (rebote, fallo con disparos "que cuentan", vida perdida), los bonus de color limpio y oleada perfecta, y dibujar tres formas más el camaleón con su anillo. También hay que comprobar que el juego se lee sin color (las formas).

## 11. Preguntas abiertas

- **Teclas de color:** elegí `Z`/`X`/`C` directas. Alternativa: una sola tecla (`↑`) que rota los colores, más simple pero más lenta.
- **Fallo rompe la cadena:** puede resultar duro en las primeras partidas. Alternativa más suave: el fallo baja la cadena a la mitad en vez de a 0.
- **Represalia por rebote:** un disparo inmediato del enemigo. Si resulta muy punitivo, se puede quitar y dejar solo la ruptura de cadena.
- **Nombre:** el título del catálogo se queda como `INVASORES`; CROMA es el nombre de la variante. Si se quiere `INVASORES: CROMA`, la migración también cambiaría `title`.
- **Textos del catálogo:** se dejan iguales. Se podría añadir al `long` una frase sobre los colores ("solo el color correcto los destruye").
- **Invasión = fin inmediato** aunque queden vidas, como en las otras variantes.
- **Vida extra cada 20.000 puntos (máx. 5):** se puede quitar.
- **Cover:** se conserva `cover-invaders`; uno con tres colores sería un cambio de `app/globals.css` fuera de esta spec.
