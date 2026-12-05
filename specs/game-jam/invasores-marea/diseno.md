# Diseño — INVASORES · variante MAREA

> **Game jam:** SHOOTER · fixed shooter por oleadas
> **Fecha:** 2026-12-04
> **Carpeta:** `specs/game-jam/invasores-marea/`
> **Id de catálogo al implementar:** `invasores` (fila existente, SHOOTER, `cover-invaders`, color green, `sort_order` 5)
> **Costo:** S/M

## 1. Pitch

**Cada disparo que acierta empuja la invasión hacia arriba: la altura de la formación es tu multiplicador.**

La formación enemiga baja de forma continua, sin pasos ni pausas, como una marea que sube por la pantalla al revés. Cada impacto la hace retroceder unos píxeles. La pantalla está dividida en cuatro franjas (×4, ×3, ×2, ×1) y cada enemigo destruido vale más cuanto más arriba está el frente de la formación en ese momento. Jugar bien no es solo matar rápido: es mantener la marea lejos del suelo, eligiendo a quién disparar para que el frente suba. Al limpiar la oleada, la distancia que quedaba hasta la superficie se cobra como bonus.

## 2. Cómo interpreta el tema

El fixed shooter por oleadas se define por la presión de una formación que desciende. MAREA convierte esa presión en un recurso visible y negociable: la altura de la formación ya no es solo un temporizador de derrota, es el multiplicador de la puntuación. El cañón sigue fijo en la parte inferior, se mueve solo en horizontal y dispara hacia arriba; los enemigos llegan en oleadas cada vez más grandes y rápidas, y si tocan la superficie la partida termina. Cumple al pie de la letra el texto del catálogo de `invasores` ("Olas de pixeles hostiles descienden formación tras formación… antes de que toquen la superficie").

## 3. Loop de juego

- **Primeros 10 segundos:** la oleada 1 (18 enemigos en 3 filas) se materializa arriba. El jugador mueve el cañón, mantiene ESPACIO y ve que cada enemigo destruido hace saltar la formación hacia arriba. Las cifras `×4` a `×1` en el borde derecho le dicen dónde está ganando más.
- **Primer minuto:** descubre que matar la fila inferior primero sube el frente de golpe (el frente es el enemigo vivo más bajo), y que los Blindados cyan aguantan dos impactos pero también empujan con el primero. Esquiva los disparos naranjas y aprende el aviso de los Emisores violeta (su núcleo late antes de disparar). Limpia 2–3 oleadas.
- **A los 5 minutos (oleadas 8–11):** formaciones de 9×5 y 10×6 que bajan a 27–35 px/s, disparos enemigos cada 0,6–0,8 s. El empuje ya no alcanza para frenar la marea si se falla: la decisión es entre limpiar columnas laterales (menos amenaza) o la fila inferior (más multiplicador) mientras se esquiva. La superficie late en magenta cuando el frente entra en la franja ×1.

## 4. Mecánicas

| Mecánica                 | Regla                                                                                                                                                     | Propósito                                                                  |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Descenso continuo        | La formación baja a `min(10 + 2,5 × (oleada − 1), 40)` px/s, sin pasos.                                                                                   | Presión constante y legible; no copia la marcha por pasos del clásico.     |
| Empuje (retroceso)       | Destruir un enemigo sube la formación 9 px; un impacto que no destruye (Blindado) la sube 4 px. El origen de la formación no sube por encima de `y = 50`. | Convierte la precisión en altura: disparar bien es defenderse.             |
| Franjas de multiplicador | Según el borde inferior del enemigo vivo más bajo (`frontY`): `< 240` ×4, `< 340` ×3, `< 440` ×2, resto ×1.                                               | Recompensa mantener la marea lejos; da una decisión de orden de tiro.      |
| Vaivén                   | La formación oscila en horizontal con amplitud 80 px y período `max(5000 − 200 × (oleada − 1), 2600)` ms.                                                 | Obliga a reposicionarse; evita columnas estáticas que se puedan "campear". |
| Tipos de enemigo         | Dron (verde, 1 impacto, 10), Blindado (cyan, 2 impactos, 20), Emisor (violeta, 1 impacto, 30, dispara más y avisa 300 ms antes).                          | Prioridades de tiro distintas sin reglas complicadas.                      |
| Fuego enemigo            | Un disparo cada `max(1300 − 70 × (oleada − 1), 460)` ms desde un enemigo al azar (Emisores pesan ×3). Velocidad `min(220 + 12 × (oleada − 1), 364)` px/s. | Obliga a moverse y a no quedarse bajo la formación.                        |
| Bonus de contención      | Al destruir el último enemigo de la oleada: `floor((530 − frontY) / 10) × 10 × oleada`.                                                                   | Premia terminar la oleada con la marea alta; desempata.                    |
| Vidas                    | 3 al empezar; +1 cada 20.000 puntos, máximo 5. Un impacto quita 1 vida y da 1,5 s de invulnerabilidad.                                                    | Partidas de varios minutos; errores de esquiva no son fatales.             |
| Invasión                 | Si `frontY ≥ 530`, la partida termina en el acto, con las vidas que queden.                                                                               | Cumple el texto del catálogo; la marea es la amenaza principal.            |

