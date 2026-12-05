# Memoria — skin-designer

_Última actualización: 2026-12-05_

## Estado de skins por juego

Sistema de skins: **no existe todavía** (no hay `lib/<game>/skins.ts` ni spec). Cada motor tiene un único `COLORS` en `lib/<game>/constants.ts`, que será la base de `classic`.

| Juego (id)                    | Motor               | classic        | neon  | retro |
| ----------------------------- | ------------------- | -------------- | ----- | ----- |
| ROCAS (`rocas`)               | `lib/asteroids/`    | pendiente-spec | falta | falta |
| TETRIS (`tetris`)             | `lib/tetris/`       | pendiente-spec | falta | falta |
| BLOCK BUSTER (`block-buster`) | `lib/block-buster/` | pendiente-spec | falta | falta |
| SNAKE (`snake`)               | `lib/snake/`        | pendiente-spec | falta | falta |

## Decisiones del usuario

- 2026-12-05: todo juego jugable necesita al menos 3 skins — `classic` (default), `neon`, `retro` — y deben verse bien en modo oscuro.

## Historial

- 2026-12-05: agente creado. Sin auditorías todavía.
