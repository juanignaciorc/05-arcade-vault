---
name: add-game
description: Agrega un juego jugable de verdad a Arcade Vault con su leaderboard real — portándolo desde references/started-games/ (tetris, arkanoid, …) o diseñándolo desde cero — siguiendo el patrón de SPEC 05 (motor encapsulado + registro + GamePlayer) y SPEC 06 (catálogo en Supabase, accepts_scores, scores/leaderboard). Primero escribe la spec del juego, la hace aprobar y luego la implementa paso a paso. Úsalo siempre que el usuario quiera portar, crear, hacer jugable o integrar un juego en el Vault, conectar un juego al ranking/leaderboard/Salón de la Fama, o "hacer como ROCAS" con otro juego, aunque no mencione specs ni Supabase.
argument-hint: "<carpeta de references/started-games o idea del juego>"
---

# /add-game — Juego real + leaderboard en Arcade Vault

## Contexto de la sesión

Fecha de hoy (para la cabecera de la spec, nunca la adivines):
!`date +%F`

Specs existentes:
!`ls specs/`

Config del flujo de specs:
!`cat specs/.spec-config.yml 2>/dev/null || echo "Sin config: AutoCreateBranch true, AutoCommitSteps false"`

Juegos de referencia disponibles:
!`ls references/started-games/ 2>/dev/null || echo "(sin carpeta de referencias)"`

Registro actual de juegos reales:
!`cat components/games/registry.ts`

Migraciones aplicadas en el repo:
!`ls supabase/migrations/`

Estado de git:
!`git status --short --branch`

---

## Qué hace este skill

Convierte un juego (de `references/started-games/<carpeta>` o una idea nueva) en un **juego real del Vault**: se juega dentro del CRT de `/games/<id>/play`, usa el HUD, la pausa y el modal de fin del Reproductor, y guarda puntuaciones anónimas (3 iniciales) que aparecen en el leaderboard de `/games/<id>`, en "Mejor global"/"Puntuaciones" y en el Salón de la Fama.

ROCAS (`rocas`) es la implementación de referencia. Cuando dudes de cómo se hace algo, mira cómo lo hace ROCAS en el código, no lo reinventes:

- `lib/asteroids/{constants,entities,engine}.ts` — motor encapsulado
- `components/games/{types,registry}.ts`, `components/games/AsteroidsGame.tsx` — puente React
- `components/GamePlayer.tsx` — Reproductor (HUD, inicio, pausa, modal, guardado)
- `app/games/[id]/play/actions.ts` — `saveScore`
- `supabase/migrations/*_games_and_scores.sql` — tablas, vistas, RLS
- `specs/05-rocas-juego-real.md`, `specs/06-catalogo-y-leaderboard.md` — las decisiones y el porqué

El proyecto usa **Spec Driven Design**: este skill escribe primero una spec del juego, espera aprobación y después implementa. El juego se agrega con una spec propia (`specs/NN-<slug>.md`), igual que ROCAS tuvo SPEC 05.

Responde en el idioma del usuario. Las specs del repo están en español y el código/comentarios en inglés: respeta ambos.

## Fase 1 — Entender el origen

**Si viene de `references/started-games/<carpeta>`:** lee *toda* la carpeta antes de preguntar nada: `CLAUDE.md`, `README.md`, `game.js` completo, archivos auxiliares (`levels.js`, `assets/*.js`, `style.css`) y la lista de assets (imágenes, sonidos). Si la carpeta trae `specs/`, léelas: explican intenciones del original. Arma para ti un inventario:

- canvas/área lógica (tamaño, si hay canvases secundarios como el "next piece" de tetris)
- estado global, loop, `dt` (¿tope?), fases (playing / paused / gameover …)
- input: teclas, `keydown`/`keyup`, ¿qué tecla reinicia?, ¿qué tecla pausa?
- HUD que dibuja o que pone en el DOM (score, vidas, nivel, líneas…) y overlays propios (PAUSA, GAME OVER)
- puntuación: reglas y rango posible (el máximo de la base es 9.999.999)
- vidas y niveles: ¿existen? ¿qué significan?
- assets: sprites, sonidos, fuentes; cómo se cargan
- listeners o timers que nunca se limpian

