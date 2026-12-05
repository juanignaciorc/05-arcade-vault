# Juegos y sus skins (temas)

_Última actualización: 2026-12-05 · mantenido por el agente `skin-designer`_

Todo juego **jugable** (registrado en `PLAYABLE_GAMES`, `components/games/registry.ts`) debe tener al menos 3 skins y todas deben verse bien en modo oscuro:

- `classic` — **CLÁSICO** (default): la paleta actual del juego (`COLORS` en `lib/<game>/constants.ts`).
- `neon` — **NEÓN**: paleta del Vault saturada con glow.
- `retro` — **RETRO**: paleta limitada (4–6 colores), tonos fósforo/CRT, sin glow.

Las paletas viven en `lib/<game>/skins.ts`. Los mínimos de contraste están en `.claude/agents/skin-designer.md` (sección 4).

Estados: `ok` (existe y pasó el contraste medido) · `falta` · `contraste-bajo` · `pendiente-spec`.

## Estado actual

> Sistema de skins implementado (SPEC 10): contrato en `lib/skins.ts`, selector en `components/SkinPicker.tsx`. **ROCAS**, **RANARIA**, **INVASORES**, **DUELO PIXEL** y **GLOTÓN** tienen sus 3 skins medidas. TETRIS, BLOCK BUSTER y SNAKE: pendientes de una spec siguiente.

| Juego                         | Motor               | classic        | neon  | retro | Contraste peor caso                                                  | Notas                                                                                                                                                                                                                                                                                                       |
| ----------------------------- | ------------------- | -------------- | ----- | ----- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ROCAS (`rocas`)               | `lib/asteroids/`    | ok             | ok    | ok    | neon power-up/llama `#ff006e` sobre `#0a0a0f` = 5,15:1 (mín. 4,5:1)  | classic: partículas `#ff006e` 5,48:1 (sobre el rango de decoración), excepción aceptada por fidelidad 1:1. retro: verde fósforo, 5 colores, pares separados por luminancia (mín. 1,51:1). Sin colores hardcodeados en el motor.                                                                             |
| TETRIS (`tetris`)             | `lib/tetris/`       | pendiente-spec | falta | falta | —                                                                    | sin `skins.ts`                                                                                                                                                                                                                                                                                              |
| BLOCK BUSTER (`block-buster`) | `lib/block-buster/` | pendiente-spec | falta | falta | —                                                                    | sin `skins.ts`                                                                                                                                                                                                                                                                                              |
| SNAKE (`snake`)               | `lib/snake/`        | pendiente-spec | falta | falta | —                                                                    | sin `skins.ts`                                                                                                                                                                                                                                                                                              |
| RANARIA (`ranaria`)           | `lib/ranaria/`      | ok             | ok    | ok    | neon barra de tiempo baja `#ff006e` sobre orilla `#061a10` = 4,71:1 (mín. 4,5:1) | SPEC 12. Rana ≥ 14,1:1 contra las 4 zonas en las 3 skins. retro: verde fósforo, 4 tonos + 4 fondos de zona (8 colores, compromiso: las zonas necesitan fondos distintos); rana y camión comparten `#d8ffdb` (se distinguen por forma). Pares justos por tono (30°): classic rana/nenúfar, neon furgón/camión. Sin colores hardcodeados en el motor. |
| INVASORES (`invasores`)       | `lib/invasores/`    | ok             | ok    | ok    | classic emisor `#b026ff` sobre `#000000` = 4,57:1 (mín. 4,5:1) | SPEC 14. Cañón ≥ 15,5:1 en las 3 skins. retro: verde fósforo, 6 colores; escudo corregido `#9ff0a8` → `#d8ffdb` (se confundía con el dron, 1,27:1); escudo, cañón y disparo comparten `#d8ffdb` (se distinguen por forma y posición). Pares justos por tono (30°): classic dron/escudo, neon dron/emisor. Sin colores hardcodeados en el motor. |
| DUELO PIXEL (`duelo-pixel`)   | `lib/duelo-pixel/`  | ok             | ok    | ok    | neon paleta CPU `#ff006e` sobre `#0a0a0f` = 5,15:1 (mín. 4,5:1) | SPEC 15. Paleta del jugador ≥ 15,5:1 en las 3 skins. retro: verde fósforo, 6 colores; corregidos `flash` `#6fdc80` → `#2e9e45` (era idéntico a la paleta CPU: el golpe de la CPU no destellaba) y `line` `#163f20` → `#143a1d` (vs red 1,48 → 1,58:1). Pelota y paleta del jugador comparten `#d8ffdb` en retro (se distinguen por forma). Pares justos por tono: classic/neon `flash` (`#e6e9ff`) vs paleta del jugador (1,13 y 1,10:1 de luminancia, pasan por tono). Sin colores hardcodeados en el motor. |
| GLOTÓN (`gloton`)             | `lib/gloton/`       | ok             | ok    | ok    | classic contorno de pared `#b026ff` sobre `#000000` = 4,57:1 (4,37:1 sobre el relleno de pared; mín. 4,5:1) | SPEC 16. Glotón ≥ 18:1 en las 3 skins; ojos ≥ 5,15:1 sobre cada espectro. neon: corregidos `core` `#00ff88` → `#e6e9ff` (era idéntico al espectro errante) y `dot` `#e6e9ff` → `#b4b8d8` (separado del núcleo 1,62:1 y del espectro vulnerable 1,83:1). retro: verde fósforo, reducido de 9 a 6 colores; los 4 espectros comparten `#6fdc80` (antes cazador y errante quedaban a 1,11/1,14:1 del glotón; ahora 1,57:1, y vulnerable 2,01:1). Pares justos por tono: classic emboscador/espejo (30°), neon espejo/vulnerable (36°). classic vulnerable/punto 1,33:1 aceptado por forma y tamaño. Sin colores hardcodeados en el motor. |

## Juegos jugables a cubrir

| Juego                         | Motor               | Paleta base                                 |
| ----------------------------- | ------------------- | ------------------------------------------- |
| ROCAS (`rocas`)               | `lib/asteroids/`    | `lib/asteroids/skins.ts` (migrada, SPEC 10) |
| TETRIS (`tetris`)             | `lib/tetris/`       | `lib/tetris/constants.ts` (`COLORS`)        |
| BLOCK BUSTER (`block-buster`) | `lib/block-buster/` | `lib/block-buster/constants.ts` (`COLORS`)  |
| SNAKE (`snake`)               | `lib/snake/`        | `lib/snake/constants.ts` (`COLORS`)         |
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
