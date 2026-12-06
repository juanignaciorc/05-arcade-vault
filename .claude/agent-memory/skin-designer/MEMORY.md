# Memoria — skin-designer

_Última actualización: 2026-12-05_

## Estado de skins por juego

Sistema de skins: **implementado** (SPEC 10) — `lib/skins.ts`, `components/SkinPicker.tsx` en `GamePlayer`. Aplica modo 3.2 (corregir solo en `skins.ts`). INVASORES (SPEC 14), DUELO PIXEL (SPEC 15) y GLOTÓN (SPEC 16) nacen con skins. TETRIS, BLOCK BUSTER y SNAKE migrados en SPEC 17 (rama `spec-17-skins-tetris-block-buster-snake`). Ya no quedan juegos simulados: los 8 jugables tienen sus 3 skins.

| Juego (id)                    | Motor               | classic        | neon  | retro |
| ----------------------------- | ------------------- | -------------- | ----- | ----- |
| ROCAS (`rocas`)               | `lib/asteroids/`    | ok             | ok    | ok    |
| TETRIS (`tetris`)             | `lib/tetris/`       | ok             | ok    | ok    |
| BLOCK BUSTER (`block-buster`) | `lib/block-buster/` | ok             | ok    | ok    |
| SNAKE (`snake`)               | `lib/snake/`        | ok             | ok    | ok    |
| RANARIA (`ranaria`)           | `lib/ranaria/`      | ok             | ok    | ok    |
| INVASORES (`invasores`)       | `lib/invasores/`    | ok             | ok    | ok    |
| DUELO PIXEL (`duelo-pixel`)   | `lib/duelo-pixel/`  | ok             | ok    | ok    |
| GLOTÓN (`gloton`)             | `lib/gloton/`       | ok             | ok    | ok    |

ROCAS: re-medido 2026-12-05, sin cambios. Peor caso: neon `powerUp/flame #ff006e` sobre `#0a0a0f` = 5.15:1.
Excepción aceptada: classic `particle #ff006e` = 5.48:1 (sobre rango decoración 1.5–3), por fidelidad 1:1; se desvanece con alfa.

RANARIA (SPEC 12, rama `spec-12-ranaria-juego-real`, sin commitear): auditado 2026-12-05. 20 claves idénticas en las 3 skins, sin literales de color en `engine.ts`/`entities.ts`/`constants.ts`/`RanariaGame.tsx`, `setSkin` valida id y marca `needsDraw`. Ratios del comentario de cabecera coinciden con mi medición. Peor caso: neon `timerLow #ff006e` sobre bank `#061a10` = 4.71:1. Sin correcciones.