**Si es un juego nuevo:** no hay código que leer, así que la Fase 2 tiene que cubrir el diseño completo (mecánica, controles, puntuación, curva de dificultad, vidas, niveles, fin de partida). Diseña un juego original: mecánicas de un género están bien, copiar nombre, personajes, arte o niveles de un juego comercial concreto no.

Luego lee el catálogo actual (la migración de SPEC 06 y las posteriores en `supabase/migrations/`) para saber qué ids, covers, colores y `sort_order` existen.

Lee también `.claude/skills/add-game/references/integration-contract.md`. Es el contrato que el juego tiene que cumplir y lo vas a necesitar para hacer las preguntas correctas.

## Fase 2 — Preguntas

Pregunta solo lo que no puedas decidir con el código, las specs previas o un default sensato, y para cada pregunta ofrece tu recomendación. Agrupa (AskUserQuestion admite hasta 4 por llamada). Lo que casi siempre hay que decidir:

1. **Entrada del catálogo.** ¿Se conecta a un juego simulado existente o es una entrada nueva? El catálogo ya tiene juegos simulados que encajan con varias referencias (p. ej. `caida` es un juego de piezas que caen; `bloque-buster` es de romper bloques con paleta). Conectarlo a la entrada existente reutiliza cover, textos y `sort_order` — es lo que se hizo con ROCAS. Una entrada nueva necesita id, título, `short`, `long`, `cat`, `color`, `sort_order` y una clase `cover-*` nueva en `app/globals.css`.
2. **Textos.** Si la entrada existente describe cosas que el juego no tiene (como los OVNIs de ROCAS), ¿se corrigen en esta spec o no?
3. **Controles y tecla de inicio**, y el texto que se ve en la pantalla de inicio. Recomienda conservar los del original salvo choque con `P`/`Escape` (pausa del Reproductor) o con teclas que hacen scroll.
4. **Stats del HUD.** Qué significa `lives` y `level` en este juego. Si no tiene vidas (tetris), recomiéndalo explícito: el HUD muestra `—`. Si tiene otra métrica importante (líneas), decide si entra al HUD o queda fuera de scope.
5. **Paleta.** Por defecto, paleta neón del Vault (`--cyan`, `--magenta`, `--yellow`, `--green`, `--ink` sobre negro) con glow suave, como ROCAS. Si el original usa sprites, pregunta si se mantienen.
6. **Assets** (si hay): se copian a `public/games/<id>/`. Sonido: ¿se incluye? Si sí, siempre después de una interacción y con volumen moderado.
7. **Táctil:** por defecto solo teclado con aviso `ESTE JUEGO REQUIERE TECLADO`, como ROCAS.

Si hace falta generalizar la plataforma (ver Fase 3), dilo al usuario en las preguntas: será parte de esta spec.

No sigas hasta tener respuestas a lo que importa. Una spec vaga hace que el código improvise.

## Fase 3 — ¿Hace falta generalizar la plataforma?

SPEC 05 dejó partes del Reproductor acopladas a ROCAS. Comprueba el código actual (no lo supongas):

- ¿`PLAYABLE_GAMES` sigue mapeando `id → componente`, sin metadatos? (mira el registro en el contexto de arriba)
- ¿`GamePlayer` tiene hardcodeado el texto de controles de ROCAS (`← → ROTAR · ↑ PROPULSAR …`) o `PULSA ESPACIO PARA EMPEZAR`?
- ¿`PlayableStats` exige `lives` y `level`?

Si cualquiera de esas cosas sigue así y el juego nuevo la necesita distinta, la spec de este juego incluye la generalización, una sola vez. Lee `.claude/skills/add-game/references/generalization.md`: describe el cambio decidido (metadatos en el registro, `lives`/`level` opcionales) y cómo mantener ROCAS idéntico. Si ya se generalizó en una spec anterior, úsalo tal cual y no lo vuelvas a tocar.

## Fase 4 — Escribir la spec

