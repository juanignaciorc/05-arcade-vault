# game-planner — memoria

To-do para humanos sincronizado con esta memoria: `references/game-suggestions-todo.md`.

Historial de sugerencias de juegos para Arcade Vault. Leer al empezar, actualizar al terminar.

## Estado del catálogo (última revisión: 2026-12-04)

- Reales (con leaderboard): `rocas` (SPEC 05), `tetris` (SPEC 07), `block-buster` (SPEC 08), `snake` (SPEC 09).
- Simulados (candidatos a convertir): ninguno desde SPEC 16 (`gloton`, el último, en curso). Los próximos juegos son diseños nuevos.
- Fuentes para portar en `references/started-games/`: 02-asteroids (→ rocas), 03-tetris (→ tetris), 04-arkanoid (→ block-buster). Todas ya portadas: no quedan fuentes para portar, todo candidato nuevo es "convertir simulado" o "diseño nuevo".

## Registro de sugerencias

| Fecha      | ID            | Género / mecánica                        | Encaje (/30) | Estado   | Notas                                                                                                                        |
| ---------- | ------------- | ---------------------------------------- | ------------ | -------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-04 | `invasores`   | SHOOTER · fixed shooter por oleadas      | 26           | en curso | SPEC 14 (variante MAREA), PR https://github.com/juanignaciorc/05-arcade-vault/pull/25 — 2026-12-05                           |
| 2026-12-04 | `ranaria`     | ARCADE · cruce de carriles con timer     | 24           | sugerido | Convertir simulado. Sería 3er ARCADE real. Costo M                                                                           |
| 2026-12-04 | `duelo-pixel` | VERSUS · paletas vs CPU                  | 22           | en curso | SPEC 15 (escalera de rivales CPU, sin 2 jugadores), PR https://github.com/juanignaciorc/05-arcade-vault/pull/26 — 2026-12-05 |
| 2026-12-04 | `gloton`      | ARCADE · maze-chase                      | 21           | en curso | SPEC 16 (laberinto propio con semilla, anillo + rombos, 4 IA sin nombres), PR https://github.com/juanignaciorc/05-arcade-vault/pull/27 — 2026-12-05 |
| 2026-12-04 | `orbita`      | ARCADE · salto entre órbitas (1 botón)   | 29           | sugerido | Diseño nuevo. Mejor de ARCADE. Costo S                                                                                       |
| 2026-12-04 | `rotor`       | PUZZLE · anillo rotatorio de colores     | 28           | sugerido | Diseño nuevo. Mejor de PUZZLE. Costo M                                                                                       |
| 2026-12-04 | `empuje`      | VERSUS · sumo de discos vs oleadas CPU   | 28           | sugerido | Diseño nuevo. Mejor de VERSUS (supera a duelo-pixel). Costo M                                                                |
| 2026-12-04 | `prisma`      | ARCADE · runner de cambio de color       | 27           | sugerido | Diseño nuevo. Evitar anillos rotatorios (riesgo color-match comercial). Costo S                                              |
| 2026-12-04 | `nucleo`      | SHOOTER · torreta central 360°           | 27           | sugerido | Diseño nuevo. Mejor de SHOOTER. Costo S/M                                                                                    |
| 2026-12-04 | `reflejo`     | PUZZLE · láser con espejos contra reloj  | 26           | sugerido | Diseño nuevo. Propuesto como `prisma`; renombrado por choque de id. Costo M                                                  |
| 2026-12-04 | `rebote`      | SHOOTER · arena con balas que rebotan    | 26           | sugerido | Diseño nuevo. El más original de SHOOTER. Costo M                                                                            |
| 2026-12-04 | `desenfunde`  | VERSUS · duelo de reflejos con señuelos  | 26           | sugerido | Diseño nuevo. Profundidad limitada. Costo S                                                                                  |
| 2026-12-04 | `ascenso`     | ARCADE · vertical climber infinito       | 25           | sugerido | Diseño nuevo. Evitar look del exponente comercial del género. Costo M                                                        |
| 2026-12-04 | `gancho`      | ARCADE · runner con gancho/péndulo       | 25           | sugerido | Diseño nuevo. Física de péndulo requiere ajuste. Costo M                                                                     |
| 2026-12-04 | `trazo`       | VERSUS · estelas de luz vs CPU           | 25           | sugerido | Diseño nuevo. Propuesto como `estela`; renombrado por choque de id. Riesgo franquicia de cine. Costo M                       |
| 2026-12-04 | `tunel`       | ARCADE · túnel pseudo-3D por segmentos   | 24           | sugerido | Diseño nuevo. Riesgo de parecido con clásicos tipo tube. Costo M                                                             |
| 2026-12-04 | `pulso`       | SHOOTER · twin-stick en arena            | 24           | sugerido | Diseño nuevo. Se superpone con ROCAS. Costo M                                                                                |
| 2026-12-04 | `voltio`      | PUZZLE · fusión de núcleos en grilla 5×5 | 24           | sugerido | Diseño nuevo. Cercano al género 2048. Costo S                                                                                |
| 2026-12-04 | `escaner`     | PUZZLE · deducción de virus en grilla    | 24           | sugerido | Diseño nuevo. El azar pesa en el score. Costo S/M                                                                            |
| 2026-12-04 | `parabola`    | VERSUS · artillería por turnos vs CPU    | 24           | sugerido | Diseño nuevo. Limitar tiempo de turno. Costo M                                                                               |
| 2026-12-04 | `estocada`    | VERSUS · esgrima neón vs escalera CPU    | 24           | sugerido | Diseño nuevo. Difícil de equilibrar. Costo L/M                                                                               |
| 2026-12-04 | `caverna`     | SHOOTER · scroll horizontal en caverna   | 23           | sugerido | Diseño nuevo. Propuesto como `tunel-neon`; renombrado por parecido con `tunel`. Costo M/L                                    |
| 2026-12-04 | `cascada`     | PUZZLE · match-3 contra reloj            | 23           | sugerido | Diseño nuevo. Género muy transitado. Costo M                                                                                 |
| 2026-12-04 | `estela`      | SHOOTER · scroll vertical con jefes      | 22           | sugerido | Diseño nuevo. Género muy reconocible. Costo L                                                                                |

Distribución real por categoría al 2026-12-04: ARCADE 2, PUZZLE 1, SHOOTER 1, VERSUS 0.

Ronda de 20 diseños nuevos (2026-12-04): 4 planners en paralelo, 5 por categoría. No reutilizar los ids `prisma`, `estela`, `tunel`, `reflejo`, `trazo`, `caverna`. Si se implementa un VERSUS nuevo, considerar pasar `duelo-pixel` a descartado.

## Decisiones del usuario

_(ninguna todavía)_

## Aprendizajes / preferencias

_(preferencias del usuario sobre tipos de juego, costo, estilo)_
