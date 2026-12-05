# Memoria — skin-designer

_Última actualización: 2026-12-05_

## Estado de skins por juego

Sistema de skins: **implementado** (SPEC 10) — `lib/skins.ts`, `components/SkinPicker.tsx` en `GamePlayer`. Aplica modo 3.2 (corregir solo en `skins.ts`). TETRIS, BLOCK BUSTER y SNAKE siguen sin `skins.ts` (spec siguiente).

| Juego (id)                    | Motor               | classic        | neon  | retro |
| ----------------------------- | ------------------- | -------------- | ----- | ----- |
| ROCAS (`rocas`)               | `lib/asteroids/`    | ok             | ok    | ok    |
| TETRIS (`tetris`)             | `lib/tetris/`       | pendiente-spec | falta | falta |
| BLOCK BUSTER (`block-buster`) | `lib/block-buster/` | pendiente-spec | falta | falta |
| SNAKE (`snake`)               | `lib/snake/`        | pendiente-spec | falta | falta |
| RANARIA (`ranaria`)           | `lib/ranaria/`      | ok             | ok    | ok    |

ROCAS: re-medido 2026-12-05, sin cambios. Peor caso: neon `powerUp/flame #ff006e` sobre `#0a0a0f` = 5.15:1.
Excepción aceptada: classic `particle #ff006e` = 5.48:1 (sobre rango decoración 1.5–3), por fidelidad 1:1; se desvanece con alfa.

RANARIA (SPEC 12, rama `spec-12-ranaria-juego-real`, sin commitear): auditado 2026-12-05. 20 claves idénticas en las 3 skins, sin literales de color en `engine.ts`/`entities.ts`/`constants.ts`/`RanariaGame.tsx`, `setSkin` valida id y marca `needsDraw`. Ratios del comentario de cabecera coinciden con mi medición. Peor caso: neon `timerLow #ff006e` sobre bank `#061a10` = 4.71:1. Sin correcciones.

## Notas técnicas

- ROCAS classic background es `#000` (no `--bg`). Glow classic = `GLOW_BLUR` 8.
- `.crt-screen::after` ya dibuja scanlines para todos los juegos: retro no las duplica.
- Script de contraste en el scratchpad (no en el repo). Roles ROCAS: ship=P(≥7), asteroid/powerUp/bullet/flame=E(≥4.5), particle=D(1.5–3).
- Roles RANARIA (mínimos propios de spec 12): frog ≥7 vs background/road/river/bank; car/van/truck ≥4.5 vs road; log/lily ≥4.5 vs river; goal/goalFilled/timer/timerLow ≥4.5 vs bank; laneMark/reeds/splash 1.5–3; zonas lum ≤0.05. Extra que mido: goalFilled sobre relleno de meta (goal al 18% sobre bank), laneMark vs river (nenúfar hundido), frog vs log/lily (rana encima).
- RANARIA: el canvas queda cubierto entero por zonas (12 filas × 50); `background` solo se ve en faros/cabina de vehículos.
- Capturas: Playwright vía caché de npx (sin navegadores propios) → usar `chromium.launch({ channel: "msedge" })`; poner `av:skin:<id>` en localStorage, recargar, Espacio.

## Decisiones del usuario

- 2026-12-05: todo juego jugable necesita al menos 3 skins — `classic` (default), `neon`, `retro` — y deben verse bien en modo oscuro.
- 2026-12-05: ROCAS fue el piloto (spec 10).
- 2026-12-05: RANARIA nace con sus 3 skins dentro de su propia spec (12); skin-designer solo audita.

## Paletas (aprobadas)

- neon ROCAS reordena tokens (rocas verdes, power-up magenta, balas amarillas, glow 16).
- retro ROCAS verde fósforo, 5 colores (#050a06, #c4ffc9, #6fdc80, #2e9e45, #1a5c29), sin glow.
- retro RANARIA verde fósforo: 4 tonos de primer plano (#d8ffdb, #6fdc80, #2e9e45, #1a5c29) + 4 fondos casi negros (bg/road/river/bank) = 8 colores. Compromiso aceptado: supera 4–6 porque las zonas necesitan fondos distintos. Pares del mismo tono separados por luminancia (mín. 1.57). Rana = camión = meta ocupada = timerLow (#d8ffdb): con 4 tonos no hay hueco ≥1.5; se distinguen por forma.
- Pares justos (pasan solo por tono, 30°): classic rana/nenúfar (#00ff88/#00f5ff), neon furgón/camión (#00ff88/#00f5ff).

## Historial

- 2026-12-05: agente creado; auditoría ROCAS → `specs/10-skins-por-juego.md`.
- 2026-12-05: spec 10 implementada; ROCAS ok en las 3 skins.
- 2026-12-05: auditoría completa tras SPEC 12; RANARIA ok en las 3 skins (sin correcciones); capturas en `.playwright/screenshots/skins/ranaria-*.png`.
