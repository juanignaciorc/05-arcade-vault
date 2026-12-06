# Juegos y sus skins (temas)

_Última actualización: 2026-12-05 · mantenido por el agente `skin-designer`_

Todo juego **jugable** (registrado en `PLAYABLE_GAMES`, `components/games/registry.ts`) debe tener al menos 3 skins y todas deben verse bien en modo oscuro:

- `classic` — **CLÁSICO** (default): la paleta actual del juego (`COLORS` en `lib/<game>/constants.ts`).
- `neon` — **NEÓN**: paleta del Vault saturada con glow.
- `retro` — **RETRO**: paleta limitada (4–6 colores), tonos fósforo/CRT, sin glow.

Las paletas viven en `lib/<game>/skins.ts`. Los mínimos de contraste están en `.claude/agents/skin-designer.md` (sección 4).

Estados: `ok` (existe y pasó el contraste medido) · `falta` · `contraste-bajo` · `pendiente-spec`.

## Estado actual

> Sistema de skins implementado (SPEC 10): contrato en `lib/skins.ts`, selector en `components/SkinPicker.tsx`. Los 8 juegos jugables tienen sus 3 skins medidas: **ROCAS**, **TETRIS**, **BLOCK BUSTER**, **SNAKE** (SPEC 17), **RANARIA**, **INVASORES**, **DUELO PIXEL** y **GLOTÓN**.

