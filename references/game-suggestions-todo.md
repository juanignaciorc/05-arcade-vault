# To-do: sugerencias de juegos (game-planner)

_Última actualización: 2026-12-04 · mantenido por el agente `game-planner`_

## Pendientes

- [ ] ⭐ **INVASORES** (`invasores`) — SHOOTER, fixed shooter por oleadas · convertir simulado · costo M · encaje 26/30 — sugerido 2026-12-04
  - Por qué: score claro y escalable (oleadas cada vez más rápidas), ya tiene fila/cover/color en el catálogo y es una mecánica distinta a ROCAS (cañón fijo vs. nave libre). Deja el catálogo en 2 ARCADE / 1 PUZZLE / 2 SHOOTER en vez de inflar ARCADE.
  - Siguiente paso: `/add-game invasores`
- [ ] **RANARIA** (`ranaria`) — ARCADE, cruce de carriles con timer · convertir simulado · costo M · encaje 24/30 — sugerido 2026-12-04
  - Por qué: mecánica nueva (timing/esquiva sin disparo), pero sería el 3er ARCADE real.
  - Siguiente paso: `/add-game ranaria`
- [ ] **DUELO PIXEL** (`duelo-pixel`) — VERSUS, paletas vs CPU · convertir simulado · costo S · encaje 22/30 — sugerido 2026-12-04
  - Por qué: única forma de cubrir VERSUS (0 reales); necesita rediseñar el puntaje (rachas/supervivencia vs CPU) y dejar fuera el modo 2 jugadores.
  - Siguiente paso: `/add-game duelo-pixel`
- [ ] **GLOTÓN** (`gloton`) — ARCADE, maze-chase · convertir simulado · costo L · encaje 21/30 — sugerido 2026-12-04
  - Por qué: muy buen loop de score, pero IA de perseguidores + laberinto propio es lo más caro, y exige mucho cuidado de originalidad.
  - Siguiente paso: `/add-game gloton`

### Diseños nuevos (ronda de 20, 2026-12-04)

- [ ] **ORBITA** (`orbita`) — ARCADE, salto entre órbitas (1 botón) · diseño nuevo · costo S · encaje 29/30 — sugerido 2026-12-04
  - Nota: Mejor de ARCADE.
  - Siguiente paso: `/add-game orbita`
- [ ] **ROTOR** (`rotor`) — PUZZLE, anillo rotatorio de colores · diseño nuevo · costo M · encaje 28/30 — sugerido 2026-12-04
  - Nota: Mejor de PUZZLE.
  - Siguiente paso: `/add-game rotor`
- [ ] **EMPUJE** (`empuje`) — VERSUS, sumo de discos vs oleadas CPU · diseño nuevo · costo M · encaje 28/30 — sugerido 2026-12-04
  - Nota: Mejor de VERSUS (supera a duelo-pixel).
  - Siguiente paso: `/add-game empuje`
- [ ] **PRISMA** (`prisma`) — ARCADE, runner de cambio de color · diseño nuevo · costo S · encaje 27/30 — sugerido 2026-12-04
  - Nota: Evitar anillos rotatorios (riesgo color-match comercial).
  - Siguiente paso: `/add-game prisma`
- [ ] **NÚCLEO** (`nucleo`) — SHOOTER, torreta central 360° · diseño nuevo · costo S/M · encaje 27/30 — sugerido 2026-12-04
  - Nota: Mejor de SHOOTER.
  - Siguiente paso: `/add-game nucleo`
- [ ] **REFLEJO** (`reflejo`) — PUZZLE, láser con espejos contra reloj · diseño nuevo · costo M · encaje 26/30 — sugerido 2026-12-04
  - Nota: Propuesto como `prisma`; renombrado por choque de id.
  - Siguiente paso: `/add-game reflejo`
- [ ] **REBOTE** (`rebote`) — SHOOTER, arena con balas que rebotan · diseño nuevo · costo M · encaje 26/30 — sugerido 2026-12-04
  - Nota: El más original de SHOOTER.
  - Siguiente paso: `/add-game rebote`