## 5. Puntuación

| Acción                          | Puntos                                     |
| ------------------------------- | ------------------------------------------ |
| Destruir un Dron                | `10 × franja × oleada`                     |
| Destruir un Blindado            | `20 × franja × oleada`                     |
| Destruir un Emisor              | `30 × franja × oleada`                     |
| Impacto sin destruir (Blindado) | 0 (solo empuja 4 px)                       |
| Limpiar la oleada (contención)  | `floor((530 − frontY) / 10) × 10 × oleada` |

`franja` es 4, 3, 2 o 1 según `frontY` en el momento del impacto, antes de aplicar el empuje. Tope de 9.999.999.

**Ejemplos (aproximados):**

- **Partida mediocre (~2.600 pts):** muere en la oleada 3 con la marea casi siempre en ×1–×2 (multiplicador medio 1,8). Oleadas 1 y 2: 18 enemigos × 15 de base media × 1,8 × oleada ≈ 490 + 970; bonus de contención ≈ 300; mitad de la oleada 3 ≈ 850.
- **Partida buena (~45.000 pts):** llega a la oleada 8 con multiplicador medio 2,5. Suma de `enemigos × oleada` de la 1 a la 7 = 896; × 15 × 2,5 ≈ 33.600; bonus ≈ 5.000; parte de la oleada 8 ≈ 6.000.
- **Partida excelente (~290.000 pts):** llega a la oleada 15 con multiplicador medio 3,2. Suma de `enemigos × oleada` de la 1 a la 14 = 5.306; × 15 × 3,2 ≈ 254.700; bonus ≈ 30.000; parte de la oleada 15.

**Por qué no hay empates en el primer puesto:** cada muerte vale distinto según la franja en ese instante, el bonus de contención depende de la altura exacta del último enemigo en pasos de 10 px y todo se multiplica por la oleada. No existe un máximo alcanzable: las oleadas no terminan y desde la 13 la dificultad está al tope, así que dos jugadores de primer nivel casi nunca terminan con la misma cifra.

## 6. Curva de dificultad

| Oleada | Formación (col × fil = enemigos) | Descenso (px/s) | Período vaivén (ms) | Intervalo de fuego (ms) | Velocidad disparo enemigo (px/s) |
| ------ | -------------------------------- | --------------- | ------------------- | ----------------------- | -------------------------------- |
| 1      | 6 × 3 = 18                       | 10              | 5000                | 1300                    | 220                              |
| 2      | 6 × 3 = 18                       | 12,5            | 4800                | 1230                    | 232                              |
| 3      | 7 × 3 = 21                       | 15              | 4600                | 1160                    | 244                              |
| 4      | 7 × 4 = 28                       | 17,5            | 4400                | 1090                    | 256                              |
| 5      | 8 × 4 = 32                       | 20              | 4200                | 1020                    | 268                              |
| 6      | 8 × 4 = 32                       | 22,5            | 4000                | 950                     | 280                              |
| 7      | 9 × 5 = 45                       | 25              | 3800                | 880                     | 292                              |
| 8      | 9 × 5 = 45                       | 27,5            | 3600                | 810                     | 304                              |
| 9      | 10 × 5 = 50                      | 30              | 3400                | 740                     | 316                              |
| 10     | 10 × 6 = 60                      | 32,5            | 3200                | 670                     | 328                              |
| 11     | 10 × 6 = 60                      | 35              | 3000                | 600                     | 340                              |
| 12     | 10 × 6 = 60                      | 37,5            | 2800                | 530                     | 352                              |
| 13+    | 10 × 6 = 60                      | 40 (tope)       | 2600 (tope)         | 460 (tope)              | 364 (tope)                       |

