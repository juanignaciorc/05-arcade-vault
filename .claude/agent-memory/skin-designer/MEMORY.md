# Memoria — skin-designer

_Última actualización: 2026-12-05_

## Estado de skins por juego

Sistema de skins: **implementado** (SPEC 10, rama `spec-10-skins-por-juego`, sin commitear al 2026-12-05) — `lib/skins.ts`, `lib/asteroids/skins.ts`, `components/SkinPicker.tsx` en `GamePlayer`. Desde ahora aplica modo 3.2 (corregir solo en `skins.ts`). Los otros 3 juegos quedan para una spec siguiente.

| Juego (id)                    | Motor               | classic        | neon           | retro          |
| ----------------------------- | ------------------- | -------------- | -------------- | -------------- |
| ROCAS (`rocas`)               | `lib/asteroids/`    | ok             | ok             | ok             |
| TETRIS (`tetris`)             | `lib/tetris/`       | pendiente-spec | falta          | falta          |
| BLOCK BUSTER (`block-buster`) | `lib/block-buster/` | pendiente-spec | falta          | falta          |
| SNAKE (`snake`)               | `lib/snake/`        | pendiente-spec | falta          | falta          |

ROCAS: re-medido 2026-12-05 sobre los valores reales de `lib/asteroids/skins.ts` (implementado): coinciden 1:1 con la tabla de la spec 10, todas pasan, claves idénticas en las 3 skins, sin hex hardcodeados en el motor. Peor caso: neon `powerUp/flame #ff006e` sobre `#0a0a0f` = 5.15:1.
Excepción aceptada: classic `particle #ff006e` = 5.48:1 (sobre rango decoración 1.5–3), se mantiene por fidelidad 1:1 y se desvanece con alfa.

## Notas técnicas

- ROCAS `COLORS.particle` era cadena `"255, 0, 110"`; la spec 10 la pasa a hex + `globalAlpha`.
- ROCAS classic background es `#000` (no `--bg`). Glow classic = `GLOW_BLUR` 8.
- `.crt-screen::after` ya dibuja scanlines para todos los juegos: retro no las duplica.
- Motor ROCAS tiene `needsDraw` en el loop: `setSkin` puede redibujar en pausa.
- Script de contraste: se escribe en el scratchpad de la sesión (no en el repo); roles ROCAS: ship=P(≥7), asteroid/powerUp/bullet/flame=E(≥4.5), particle=D(1.5–3).

## Decisiones del usuario

- 2026-12-05: todo juego jugable necesita al menos 3 skins — `classic` (default), `neon`, `retro` — y deben verse bien en modo oscuro.
- 2026-12-05: el usuario pidió empezar por el juego de asteroides (ROCAS) → spec 10 es piloto ROCAS.

## Paletas ROCAS (aprobadas e implementadas con spec 10)

- neon ROCAS reordena tokens (rocas verdes, power-up magenta, balas amarillas, glow 16) para diferenciarse de classic.
- retro ROCAS en verde fósforo monocromo, 5 colores (#050a06, #c4ffc9, #6fdc80, #2e9e45, #1a5c29), sin glow.

## Historial

- 2026-12-05: agente creado.
- 2026-12-05: auditoría ROCAS; sistema inexistente → escrita `specs/10-skins-por-juego.md` (Draft). Sin código.
- 2026-12-05: spec 10 implementada; re-medición ROCAS (paso 7) → ok en classic/neon/retro. Sin correcciones.