1. Lee `.claude/skills/spec/template.md` (forma obligatoria de toda spec) y `.claude/skills/add-game/references/spec-skeleton.md` (el contenido que se repite en todo juego: scope, criterios de aceptación y plan ya probados en SPEC 05/06). Lee también la spec más reciente para copiar el tono y las etiquetas exactas.
2. Número: el siguiente al mayor de `specs/`. Slug corto: `NN-<juego>-juego-real` o similar.
3. Escribe `specs/NN-<slug>.md` con estado `Draft`. Adapta el esqueleto al juego concreto: reglas de puntuación reales, controles reales, entidades reales, qué se elimina del original (HUD propio, overlays, reinicio por tecla) y qué se conserva. Cada criterio de aceptación tiene que ser verificable en el navegador o con una consulta. Incluye la sección Decisions con el porqué de cada elección de la Fase 2.
4. Muestra un resumen (objetivo, scope in/out, archivos, decisiones abiertas) y pide aprobación. Ajusta hasta que el usuario apruebe, y entonces cambia el estado a `Approved`.

Si el usuario solo quería la spec, termina aquí y dile que la puede implementar con `/spec-impl NN-<slug>` o volviendo a este skill.

## Fase 5 — Implementar

Sigue las fases de `.claude/skills/spec-impl/SKILL.md` en lo que toca a git: rama `spec-NN-slug` según `specs/.spec-config.yml`, cambios sin commitear avisados antes de cambiar de rama, commits por paso solo si `AutoCommitSteps` es `true`. Implementa paso a paso según el plan de la spec, y después de cada paso muestra un resumen de lo cambiado y el resultado de `npm run build` / `npm run lint`.

Orden que funciona (detalle en `.claude/skills/add-game/references/integration-contract.md` y `.claude/skills/add-game/references/leaderboard.md`):

1. Si `AGENTS.md` lo pide, revisar `node_modules/next/dist/docs/` para lo que cambie respecto de SPEC 05/06. `npm run build` pasa antes de empezar.
2. Generalización de la plataforma, si la spec la incluye, con ROCAS funcionando igual que antes.
3. Motor en `lib/<juego>/` (constants, entidades, engine), sin estado global, con `setPaused` / `reset` / `destroy`.
4. Componente `components/games/<Juego>Game.tsx` y entrada en el registro con `next/dynamic` + `ssr: false`.
5. Assets en `public/games/<id>/` si los hay.
6. Migración de catálogo (`accepts_scores = true`, y textos/entrada nueva si aplica), `npx supabase db push`, `npm run db:types`, advisors de seguridad.
7. Verificación en el navegador de todos los criterios de aceptación, en el juego nuevo **y en ROCAS** (regresión) **y en un juego simulado** (sigue en modo demo).
8. Estado de la spec a `Implemented` cuando todos los criterios pasan.

Cosas que no se negocian, por lo que ya costó aprender en SPEC 05/06:

- El motor no puede dejar loops ni listeners vivos al salir de la ruta: Strict Mode monta dos veces y `cacheComponents` (Activity) oculta la ruta en vez de desmontarla. `destroy()` idempotente y un motor nuevo por montaje.
- El canvas nunca dibuja score/vidas/nivel ni `GAME OVER`: la única fuente visible es el HUD React y el modal. La partida no se reinicia con una tecla: solo con `JUGAR DE NUEVO`.
- Las teclas dentro de `input`/`textarea`/`contenteditable` se ignoran (iniciales del modal), y `preventDefault` solo para teclas de juego que hacen scroll, nunca con modificadores.
- La puntuación que se guarda es un entero entre 0 y 9.999.999. Si el juego puede superarlo, la spec lo decide (tope en el motor); la base lo rechaza igual.
- El guardado no se toca por juego: `saveScore`, RLS y vistas ya son genéricos. Lo único por juego es `accepts_scores = true` en una migración nueva (nunca editar una migración ya aplicada).

## Fase 6 — Cierre

Resume al usuario: qué se agregó, la rama, los criterios verificados y cómo (y cuáles no se pudieron verificar y por qué), y los pendientes que la spec dejó fuera de scope. No mergees ni pushees salvo que te lo pidan.