Fórmulas: columnas `min(6 + floor((oleada − 1) / 2), 10)`, filas `min(3 + floor((oleada − 1) / 3), 6)`. Composición por fila (de arriba abajo): fila 0 Emisores; fila 1 Blindados; fila 2 Blindados desde la oleada 6 (Drones antes); el resto, Drones.

## 7. Controles

| Tecla          | `ready`            | `playing`                                                              | Pausa / `gameover`                            |
| -------------- | ------------------ | ---------------------------------------------------------------------- | --------------------------------------------- |
| `←` / `A`      | —                  | Mover a la izquierda (mantener)                                        | —                                             |
| `→` / `D`      | —                  | Mover a la derecha (mantener)                                          | —                                             |
| `ESPACIO`      | Empezar la partida | Disparar (mantener = disparo continuo cada 220 ms, máx. 2 en pantalla) | Acción por defecto (botón enfocado del modal) |
| `P` / `Escape` | —                  | Pedir pausa (`onPauseToggle`)                                          | Pedir reanudar (pausa)                        |

Línea de controles de la pantalla de inicio: `← → / A D MOVER · ESPACIO DISPARAR · P PAUSA`.

## 8. Dirección visual

Mockup del canvas de 800×600 en `playing` (oleada 4, frente en la franja ×3):

```
+--------------------------------------------------------------------------------+
|   .            .                  .                     .               .      |
|            ▽     ▽     ▽     ▽     ▽     ▽     ▽                               |  <- Emisores (violeta)
|            ◇     ◇     ◇     ◇     ◇     ◇     ◇                               |  <- Blindados (cyan)
|            ⬡     ⬡     ⬡     ⬡     ⬡     ⬡     ⬡                               |  <- Drones (verde)
|  - - - - - ⬡ - - - - - ⬡ - - - ⬡ - - - - - ⬡ - - - - - - - - - - - - - - -  ×4 |  y = 240
|                  :                    |                                        |
|                  :  (disparo enemigo) |  (disparo propio)                       |
|  - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -  ×3 |  y = 340
|                                       |                                        |
|  - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -  ×2 |  y = 440
|                                                                             ×1 |
|                                      _/^\_                                    |  <- cañón (cyan), base y = 552
|================================================================================|  y = 560 superficie
|                                                                                |
+--------------------------------------------------------------------------------+
```

- **Fondo:** negro `#000` con 60 estrellas fijas de 1–2 px en `--ink-faint` `#4a4f70`, reubicadas al azar en cada `reset()`.
- **Líneas de franja:** horizontales discontinuas (8 px trazo, 8 px hueco) en `y = 240`, `340` y `440`, color `--line` `rgba(0, 245, 255, 0.18)`, 1 px, sin glow. Etiquetas `×4`, `×3`, `×2`, `×1` en `14px monospace`, `--ink-faint`, alineadas a la derecha en `x = 790`, centradas en cada franja. La etiqueta de la franja actual del frente se dibuja en `--ink` `#e6e9ff`.
- **Superficie:** línea de 2 px en `y = 560` en `--line`. Cuando `frontY ≥ 440` late entre `--line` y magenta `#ff006e` con período de 500 ms (aviso de invasión).
- **Cañón:** cyan `#00f5ff`, glow `shadowBlur` 12. Base trapezoidal de 48×14 px y cañón central de 8×10 px; total 48×24, con la base inferior en `y = 552`. Al recibir un impacto, se dibuja en magenta durante 150 ms; durante la invulnerabilidad parpadea (alfa 0,35 / 1 cada 100 ms).
- **Disparo propio:** rectángulo de 3×14 px en `--ink` con glow cyan 8.
- **Dron:** hexágono plano de 28×24 px, contorno de 2 px verde `#00ff88` con relleno verde al 25 %, una franja "visor" horizontal de 12×3 px en negro en el centro. Glow 8.
- **Blindado:** rombo de 30×26 px cyan con un rombo interior (escudo) de 16×14. El primer impacto borra el rombo interior y el exterior pasa a trazo discontinuo. Glow 8.
- **Emisor:** triángulo invertido de 28×24 px violeta `#aa00ff` con un núcleo circular amarillo `#f5ff00` de radio 3. Antes de disparar (300 ms) el núcleo crece a radio 6 y parpadea. Glow 8 solo en el contorno.
- **Disparo enemigo:** rectángulo de 4×12 px naranja `#ff7700`, sin glow.
- **Empuje:** cada muerte dibuja durante 150 ms una tenue flecha `^` de 10 px en `--ink-faint` encima de la formación (sin glow), para que el retroceso se lea.
- **Explosión:** 8 partículas cuadradas de 3 px del color del enemigo, que se alejan a 120 px/s y se desvanecen en 300 ms, sin glow.
- **Materialización:** al empezar cada oleada, los enemigos aparecen con alfa de 0 a 1 en 600 ms.