| Juego                         | Motor               | classic        | neon  | retro | Contraste peor caso                                                  | Notas                                                                                                                                                                                                                                                                                                       |
| ----------------------------- | ------------------- | -------------- | ----- | ----- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ROCAS (`rocas`)               | `lib/asteroids/`    | ok             | ok    | ok    | neon power-up/llama `#ff006e` sobre `#0a0a0f` = 5,15:1 (mín. 4,5:1)  | classic: partículas `#ff006e` 5,48:1 (sobre el rango de decoración), excepción aceptada por fidelidad 1:1. retro: verde fósforo, 5 colores, pares separados por luminancia (mín. 1,51:1). Sin colores hardcodeados en el motor.                                                                             |
| TETRIS (`tetris`) | `lib/tetris/` | ok | ok | ok | neon pieza S `#ff66aa` sobre `#0a0a0f` = 7,27:1 (mín. 7:1, cualquier pieza puede ser la activa) | SPEC 17. Fantasma compuesto (`ghostAlpha` 0,3): neon 1,62–2,47, retro 1,62–2,47; grilla/borde neon 1,60/2,49, retro 1,57/2,48. classic = `COLORS` de `origin/master` 1:1 con excepciones aceptadas: T `#aa00ff` 4,15, Z 5,48 y J 4,75 bajo 7:1; fantasma 0,2 → 1,12–1,60, grilla 1,11 y borde 1,40 bajo 1,5. retro: verde fósforo, 6 colores; I/T/L, O/S y Z/J comparten tono (por forma), pares espejo S/Z y J/L en tonos distintos. Par justo neon O/T (30°). Sin colores ni constantes de estilo en motor/puente. |
| BLOCK BUSTER (`block-buster`) | `lib/block-buster/` | ok | ok | ok | retro bloques red/magenta `#268c3e` sobre `#050a06` = 4,66:1 (mín. 4,5:1) | SPEC 17. Paleta ≥ 14,7:1 y pelota ≥ 16,4:1 en las 3 skins. neon peor bloque yellow `#ff006e` 5,15. classic = `COLORS` 1:1 (glow 8/14/12) con excepciones aceptadas: bloque magenta `#aa00ff` 4,15 y paleta = bloque cyan (por forma/posición). retro: 5 colores; 4 tonos de bloque colorean el grafo de adyacencias de los 5 niveles (12 pares vecinos, mín. 1,57); paleta = pelota = bloques cyan/green (por forma/posición). Pares justos neon: paleta/red 30°, magenta/gray 41°. Sin colores ni constantes de estilo en motor/puente. |
| SNAKE (`snake`) | `lib/snake/` | ok | ok | ok | retro bonus `#268c3e` sobre `#050a06` = 4,66:1 (mín. 4,5:1) | SPEC 17. Cabeza ≥ 17,4:1; cabeza chocada neon 8,48 / retro 7,35; cola compuesta (`tailAlpha`) neon 0,6 → 5,58, retro 0,65 → 5,32; grilla (`gridAlpha` 0,7) neon 1,78, retro 1,76. classic = `COLORS` 1:1 (headGlow = snake, glow 14/12) con excepciones aceptadas: cola 0,45 → 3,52, chocada `#ff006e` 5,48, grilla 0,35 → 1,24. retro: 6 colores, pares con significado separados ≥ 1,57 por luminancia; informativo: extremo de cola vs núcleo/bonus 1,38/1,14 (por forma). Sin colores ni constantes de estilo en motor/puente. |
| RANARIA (`ranaria`)           | `lib/ranaria/`      | ok             | ok    | ok    | neon barra de tiempo baja `#ff006e` sobre orilla `#061a10` = 4,71:1 (mín. 4,5:1) | SPEC 12. Rana ≥ 14,1:1 contra las 4 zonas en las 3 skins. retro: verde fósforo, 4 tonos + 4 fondos de zona (8 colores, compromiso: las zonas necesitan fondos distintos); rana y camión comparten `#d8ffdb` (se distinguen por forma). Pares justos por tono (30°): classic rana/nenúfar, neon furgón/camión. Sin colores hardcodeados en el motor. |
| INVASORES (`invasores`)       | `lib/invasores/`    | ok             | ok    | ok    | classic emisor `#b026ff` sobre `#000000` = 4,57:1 (mín. 4,5:1) | SPEC 14. Cañón ≥ 15,5:1 en las 3 skins. retro: verde fósforo, 6 colores; escudo corregido `#9ff0a8` → `#d8ffdb` (se confundía con el dron, 1,27:1); escudo, cañón y disparo comparten `#d8ffdb` (se distinguen por forma y posición). Pares justos por tono (30°): classic dron/escudo, neon dron/emisor. Sin colores hardcodeados en el motor. |
| DUELO PIXEL (`duelo-pixel`)   | `lib/duelo-pixel/`  | ok             | ok    | ok    | neon paleta CPU `#ff006e` sobre `#0a0a0f` = 5,15:1 (mín. 4,5:1) | SPEC 15. Paleta del jugador ≥ 15,5:1 en las 3 skins. retro: verde fósforo, 6 colores; corregidos `flash` `#6fdc80` → `#2e9e45` (era idéntico a la paleta CPU: el golpe de la CPU no destellaba) y `line` `#163f20` → `#143a1d` (vs red 1,48 → 1,58:1). Pelota y paleta del jugador comparten `#d8ffdb` en retro (se distinguen por forma). Pares justos por tono: classic/neon `flash` (`#e6e9ff`) vs paleta del jugador (1,13 y 1,10:1 de luminancia, pasan por tono). Sin colores hardcodeados en el motor. |
| GLOTÓN (`gloton`)             | `lib/gloton/`       | ok             | ok    | ok    | classic contorno de pared `#b026ff` sobre `#000000` = 4,57:1 (4,37:1 sobre el relleno de pared; mín. 4,5:1) | SPEC 16. Glotón ≥ 18:1 en las 3 skins; ojos ≥ 5,15:1 sobre cada espectro. neon: corregidos `core` `#00ff88` → `#e6e9ff` (era idéntico al espectro errante) y `dot` `#e6e9ff` → `#b4b8d8` (separado del núcleo 1,62:1 y del espectro vulnerable 1,83:1). retro: verde fósforo, reducido de 9 a 6 colores; los 4 espectros comparten `#6fdc80` (antes cazador y errante quedaban a 1,11/1,14:1 del glotón; ahora 1,57:1, y vulnerable 2,01:1). Pares justos por tono: classic emboscador/espejo (30°), neon espejo/vulnerable (36°). classic vulnerable/punto 1,33:1 aceptado por forma y tamaño. Sin colores hardcodeados en el motor. |

