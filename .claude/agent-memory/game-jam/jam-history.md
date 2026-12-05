---
name: jam-history
description: Registro de game jams (fecha, tema, ids propuestos con género, favorito, ideas descartadas y estado de cada propuesta)
metadata:
  type: project
---

Historial de jams. Antes de proponer, no reutilizar ids ni ideas descartadas de aquí.

## 2026-12-04 · "SHOOTER · fixed shooter por oleadas"

Encargo: 3 variantes para convertir el simulado `invasores` (fila existente: SHOOTER, `cover-invaders`, green, sort_order 5). Carpetas `specs/game-jam/invasores-<variante>/`; las 3 se implementarían con id `invasores`, `lib/invasores/`, `InvasoresGame`, solo migración `accepts_scores = true`, título/textos/cover sin cambios. Son mutuamente excluyentes.

| Id                | Título            | Mecánica                                                          | Costo | Estado               |
| ----------------- | ----------------- | ----------------------------------------------------------------- | ----- | -------------------- |
| `invasores-marea` | INVASORES · MAREA | descenso continuo, empuje por impacto, franjas ×4–×1              | S/M   | propuesto (FAVORITO) |
| `invasores-croma` | INVASORES · CROMA | cañón de 3 colores Z/X/C, cadena hasta ×8, rebote con represalia  | M     | propuesto            |
| `invasores-lanza` | INVASORES · LANZA | filas-cinta en bucle, disparo cargado 3 niveles, perforación ×2^k | M     | propuesto            |

Descartadas en esta jam: `cosecha` (atrapar núcleos que caen; solapa riesgo/recompensa con LANZA), `carril` (cañón por carriles discretos; poca expresión de habilidad, parece rítmico), `escombro` (restos que se apilan en el suelo; costo L), rebote de disparos en paredes (ya existe `rebote` del game-planner).

**Why:** el usuario pidió variantes claramente distintas en mecánica, originales (nada de criaturas pixeladas, barreras, nave bonus, marcha por pasos, captura de nave ni polaridad que absorbe balas).
**How to apply:** si el usuario elige una, marcarla `elegido` y las otras dos `descartado (se eligió X)`; si llega a spec numerada o a `references/implemented-games.md`, marcarla `implementado`.
