# Diseño — INVASORES · variante LANZA

> **Game jam:** SHOOTER · fixed shooter por oleadas
> **Fecha:** 2026-12-04
> **Carpeta:** `specs/game-jam/invasores-lanza/`
> **Id de catálogo al implementar:** `invasores` (fila existente, SHOOTER, `cover-invaders`, color green, `sort_order` 5)
> **Costo:** M

## 1. Pitch

**Las filas enemigas se deslizan como cintas en direcciones opuestas: carga tu lanza, espera a que se alineen y atraviésalas todas de un solo tiro.**

Cada fila de la formación corre en horizontal a su propia velocidad, unas a la derecha y otras a la izquierda, y da la vuelta por los bordes de la pantalla. El cañón no dispara en ráfaga: mantener ESPACIO carga el tiro y soltarlo lo lanza. Un toque es un dardo que pega a un enemigo; media carga es una lanza que atraviesa a tres; la carga completa atraviesa la columna entera y borra los disparos enemigos que cruza. Cada enemigo atravesado por el mismo tiro vale el doble que el anterior (×1, ×2, ×4… hasta ×32). Es un shooter de paciencia y lectura: mirar las cintas, prever la alineación y soltar en el momento justo, mientras la formación baja y te disparan.

## 2. Cómo interpreta el tema

Conserva el cañón fijo abajo que solo se mueve en horizontal, la formación que llega en oleadas y desciende, y la derrota si toca la superficie. Lo que cambia es el ritmo del disparo y la geometría de la formación: en vez de una grilla que se mueve toda junta, cada fila es un carril independiente, y en vez de disparo continuo hay un único proyectil que se carga. El tema "por oleadas" se vuelve una pregunta de timing: ¿cuándo se alinean más enemigos en mi columna? Cumple el texto del catálogo de `invasores` ("abre fuego con precisión, antes de que toquen la superficie").

## 3. Loop de juego

- **Primeros 10 segundos:** la oleada 1 aparece con 3 filas de 5 Drones que corren (la de arriba y la de abajo a la derecha, la del medio a la izquierda). El jugador toca ESPACIO y ve un dardo que mata a uno. Después mantiene ESPACIO, ve el anillo del cañón llenarse (blanco, cyan, magenta) y suelta: la lanza atraviesa a dos enemigos alineados y aparece `×2` en amarillo.
- **Primer minuto:** entiende que conviene esperar alineaciones de 3 y que la carga completa limpia el camino de disparos enemigos. Aprende que mientras carga se mueve a la mitad de velocidad (riesgo) y que solo hay un proyectil en pantalla (fallar cuesta tiempo). La oleada 2 trae Emisores en la fila de arriba y la 3, Blindados que resisten el dardo.
- **A los 5 minutos (oleadas 7–10):** 6 filas de 8 enemigos con velocidades distintas (de 0,6× a 1,3× la base de 76–94 px/s), la formación bajando 14 px cada 1,6–2,1 s y disparos cada 0,7–0,95 s. Una lanza plena que atraviesa 6 enemigos vale `(1 + 2 + 4 + 8 + 16 + 32) = 63` veces la base: el leaderboard lo deciden esas alineaciones.

## 4. Mecánicas

| Mecánica                | Regla                                                                                                                                                                                                   | Propósito                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Filas como cintas       | Cada fila corre en horizontal a `base × factor`, con factores `1,0 / 0,7 / 1,3 / 0,85 / 1,15 / 0,6` y dirección alterna (filas pares a la derecha). Dan la vuelta en un bucle de 840 px (de −20 a 820). | Las alineaciones aparecen y desaparecen: el timing es la habilidad.          |
| Carga                   | Mantener ESPACIO carga hasta 700 ms; soltar dispara. Mientras carga, el cañón se mueve a 190 px/s (la mitad).                                                                                           | Riesgo/recompensa: cargar es exponerse.                                      |
| Niveles de tiro         | < 300 ms **dardo** (1 de daño, atraviesa 1); 300–699 ms **lanza** (2 de daño, atraviesa 3); 700 ms **lanza plena** (2 de daño, atraviesa todo, borra disparos enemigos).                                | Tres herramientas claras con un solo botón.                                  |
| Un solo proyectil       | Solo hay un proyectil propio en pantalla; tras desaparecer hay 150 ms de recarga antes de poder cargar.                                                                                                 | Cada tiro importa; no hay spam.                                              |
| Perforación exponencial | El k-ésimo enemigo destruido por el mismo tiro vale `base × min(2^(k − 1), 32)`.                                                                                                                        | Premia mucho las alineaciones largas; separa a los buenos de los excelentes. |
| Tipos de enemigo        | Dron (verde, 1 de vida, 10), Blindado (cyan, 2 de vida, 20: el dardo no lo mata), Emisor (violeta, 1 de vida, 30, dispara con peso ×3 y avisa 300 ms).                                                  | Obliga a elegir el nivel de tiro según lo que hay en la columna.             |
| Descenso por pasos      | Cada `max(3000 − 150 × (oleada − 1), 1200)` ms toda la formación baja 14 px (animado en 250 ms).                                                                                                        | Reloj de la oleada; impide esperar la alineación perfecta para siempre.      |
| Fuego enemigo           | Un disparo cada `max(1400 − 75 × (oleada − 1), 500)` ms desde un enemigo vivo y visible al azar (Emisores ×3, avisan 300 ms).                                                                           | Obliga a moverse aunque se esté cargando.                                    |
| Bonus de eficiencia     | Al limpiar la oleada: `max(0, 2 × enemigos − tiros) × 20 × oleada`.                                                                                                                                     | Premia limpiar con pocos tiros; desempata.                                   |
| Vidas e invasión        | 3 vidas, +1 cada 20.000 puntos (máx. 5), 1,5 s de invulnerabilidad; perder una vida cancela la carga. Si un enemigo llega a la altura del cañón, fin de partida.                                        | Igual que las otras variantes.                                               |

