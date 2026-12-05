# Juegos y sus skins (temas)

_Última actualización: 2026-12-05 · mantenido por el agente `skin-designer`_

Todo juego **jugable** (registrado en `PLAYABLE_GAMES`, `components/games/registry.ts`) debe tener al menos 3 skins y todas deben verse bien en modo oscuro:

- `classic` — **CLÁSICO** (default): la paleta actual del juego (`COLORS` en `lib/<game>/constants.ts`).
- `neon` — **NEÓN**: paleta del Vault saturada con glow.
- `retro` — **RETRO**: paleta limitada (4–6 colores), tonos fósforo/CRT, sin glow.

Las paletas viven en `lib/<game>/skins.ts`. Los mínimos de contraste están en `.claude/agents/skin-designer.md` (sección 4).

Estados: `ok` (existe y pasó el contraste medido) · `falta` · `contraste-bajo` · `pendiente-spec`.

## Estado actual

> El sistema de skins **todavía no existe**: ningún juego tiene `skins.ts`. La tabla queda vacía hasta que se apruebe e implemente la spec de skins.

| Juego | Motor | classic | neon | retro | Contraste peor caso | Notas |
| ----- | ----- | ------- | ---- | ----- | ------------------- | ----- |
|       |       |         |      |       |                     |       |

## Juegos jugables a cubrir

| Juego                         | Motor               | Paleta base (`COLORS`)           |
| ----------------------------- | ------------------- | -------------------------------- |
| ROCAS (`rocas`)               | `lib/asteroids/`    | `lib/asteroids/constants.ts`     |
| TETRIS (`tetris`)             | `lib/tetris/`       | `lib/tetris/constants.ts`        |
| BLOCK BUSTER (`block-buster`) | `lib/block-buster/` | `lib/block-buster/constants.ts`  |
| SNAKE (`snake`)               | `lib/snake/`        | `lib/snake/constants.ts`         |

Los juegos simulados (`gloton`, `invasores`, `ranaria`, `duelo-pixel`) no necesitan skins hasta que se vuelvan jugables.

## Historial

- 2026-12-05: archivo creado. Sin skins implementadas.
