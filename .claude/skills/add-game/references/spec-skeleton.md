# Esqueleto de spec para un juego real

Contenido que se repite en todas las specs de "juego real + leaderboard". La **forma** la manda `.claude/skills/spec/template.md`, y el tono y las etiquetas, la spec más reciente de `specs/`. Esto es el **contenido** de partida: adáptalo al juego, borra lo que no aplique y reemplaza cada `<…>`. No lo copies tal cual: una spec genérica no sirve como contrato.

Entre `[corchetes]` va lo que depende de las decisiones de la Fase 2.

---

```markdown
# SPEC NN — <JUEGO> jugable: <port de references/started-games/<carpeta> | juego nuevo> con leaderboard real

> **Status:** Draft
> **Depends on:** SPEC 05, SPEC 06[, SPEC de la generalización si ya existe]
> **Date:** <fecha de hoy>
> **Objective:** <Portar/Crear> <juego> y montarlo en `/games/<id>/play` como juego real del Reproductor, con puntuaciones guardadas en el leaderboard.

## Por qué existe esta spec

<Hoy `<id>` es un juego simulado / no existe. Qué tiene el original y por qué no se puede montar tal cual: globals, listeners sin limpiar, HUD y game over propios, reinicio por tecla, tamaño no 4:3, assets por ruta relativa… Lo que aplique, con datos concretos (líneas, tamaño del canvas).>

## Scope

**In:**

- Port a TypeScript de `<archivos>` en `lib/<juego>/` [o diseño nuevo]: <entidades>, más un motor `create<Juego>Game(canvas, callbacks)` sin estado global.
- Jugabilidad <idéntica al original: lista de reglas y valores concretos (puntuación, velocidades, niveles, vidas)>.
- [Paleta neón del Vault: qué color lleva cada elemento | sprites originales en `public/games/<id>/`].
- Canvas con lógica fija <W×H> (4:3), escalado por CSS dentro de `.crt-screen`, buffer × `devicePixelRatio` (máx. 2). [Cómo se ubica el tablero y los paneles laterales si el original no es 4:3.]
- `components/games/<Juego>Game.tsx` (client) y su entrada `<id>` en `components/games/registry.ts`.
- [Generalización del Reproductor: registro con `controls`/`startKey`, `lives`/`level` opcionales en el HUD.]
- Integración con el Reproductor: HUD React (<qué muestra cada celda>), pantalla de inicio con `<controles>` y `PULSA <TECLA> PARA EMPEZAR`, pausa (`P`/`Escape`, `visibilitychange`, `blur`), `FIN`, modal al terminar, `JUGAR DE NUEVO` vuelve al inicio.
- Se eliminan del original: <HUD propio, overlays, reinicio con tecla, localStorage…>. Se conserva en el canvas: <indicador del momento, si alguno>.
- Teclado: <tabla de teclas>. Sin scroll; teclas en `input`/`textarea` ignoradas.
- Catálogo: migración que pone `accepts_scores = true` en `<id>` [y corrige textos | e inserta la entrada nueva con cover `cover-<id>`].
- Guardado de puntuaciones con el flujo de SPEC 06, sin cambios en `saveScore`, vistas ni RLS.

**Out of scope (para specs futuras):**

- Controles táctiles.
- [Sonido y música.]
- Elementos de juego que el original no tiene.
- Cambios en `saveScore`, en la RLS o en las vistas del leaderboard.
- Rankings por período, por iniciales, en tiempo real.
- Port de otros juegos de `references/started-games/`.
- Modificar `references/started-games/<carpeta>/`.
- Tests automatizados.

## Data model

<Constantes (`lib/<juego>/constants.ts`), firmas de entidades y del motor (fases incluida `ready`, callbacks, `setPaused`/`reset`/`destroy`) y la migración SQL. Las convenciones del motor van en una lista: emisión de stats solo al cambiar, `onGameOver` una vez, `lastTime = null` al reanudar, listeners y `blur`, `preventDefault`.>

## Estructura de archivos

lib/<juego>/constants.ts           (nuevo)
lib/<juego>/entities.ts            (nuevo, si aplica)
lib/<juego>/engine.ts              (nuevo)
components/games/<Juego>Game.tsx   (nuevo, client)
components/games/registry.ts       (modificado: entrada <id>)
[components/games/types.ts         (modificado: generalización)]
[components/GamePlayer.tsx         (modificado: generalización)]
supabase/migrations/<ts>_<juego>_accepts_scores.sql (nuevo)
lib/supabase/database.types.ts     (regenerado; sin cambios esperados)
[public/games/<id>/…               (nuevo: assets)]
[app/globals.css                   (modificado: cover-<id>)]

## Implementation plan

1. Consultar `node_modules/next/dist/docs/` si algo difiere de SPEC 05/06. `npm run build` pasa antes de empezar.
2. [Generalizar registro y stats; ROCAS y simulados idénticos. Build y lint pasan.]
3. `constants.ts` y `entities.ts` sin cambiar valores de jugabilidad. Lint pasa.
4. `engine.ts` con fases, input, callbacks y ciclo de vida; sin HUD ni overlays en el canvas. Build pasa.
5. `<Juego>Game.tsx` y registro. Build pasa.
6. [Assets en `public/games/<id>/`.]
7. Migración, `npx supabase db push`, `migration list --remote`, `npm run db:types`, `get_advisors`.
8. Verificar en el navegador todos los criterios en `/games/<id>/play`, en `/games/rocas/play` y en un simulado. Build y lint pasan.

## Acceptance criteria

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `/games/<id>/play` muestra la pantalla de inicio con <controles> y `PULSA <TECLA> PARA EMPEZAR`; nada se mueve hasta pulsarla.
- [ ] <Un criterio por regla de jugabilidad importante, con valores: "completar 1 línea suma 100 × nivel en el HUD">.
- [ ] El canvas no dibuja puntuación, vidas, nivel ni `GAME OVER`.
- [ ] Las teclas de juego no hacen scroll.
- [ ] `PAUSA`, `P` y `Escape` congelan y reanudan sin salto; cambiar de pestaña deja `EN PAUSA`.
- [ ] `FIN` y el fin de partida abren el modal con la puntuación; <TECLA> no reinicia.
- [ ] En el modal se escriben iniciales sin afectar al juego.
- [ ] `JUGAR DE NUEVO` vuelve a la pantalla de inicio con <stats iniciales>.
- [ ] Navegar a `/games` y volver da una partida nueva, sin errores de consola; recargar no da warnings de hidratación.
- [ ] Nítido y 4:3 en 1440 px y 375 px; con emulación táctil aparece `ESTE JUEGO REQUIERE TECLADO`.
- [ ] La migración aparece aplicada en `npx supabase migration list --remote`; `select id, accepts_scores from games order by sort_order` muestra `true` en `rocas` y `<id>`.
- [ ] `npm run db:types` no produce cambios en `git diff`.
- [ ] Guardar en <JUEGO> muestra `GUARDANDO…` y `▸ PUNTUACIÓN GUARDADA_`; sin reiniciar el servidor, la puntuación aparece en `/games/<id>` (leaderboard, "Mejor global", "Puntuaciones") y en la pestaña <JUEGO> de `/hall-of-fame`.
- [ ] `/games/rocas/play` se comporta igual que antes (regresión).
- [ ] Un juego simulado sigue mostrando `MODO DEMO · ESTA PUNTUACIÓN NO SE GUARDA`.
- [ ] `get_advisors` (security) no reporta alertas nuevas.
- [ ] `references/started-games/<carpeta>/` no tiene cambios en `git diff`.

## Decisions

- **Yes:** conectar a la entrada `<id>` existente | crear la entrada `<id>`. <Por qué.>
- **Yes:** motor encapsulado con `destroy()` y fase `ready` (patrón de SPEC 05).
- **Yes:** HUD React como única fuente visible; sin game over ni reinicio por tecla en el canvas.
- **Yes:** `accepts_scores = true` por migración nueva; el guardado de SPEC 06 no cambia.
- <Decisiones propias del juego: tamaño lógico, paleta vs sprites, stats que no aplican, textos…, cada una con su **No:** alternativo cuando lo haya.>

## Risks

| Risk | Mitigation |
| --- | --- |
| Loops o listeners duplicados con Strict Mode / Activity | `destroy()` idempotente; un motor por montaje; `GamePlayer` reinicia el estado al ocultarse. |
| Teclas capturadas en el input del modal | Se ignoran `input`/`textarea`/`contenteditable`; en pausa y `gameover` no se consumen. |
| La puntuación supera 9.999.999 | <Tope en el motor, o se justifica que es inalcanzable.> |
| El catálogo cacheado en dev sigue mostrando modo demo tras `db push` | Reiniciar `npm run dev`; el build siempre lee el catálogo. |
| <Riesgos propios: carga de assets, rendimiento del glow…> | <…> |

## What is **not** in this spec

<Repetir el out of scope en forma de lista corta.>

Cada uno de estos puntos, si llega, va en su propia spec.
```