## 5. Puntuación

| Acción                             | Puntos                                                    |
| ---------------------------------- | --------------------------------------------------------- |
| 1.er enemigo destruido por un tiro | `base × 1 × oleada`                                       |
| 2.º enemigo del mismo tiro         | `base × 2 × oleada`                                       |
| 3.º                                | `base × 4 × oleada`                                       |
| 4.º                                | `base × 8 × oleada`                                       |
| 5.º                                | `base × 16 × oleada`                                      |
| 6.º y siguientes                   | `base × 32 × oleada`                                      |
| Limpiar la oleada                  | `max(0, 2 × enemigos − tiros) × 20 × oleada` (eficiencia) |

`base`: Dron 10, Blindado 20, Emisor 30. Dañar un Blindado sin destruirlo no suma, pero consume perforación. Tope de 9.999.999.

**Ejemplos (aproximados):**

- **Partida mediocre (~1.900 pts):** muere en la oleada 3 disparando sobre todo dardos (multiplicador medio 1,3). Suma de `enemigos × oleada` hasta media oleada 3 ≈ 81; × 14 de base media × 1,3 ≈ 1.500; eficiencia ≈ 400.
- **Partida buena (~61.000 pts):** llega a la oleada 9 con alineaciones de 2–3 (multiplicador medio 3). Suma de `enemigos × oleada` de la 1 a la 8 = 1.318; × 14 × 3 ≈ 55.400; eficiencia ≈ 6.000.
- **Partida excelente (~490.000 pts):** llega a la oleada 16 con lanzas plenas frecuentes (multiplicador medio 6). Suma de `enemigos × oleada` de la 1 a la 15 = 5.350; × 14 × 6 ≈ 449.400; eficiencia ≈ 40.000.

**Por qué no hay empates en el primer puesto:** la perforación exponencial hace que un solo tiro de 6 alineados valga lo que 63 tiros sueltos, así que pequeñas diferencias de timing producen grandes diferencias de puntuación; el bonus de eficiencia depende del número exacto de tiros, y las oleadas no terminan.

## 6. Curva de dificultad

| Oleada | Formación (filas × por fila = enemigos) | Velocidad base de fila (px/s) | Paso de descenso (ms) | Intervalo de fuego (ms) | Velocidad disparo enemigo (px/s) | Tipos nuevos           |
| ------ | --------------------------------------- | ----------------------------- | --------------------- | ----------------------- | -------------------------------- | ---------------------- |
| 1      | 3 × 5 = 15                              | 40                            | 3000                  | 1400                    | 210                              | Drones                 |
| 2      | 3 × 5 = 15                              | 46                            | 2850                  | 1325                    | 225                              | Emisores en la fila 0  |
| 3      | 4 × 6 = 24                              | 52                            | 2700                  | 1250                    | 240                              | Blindados en la fila 1 |
| 4      | 4 × 6 = 24                              | 58                            | 2550                  | 1175                    | 255                              | —                      |
| 5      | 5 × 7 = 35                              | 64                            | 2400                  | 1100                    | 270                              | —                      |
| 6      | 5 × 7 = 35                              | 70                            | 2250                  | 1025                    | 285                              | Blindados en la fila 3 |
| 7      | 6 × 8 = 48                              | 76                            | 2100                  | 950                     | 300                              | —                      |
| 8      | 6 × 8 = 48                              | 82                            | 1950                  | 875                     | 315                              | —                      |
| 9      | 6 × 8 = 48                              | 88                            | 1800                  | 800                     | 330                              | —                      |
| 10     | 6 × 8 = 48                              | 94                            | 1650                  | 725                     | 345                              | —                      |
| 11     | 6 × 8 = 48                              | 100                           | 1500                  | 650                     | 360                              | —                      |
| 12     | 6 × 8 = 48                              | 106                           | 1350                  | 575                     | 375                              | —                      |
| 13+    | 6 × 8 = 48                              | 112 (tope)                    | 1200 (tope)           | 500 (tope)              | 390 (tope)                       | —                      |