## Juegos jugables a cubrir

| Juego                         | Motor               | Paleta base                                 |
| ----------------------------- | ------------------- | ------------------------------------------- |
| ROCAS (`rocas`)               | `lib/asteroids/`    | `lib/asteroids/skins.ts` (migrada, SPEC 10) |
| TETRIS (`tetris`)             | `lib/tetris/`       | `lib/tetris/skins.ts` (migrada, SPEC 17)    |
| BLOCK BUSTER (`block-buster`) | `lib/block-buster/` | `lib/block-buster/skins.ts` (migrada, SPEC 17) |
| SNAKE (`snake`)               | `lib/snake/`        | `lib/snake/skins.ts` (migrada, SPEC 17)     |
| RANARIA (`ranaria`)           | `lib/ranaria/`      | `lib/ranaria/skins.ts` (nace con skins, SPEC 12) |
| INVASORES (`invasores`)       | `lib/invasores/`    | `lib/invasores/skins.ts` (nace con skins, SPEC 14) |
| DUELO PIXEL (`duelo-pixel`)   | `lib/duelo-pixel/`  | `lib/duelo-pixel/skins.ts` (nace con skins, SPEC 15) |
| GLOTÓN (`gloton`)             | `lib/gloton/`       | `lib/gloton/skins.ts` (nace con skins, SPEC 16) |

Ya no quedan juegos simulados en el catálogo: todos son jugables.

## Historial

- 2026-12-05: archivo creado. Sin skins implementadas.
- 2026-12-05: auditoría de ROCAS; escrita `specs/10-skins-por-juego.md` (Draft) con el sistema de skins y las 3 paletas de ROCAS. Sin código todavía.
- 2026-12-05: SPEC 10 implementada; re-medidas las paletas reales de `lib/asteroids/skins.ts`: coinciden con la spec y pasan. ROCAS → ok en las 3 skins.
- 2026-12-05: auditoría tras SPEC 12 (RANARIA jugable). RANARIA → ok en las 3 skins, sin correcciones; ROCAS re-medido sin cambios. Capturas en `.playwright/screenshots/skins/ranaria-{classic,neon,retro}.png`.
- 2026-12-05: auditoría tras SPEC 14 (INVASORES jugable). INVASORES → ok en las 3 skins tras corregir el escudo retro (`#9ff0a8` → `#d8ffdb`). ROCAS y RANARIA sin cambios en esta rama. Sin capturas (no había dev server).
- 2026-12-05: auditoría tras SPEC 15 (DUELO PIXEL jugable). DUELO PIXEL → ok en las 3 skins tras corregir retro `flash` y `line`. ROCAS, RANARIA e INVASORES sin cambios en esta rama. Sin capturas (no había dev server).
- 2026-12-05: auditoría tras SPEC 16 (GLOTÓN jugable). GLOTÓN → ok en las 3 skins tras corregir neon `core` y `dot` y unificar los espectros retro en `#6fdc80`. ROCAS, INVASORES y DUELO PIXEL re-medidos sin cambios; RANARIA sin cambios en el archivo. Sin capturas (no había dev server).
- 2026-12-05: auditoría tras SPEC 17 (skins de TETRIS, BLOCK BUSTER y SNAKE). Los 3 → ok en las 3 skins, sin correcciones: los `skins.ts` reales coinciden con los ratios de la spec 17 (±0,01) y `classic` reproduce `COLORS` y las constantes de estilo de `origin/master` 1:1. Los otros 5 juegos re-medidos sin cambios. lint ok, tsc 0 errores. Sin capturas (no había dev server).