- [ ] **DESENFUNDE** (`desenfunde`) — VERSUS, duelo de reflejos con señuelos · diseño nuevo · costo S · encaje 26/30 — sugerido 2026-12-04
  - Nota: Profundidad limitada.
  - Siguiente paso: `/add-game desenfunde`
- [ ] **ASCENSO** (`ascenso`) — ARCADE, vertical climber infinito · diseño nuevo · costo M · encaje 25/30 — sugerido 2026-12-04
  - Nota: Evitar look del exponente comercial del género.
  - Siguiente paso: `/add-game ascenso`
- [ ] **GANCHO** (`gancho`) — ARCADE, runner con gancho/péndulo · diseño nuevo · costo M · encaje 25/30 — sugerido 2026-12-04
  - Nota: Física de péndulo requiere ajuste.
  - Siguiente paso: `/add-game gancho`
- [ ] **TRAZO** (`trazo`) — VERSUS, estelas de luz vs CPU · diseño nuevo · costo M · encaje 25/30 — sugerido 2026-12-04
  - Nota: Propuesto como `estela`; renombrado por choque de id. Riesgo franquicia de cine.
  - Siguiente paso: `/add-game trazo`
- [ ] **TÚNEL** (`tunel`) — ARCADE, túnel pseudo-3D por segmentos · diseño nuevo · costo M · encaje 24/30 — sugerido 2026-12-04
  - Nota: Riesgo de parecido con clásicos tipo tube.
  - Siguiente paso: `/add-game tunel`
- [ ] **PULSO** (`pulso`) — SHOOTER, twin-stick en arena · diseño nuevo · costo M · encaje 24/30 — sugerido 2026-12-04
  - Nota: Se superpone con ROCAS.
  - Siguiente paso: `/add-game pulso`
- [ ] **VOLTIO** (`voltio`) — PUZZLE, fusión de núcleos en grilla 5×5 · diseño nuevo · costo S · encaje 24/30 — sugerido 2026-12-04
  - Nota: Cercano al género 2048.
  - Siguiente paso: `/add-game voltio`
- [ ] **ESCANER** (`escaner`) — PUZZLE, deducción de virus en grilla · diseño nuevo · costo S/M · encaje 24/30 — sugerido 2026-12-04
  - Nota: El azar pesa en el score.
  - Siguiente paso: `/add-game escaner`
- [ ] **PARÁBOLA** (`parabola`) — VERSUS, artillería por turnos vs CPU · diseño nuevo · costo M · encaje 24/30 — sugerido 2026-12-04
  - Nota: Limitar tiempo de turno.
  - Siguiente paso: `/add-game parabola`
- [ ] **ESTOCADA** (`estocada`) — VERSUS, esgrima neón vs escalera CPU · diseño nuevo · costo L/M · encaje 24/30 — sugerido 2026-12-04
  - Nota: Difícil de equilibrar.
  - Siguiente paso: `/add-game estocada`
- [ ] **CAVERNA** (`caverna`) — SHOOTER, scroll horizontal en caverna · diseño nuevo · costo M/L · encaje 23/30 — sugerido 2026-12-04
  - Nota: Propuesto como `tunel-neon`; renombrado por parecido con `tunel`.
  - Siguiente paso: `/add-game caverna`
- [ ] **CASCADA** (`cascada`) — PUZZLE, match-3 contra reloj · diseño nuevo · costo M · encaje 23/30 — sugerido 2026-12-04
  - Nota: Género muy transitado.
  - Siguiente paso: `/add-game cascada`
- [ ] **ESTELA** (`estela`) — SHOOTER, scroll vertical con jefes · diseño nuevo · costo L · encaje 22/30 — sugerido 2026-12-04
  - Nota: Género muy reconocible.
  - Siguiente paso: `/add-game estela`

## En curso

_(nada en curso)_

## Hechos

- [x] **ROCAS** (`rocas`) — SPEC 05
- [x] **TETRIS** (`tetris`) — SPEC 07
- [x] **BLOCK BUSTER** (`block-buster`) — SPEC 08
- [x] **SNAKE** (`snake`) — SPEC 09

## Descartados

_(ninguno)_