Fórmulas: filas `min(3 + floor((oleada − 1) / 2), 6)`, enemigos por fila `min(5 + floor((oleada − 1) / 2), 8)`, velocidad base `min(40 + 6 × (oleada − 1), 112)`, disparo enemigo `min(210 + 15 × (oleada − 1), 390)`.

## 7. Controles

| Tecla          | `ready`            | `playing`                                                    | Pausa / `gameover`                            |
| -------------- | ------------------ | ------------------------------------------------------------ | --------------------------------------------- |
| `←` / `A`      | —                  | Mover a la izquierda (mantener; mitad de velocidad cargando) | —                                             |
| `→` / `D`      | —                  | Mover a la derecha (mantener; mitad de velocidad cargando)   | —                                             |
| `ESPACIO`      | Empezar la partida | Mantener = cargar; soltar = disparar                         | Acción por defecto (botón enfocado del modal) |
| `P` / `Escape` | —                  | Pedir pausa (`onPauseToggle`); cancela la carga              | Pedir reanudar (pausa)                        |

Línea de controles de la pantalla de inicio: `← → / A D MOVER · ESPACIO CARGAR Y DISPARAR · P PAUSA`.

## 8. Dirección visual

Mockup del canvas de 800×600 en `playing` (oleada 7, cargando una lanza plena):

```
+--------------------------------------------------------------------------------+
|  .              .                    .                  .              .       |
|  ▽ -->      ▽ -->      ▽ -->     ▽ -->      ▽ -->     ▽ -->     ▽ -->    ▽ --> |  fila 0 (Emisores) →
|       <-- ◇      <-- ◇      <-- ◇     <-- ◇      <-- ◇     <-- ◇    <-- ◇      |  fila 1 (Blindados) ←
|  ⬡ -->     ⬡ -->        ⬡ -->     ⬡ -->     ⬡ -->     ⬡ -->     ⬡ -->   ⬡ -->  |  fila 2 →
|      <-- ◇     <-- ◇       <-- ◇      <-- ◇     <-- ◇     <-- ◇    <-- ◇       |  fila 3 (Blindados) ←
|  ⬡ -->     ⬡ -->     ⬡ -->        ⬡ -->     ⬡ -->     ⬡ -->     ⬡ -->   ⬡ -->  |  fila 4 →
|       <-- ⬡      <-- ⬡     <-- ⬡      <-- ⬡     <-- ⬡     <-- ⬡    <-- ⬡       |  fila 5 ←
|                                                ×4                              |  aviso de perforación
|                          :                                                     |
|                          : (naranja)                                           |
|                                      ( _/^\_ )                                 |  cañón + anillo de carga
|================================================================================|  y = 560 superficie
|                                                                                |
+--------------------------------------------------------------------------------+
```