**Cover:** se mantiene `cover-invaders` tal como está en `app/globals.css`: degradado vertical `#001a3a` → `#0a0a18`, dos filas de cuatro puntos (verde arriba, magenta abajo) y un punto cyan mayor abajo al centro (el cañón), con `drop-shadow` verde. Encaja con MAREA (formación arriba, cañón abajo) y no copia ningún sprite.

## 9. Referencias de género

- **Fixed shooter clásico de finales de los 70:** de él toma el cañón horizontal fijo, el disparo vertical y la formación que baja. Se diferencia en todo lo que lo identifica: no hay marcha lateral por pasos que acelera, ni barreras destructibles, ni nave misteriosa que cruza arriba, ni siluetas de criaturas pixeladas; los enemigos son formas geométricas neón.
- **Juegos de "tira y afloja" (tug-of-war):** la idea de que cada acierto empuja una línea de frente viene de ahí, aplicada a un shooter.
- **Multiplicadores por zona/riesgo:** comunes en shooters de puntuación, aquí atados a la altura de la formación, no a la cercanía del jugador al enemigo.
- No hay picados en formación, captura de nave ni etapas de bonus, que identifican a los shooters de formaciones de principios de los 80.

## 10. Costo estimado

**S/M.** La formación es una grilla con un origen (`originX` con vaivén, `originY` con descenso y empuje), así que mover 60 enemigos es sumar un offset. Lo más delicado es el equilibrio entre descenso y empuje (que la oleada 13 sea dura pero no imposible) y las colisiones del disparo propio a 640 px/s, que se resuelven con sub-pasos de 4 ms. No hay IA, rutas ni estados por enemigo más allá de la vida y el aviso del Emisor.

## 11. Preguntas abiertas

- **Nombre:** el título del catálogo se queda como `INVASORES` y MAREA es solo el nombre de la variante. Si se prefiere mostrar `INVASORES: MAREA` o un título propio, la migración también cambiaría `title`.
- **Textos del catálogo:** se dejan iguales porque el juego los cumple. Se podría añadir al `long` una frase sobre el empuje ("cada impacto los hace retroceder").
- **Invasión = fin inmediato:** elegí que la invasión termine la partida aunque queden vidas. Alternativa: perder una vida y reiniciar la oleada arriba.
- **Empuje:** 9 px por muerte y 4 px por impacto. Si en las pruebas la oleada 13 resulta imposible, la primera palanca es subir el empuje a 11 px, no bajar la velocidad.
- **Vida extra cada 20.000 puntos (máx. 5):** se puede quitar si se quiere un juego más seco.
- **Disparo continuo manteniendo ESPACIO:** elegí cadencia de 220 ms con 2 disparos en pantalla. Alternativa: un solo disparo en pantalla, más clásico y más exigente.
- **Cover:** se conserva `cover-invaders`. Si se quisiera reflejar las franjas, sería un cambio en `app/globals.css` fuera de esta spec.
