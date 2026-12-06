# Memoria — skin-guardian

_Última actualización: 2026-12-05 (ejecución 1)_

## Estado al crear el agente

- Juegos jugables con 3 skins `ok`: ROCAS, RANARIA, INVASORES, DUELO PIXEL, GLOTÓN.
- Sin `skins.ts` (`pendiente-spec`): TETRIS (`lib/tetris/`), BLOCK BUSTER (`lib/block-buster/`), SNAKE (`lib/snake/`). SPEC 10 los dejó explícitamente para "una spec siguiente" con el mismo contrato.
- Los tres pintan desde `COLORS` en `constants.ts` (TETRIS y BLOCK BUSTER con claves anidadas `pieces` / `blocks`): hace falta cablear motor + puente + registro, cosa que skin-designer no puede hacer.

## Ejecuciones

- 2026-12-05 — TETRIS, BLOCK BUSTER, SNAKE · SPEC 17 (`specs/17-skins-tetris-block-buster-snake.md`, Approved; no pasa a Implemented: faltan criterios de navegador y la PR) · rama `spec-17-skins-tetris-block-buster-snake` · PR: **no abierta** · rondas skin-designer: 3 (auditoría, spec, verificación; emulado con un subagente general-purpose que leyó `skin-designer.md`, porque el tipo `skin-designer` no estaba registrado en la sesión) · resultado: `draft-bloqueado` (todo `ok` y commiteado, pero sin push: la sesión cloud no tenía el repo autorizado y la VM local de Cowork bloquea `git push`; `gh` sin token). La rama se entregó al repo local como bundle.

## Lecciones

- Antes de trabajar, probar `git push --dry-run` y `gh auth status`: en tarea programada cloud el repo tiene que estar en el set autorizado de la tarea (se agrega desde un chat en claude.ai y se recrea la tarea). La VM local de Cowork solo permite clone/fetch.
- `npm run build` falla al recolectar páginas sin `NEXT_PUBLIC_SUPABASE_URL`/`_PUBLISHABLE_KEY` (no se tocan `.env*`): sin build completo no hay server ni capturas. Compilación y TypeScript del build sí pasan.
- `npx tsc --noEmit` en un clon nuevo necesita `npx next typegen` (tipos `PageProps`/`LayoutProps`).
- Verificar `classic` 1:1 cargando `COLORS` de `origin/master` (git show) y `SKINS.classic` con jiti: rápido y exacto.
- Estado tras SPEC 17: los 8 juegos jugables con 3 skins `ok`; próxima ejecución debería dar `nada-que-hacer` una vez mergeada la rama.