- **Fondo:** negro `#000` con 60 estrellas fijas de 1–2 px en `--ink-faint` `#4a4f70`, reubicadas al azar en cada `reset()`.
- **Guías de carril:** una línea horizontal de 1 px en `--line` `rgba(0, 245, 255, 0.18)` a la altura del centro de cada fila viva, con pequeñas flechas `›` o `‹` de 6 px cada 120 px que indican el sentido (sin glow). Ayudan a leer las cintas.
- **Superficie:** línea de 2 px en `y = 560` en `--line`.
- **Cañón:** cyan `#00f5ff` con glow 12, base trapezoidal de 48×14 px y cañón de 8×10 px (48×24, base en `y = 552`). Al recibir un impacto, magenta 150 ms y parpadeo 1,5 s (alfa 0,35 / 1 cada 100 ms).
- **Anillo de carga:** arco de radio 22 px alrededor del centro del cañón, de 3 px de grosor, que se llena en sentido horario de 0 a 700 ms. Color por nivel: `--ink` `#e6e9ff` (dardo), cyan (lanza, desde 300 ms), magenta `#ff006e` (lanza plena, a 700 ms). A carga completa el anillo late (grosor 3 ↔ 5 px, 200 ms). Glow 8 del color del nivel. Dos marcas fijas de 4 px en las posiciones de 300 y 700 ms.
- **Dardo:** 3×14 px en `--ink` con glow cyan 8.
- **Lanza:** 4×36 px en cyan con glow 10.
- **Lanza plena:** 6×56 px con degradado vertical de magenta (punta) a amarillo `#f5ff00` (cola), glow magenta 14, y una estela de 3 rectángulos que se desvanecen detrás (sin glow).
- **Dron:** hexágono plano de 28×24 px verde `#00ff88` (contorno de 2 px y relleno al 25 %) con visor negro de 12×3 px. Glow 8.
- **Blindado:** rombo de 30×26 px cyan con rombo interior de 16×14 px; tras perder 1 de vida el interior desaparece y el contorno pasa a discontinuo. Glow 8.
- **Emisor:** triángulo invertido de 28×24 px violeta `#aa00ff` con núcleo amarillo de radio 3; en aviso crece a radio 6 y parpadea cada 75 ms.
- **Disparo enemigo:** 4×12 px naranja `#ff7700`, sin glow. Al ser borrado por una lanza plena, un destello de 4 px en `--ink` de 100 ms.
- **Aviso de perforación:** al destruir el 2.º enemigo o siguientes con el mismo tiro, aparece `×2`, `×4`, `×8`, `×16` o `×32` en `14px monospace` amarillo sobre el enemigo, que sube 20 px y se desvanece en 500 ms, sin glow.
- **Explosión:** 8 partículas de 3 px del color del enemigo, a 120 px/s, 300 ms, sin glow.
- **Materialización:** alfa de 0 a 1 en 600 ms al aparecer cada oleada.

**Cover:** se mantiene `cover-invaders` tal como está en `app/globals.css`: degradado vertical `#001a3a` → `#0a0a18`, dos filas de cuatro puntos (verde y magenta) y un punto cyan mayor abajo, con `drop-shadow` verde. Las dos filas sobre el cañón sirven también para LANZA.

## 9. Referencias de género

- **Fixed shooter clásico de finales de los 70:** cañón horizontal, disparo vertical, formación que baja, fin al llegar al suelo. No toma su marcha lateral en conjunto, sus barreras, su nave bonus ni sus siluetas de criaturas.
- **Disparo cargado:** muchos shooters tienen un tiro que se carga manteniendo el botón; aquí es el único disparo y su valor está en atravesar, no en el daño.
- **Carriles que corren en sentidos opuestos:** vienen de los juegos de cruzar carriles, pero aquí los carriles son el blanco, no el obstáculo. Se diferencia de RANARIA (`ranaria`) en que el jugador no cruza nada: dispara desde abajo.
- **Perforación y "colateral":** la idea de valorar un tiro por cuántos enemigos atraviesa viene de los juegos de puntería y física; aquí es exponencial para que el leaderboard la premie.

## 10. Costo estimado

**M.** La entrada es la parte delicada: distinguir mantener y soltar ESPACIO, ignorar la pulsación de inicio, cancelar la carga en pausa, `blur` y al perder una vida, y esperar a que el proyectil desaparezca. Las filas con bucle (posición módulo 840) y la perforación con un conjunto de enemigos ya tocados por el tiro son sencillas, pero hay que asegurar que un proyectil de 56 px a 820 px/s no toque dos veces al mismo enemigo ni se salte uno (sub-pasos de 4 ms). El dibujo del anillo de carga y de las guías de carril es el resto del trabajo.

## 11. Preguntas abiertas

- **Tiempos de carga:** 300 ms para la lanza y 700 ms para la plena. Si la plena resulta demasiado fuerte, se puede subir a 900 ms o limitar su perforación a 6.
- **Movimiento al cargar:** a la mitad de velocidad. Alternativa: inmóvil al cargar, más arriesgado.
- **Un solo proyectil en pantalla:** elegí uno, con 150 ms de recarga. Con dos, el juego sería más fácil y menos de timing.
- **Bucle de las filas:** los enemigos dan la vuelta por los bordes. Alternativa: rebotan en los bordes y cambian de sentido (alineaciones más predecibles).
- **Nombre:** el título del catálogo se queda como `INVASORES`; LANZA es el nombre de la variante. Si se quiere `INVASORES: LANZA`, la migración también cambiaría `title`.
- **Textos del catálogo:** se dejan iguales. Se podría añadir al `long` una frase sobre la carga ("carga el disparo y atraviesa filas enteras").
- **Invasión = fin inmediato** aunque queden vidas, como en las otras variantes.
- **Vida extra cada 20.000 puntos (máx. 5):** con la perforación exponencial se llega antes que en las otras variantes; se podría subir a 30.000.
- **Cover:** se conserva `cover-invaders`; uno con carriles sería un cambio de `app/globals.css` fuera de esta spec.