INVASORES (SPEC 14, rama `spec-14-invasores-juego-real`): auditado 2026-12-05. 17 claves idénticas, sin literales de color en motor/bridge. Peor caso: classic `emitter #b026ff` sobre `#000` = 4.57:1. Corrección: retro `shield #9ff0a8 → #d8ffdb` (vs drone era 1.27:1 y 3°; ahora 1.57:1; retro baja a 6 colores). La tabla de paletas de la spec 14 quedó con el valor viejo.
Pares justos INVASORES: classic drone/shield (#00ff88/#00f5ff) y neon drone/emitter (#00f5ff/#00ff88) pasan solo por tono (30°). neon emitterCore #ff006e sobre relleno 25% del emisor verde = 2.81:1 (no exigido; hue 179°).
DUELO PIXEL (SPEC 15, rama `spec-15-duelo-pixel-juego-real`): auditado 2026-12-05. 11 claves idénticas, sin literales de color en motor/bridge, `setSkin` valida id. Peor caso: neon `cpu #ff006e` sobre `#0a0a0f` = 5.15:1. Correcciones retro: `flash #6fdc80 → #2e9e45` (era = cpu: el golpe de la CPU no destellaba; ahora 2.01 vs cpu, 3.16 vs player, 5.79 vs bg) y `line #163f20 → #143a1d` (vs net 1.48 → 1.58; vs bg 1.57). La tabla de paletas de la spec 15 quedó con los valores viejos.
GLOTÓN (SPEC 16, rama `spec-16-gloton-juego-real`): auditado 2026-12-05. 15 claves idénticas, sin literales de color en motor/bridge, `setSkin` valida id. Peor caso: classic `wall #b026ff` sobre `#000` = 4.57:1 (4.37 vs wallFill). Correcciones: neon `core #00ff88 → #e6e9ff` (era = wanderer) y `dot #e6e9ff → #b4b8d8` (vs core 1.62, vs fear 1.83); retro hunter/mirror/wanderer → `#6fdc80` (eran 9 colores y hunter/wanderer vs player 1.11/1.14). Cabecera corregida (decía peor neon fear 5.54; real hunter 5.15). La tabla de paletas de la spec 16 quedó con los valores viejos.
Pares justos GLOTÓN: classic ambusher/mirror 30°, neon mirror/fear 36°. Aceptado por forma: classic fear/dot 1.33 (rombo 22px vs punto 4px).
Pares justos DUELO PIXEL: classic/neon `flash #e6e9ff` vs player (1.13/1.10 lum, pasan por tono 50°/170° pero ink es poco saturado).

TETRIS (SPEC 17): auditado 2026-12-05 sobre `skins.ts` real. 10 claves idénticas, classic = `COLORS` + `HIGHLIGHT`/ghost 0.2/`GLOW` 8 de `origin/master` 1:1. Peor caso: neon pieza S `#ff66aa` = 7.27:1. Sin correcciones.
Excepciones classic TETRIS: T `#aa00ff` 4.15, Z 5.48, J 4.75 (<7); fantasma@0.2 1.12–1.60, grid 1.11, border 1.40 (<1.5). Par justo neon O/T 30°.
BLOCK BUSTER (SPEC 17): auditado 2026-12-05. 16 claves idénticas, classic = `COLORS` + highlight 0.45/shade 0.35/paddleHighlight 0.55, glow 8 (×1.75=14, ×1.5=12). Peor caso: retro red/magenta `#268c3e` = 4.66:1. Sin correcciones.
Excepciones classic BLOCK BUSTER: magenta `#aa00ff` 4.15; paleta = bloque cyan. Pares justos neon: paleta/red 30°, magenta/gray 41°.
SNAKE (SPEC 17): auditado 2026-12-05. 12 claves idénticas, classic = `COLORS` + tail 0.45/grid 0.35, glow 14 (×6/7=12), headGlow = snake. Peor caso: retro bonus `#268c3e` = 4.66:1. Sin correcciones.
Excepciones classic SNAKE: cola@0.45 3.52 (<4.5), crash `#ff006e` 5.48 (<7), grid@0.35 1.24 (<1.5). Info retro: extremo de cola `#4a9355` vs core/bonus 1.38/1.14 (por forma).

## Notas técnicas

- ROCAS classic background es `#000` (no `--bg`). Glow classic = `GLOW_BLUR` 8.
- `.crt-screen::after` ya dibuja scanlines para todos los juegos: retro no las duplica.
- Script de contraste en el scratchpad (no en el repo). Roles ROCAS: ship=P(≥7), asteroid/powerUp/bullet/flame=E(≥4.5), particle=D(1.5–3).
- Roles RANARIA (mínimos propios de spec 12): frog ≥7 vs background/road/river/bank; car/van/truck ≥4.5 vs road; log/lily ≥4.5 vs river; goal/goalFilled/timer/timerLow ≥4.5 vs bank; laneMark/reeds/splash 1.5–3; zonas lum ≤0.05. Extra que mido: goalFilled sobre relleno de meta (goal al 18% sobre bank), laneMark vs river (nenúfar hundido), frog vs log/lily (rana encima).
- RANARIA: el canvas queda cubierto entero por zonas (12 filas × 50); `background` solo se ve en faros/cabina de vehículos.
- Roles INVASORES (spec 14): cannon ≥7; drone/shield/emitter/shot/enemyShot/danger/cannonHit/emitterCore/zoneLabelActive ≥4.5; star/line/zoneLabel/pushMark 1.5–3. Enemigos = relleno 25% + contorno 2px. Extra que mido: emitterCore vs relleno del emisor, distinguibilidad entre los 3 enemigos y disparo propio/enemigo.
- Roles DUELO PIXEL (spec 15): player ≥7; cpu/ball/pip/flash/edge ≥4.5; line/net/pipEmpty 1.5–3; trail = tono de pelota (alfa ≤0.5). Extra que mido: flash vs player Y vs cpu (una sola clave para ambas paletas), line vs net, ball vs player/cpu.
- Roles GLOTÓN (spec 16): player ≥7; hunter/ambusher/mirror/wanderer/fear/fearBlink/dot/core/wall/flash ≥4.5; door deco; wallFill = superficie oscura; eye sobre relleno de cada espectro (vulnerables sin ojos). Extra: dot vs core, wall vs wallFill, espectros+fear+player entre sí.
- Roles TETRIS (spec 17): las 7 piezas ≥7 (cualquiera puede ser activa); label/value ≥4.5; fantasma (pieza@ghostAlpha compuesta), grid, border 1.5–3; highlight sin mínimo.
- Roles BLOCK BUSTER (spec 17): paddle/ball ≥7; 7 bloques ≥4.5; distinguibilidad sobre los 12 pares adyacentes reales de `levels.ts` + paleta vs bloques; highlight/shade sin mínimo. Claves `blocks` = nombres originales de `levels.ts`, no el color pintado.
- Roles SNAKE (spec 17): head y crash ≥7; snake, cola (snake@tailAlpha compuesta), core, bonus ≥4.5; grid@gridAlpha 1.5–3; ojos = background sobre head/crash.
- Script SPEC 17: `skin-audit/spec17v2.mjs` (carga `SKINS` reales; `COLORS` de `origin/master` extraídos a `skin-audit/master/`). `audit5.mjs` = los otros 5 juegos.
- Capturas: Playwright vía caché de npx (sin navegadores propios) → usar `chromium.launch({ channel: "msedge" })`; poner `av:skin:<id>` en localStorage, recargar, Espacio.

## Decisiones del usuario

- 2026-12-05: todo juego jugable necesita al menos 3 skins — `classic` (default), `neon`, `retro` — y deben verse bien en modo oscuro.
- 2026-12-05: ROCAS fue el piloto (spec 10).
- 2026-12-05: INVASORES nace con sus 3 skins en su spec (14); skin-designer audita y corrige en `skins.ts`.
- 2026-12-05: RANARIA nace con sus 3 skins dentro de su propia spec (12); skin-designer solo audita.

## Paletas (aprobadas)

- neon ROCAS reordena tokens (rocas verdes, power-up magenta, balas amarillas, glow 16).
- retro ROCAS verde fósforo, 5 colores (#050a06, #c4ffc9, #6fdc80, #2e9e45, #1a5c29), sin glow.
- retro INVASORES verde fósforo, 6 colores (#050a06, #d8ffdb, #6fdc80, #2e9e45, #1a5c29, #163f20); escudo = cañón = disparo (#d8ffdb), se distinguen por forma/posición.
- retro DUELO PIXEL verde fósforo, 6 colores (#050a06, #143a1d, #1a5c29, #2e9e45, #6fdc80, #d8ffdb); pelota = paleta jugador = edge = pip (#d8ffdb), por forma. Flash retro oscurece (un flash más claro no logra ≥1.5 vs ambas paletas).
- retro RANARIA verde fósforo: 4 tonos de primer plano (#d8ffdb, #6fdc80, #2e9e45, #1a5c29) + 4 fondos casi negros (bg/road/river/bank) = 8 colores. Compromiso aceptado: supera 4–6 porque las zonas necesitan fondos distintos. Pares del mismo tono separados por luminancia (mín. 1.57). Rana = camión = meta ocupada = timerLow (#d8ffdb): con 4 tonos no hay hueco ≥1.5; se distinguen por forma.
- Pares justos (pasan solo por tono, 30°): classic rana/nenúfar (#00ff88/#00f5ff), neon furgón/camión (#00ff88/#00f5ff).

- retro TETRIS verde fósforo, 6 colores (#050a06, #143a1d, #1a5c29, #42b258, #6fdc80, #d8ffdb); I/T/L=#d8ffdb, O/S=#6fdc80, Z/J=#42b258 (pares espejo en tonos distintos).
- retro BLOCK BUSTER verde fósforo, 5 colores (#050a06, #268c3e, #42b258, #6fdc80, #d8ffdb); red/magenta→#268c3e, hotpink/gray→#42b258, yellow→#6fdc80, cyan/green=paleta=pelota→#d8ffdb.
- retro SNAKE verde fósforo, 6 colores (#050a06, #1a5c29 grid, #268c3e bonus, #42b258 core/crash, #6fdc80 cuerpo, #d8ffdb cabeza).
- retro GLOTÓN verde fósforo, 6 colores (#050a06, #0b1a0e, #1a5c29, #2e9e45, #6fdc80, #d8ffdb); 4 espectros = punto (#6fdc80); fear = wall (#2e9e45); player = core = flash (#d8ffdb).

## Historial

- 2026-12-05: agente creado; auditoría ROCAS → `specs/10-skins-por-juego.md`.
- 2026-12-05: spec 10 implementada; ROCAS ok en las 3 skins.
- 2026-12-05: auditoría completa tras SPEC 12; RANARIA ok en las 3 skins (sin correcciones); capturas en `.playwright/screenshots/skins/ranaria-*.png`.
- 2026-12-05: auditoría tras SPEC 14; INVASORES ok en las 3 skins tras corregir retro `shield`. Sin dev server: sin capturas. lint ok, tsc 0 errores.
- 2026-12-05: auditoría tras SPEC 15; DUELO PIXEL ok en las 3 skins tras corregir retro `flash` y `line`. Sin dev server: sin capturas. lint ok, tsc 0 errores.
- 2026-12-05: auditoría tras SPEC 16; GLOTÓN ok en las 3 skins tras corregir neon `core`/`dot` y retro espectros. Sin dev server: sin capturas. lint ok, tsc 0 errores.
- 2026-12-05: auditoría tras SPEC 17; TETRIS, BLOCK BUSTER y SNAKE ok en las 3 skins sin correcciones (ratios = spec 17 ±0.01; classic 1:1 con origin/master). Otros 5 juegos sin cambios. Sin dev server: sin capturas. lint ok, tsc 0 errores.
