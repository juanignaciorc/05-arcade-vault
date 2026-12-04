# Leaderboard: qué cambia por juego (y qué no)

SPEC 06 dejó el guardado genérico. Para que un juego nuevo guarde puntuaciones **no** se toca `saveScore`, `lib/scores.ts`, `lib/catalog.ts`, las vistas, la RLS ni los componentes `Leaderboard`/`HallOfFame`. Lo único por juego es el catálogo:

- `accepts_scores = true` en la fila del juego en `games`. La RLS de `scores` solo deja insertar en juegos con ese flag, y `saveScore` lo comprueba con `getGame()`.
- `PLAYABLE_GAMES[id]` existe. `GamePlayer` muestra el guardado solo si ambas cosas se cumplen.

Si un juego acepta puntuaciones pero no está en el registro, el modal sigue en modo demo. Si está en el registro sin `accepts_scores`, también. Las dos piezas van juntas, en la misma spec.

## Migración

Nunca edites una migración ya aplicada (la de SPEC 06 incluida). Crea una nueva con timestamp UTC, el mismo formato de nombre que las existentes:

```
supabase/migrations/<YYYYMMDDHHMMSS>_<juego>_accepts_scores.sql
```

**Conectar a una entrada existente** (caso habitual):

```sql
-- SPEC NN: <JUEGO> pasa a ser un juego real y guarda puntuaciones.
update public.games
set accepts_scores = true
where id = '<id>';
```

Si la spec también corrige textos, van en el mismo `update` (`short`, `long`). El `cover` y el `color` solo cambian si la spec lo decide.

**Entrada nueva:**

```sql
insert into public.games (id, title, short, long, cat, cover, color, accepts_scores, sort_order)
values ('<id>', '<TÍTULO>', '<short>', '<long>', '<CAT>', 'cover-<id>', '<color>', true, <siguiente sort_order>);
```

- `id` cumple `^[a-z0-9-]+$`. `cat` es uno de `ARCADE`, `PUZZLE`, `SHOOTER` o `VERSUS`; `color` es uno de `cyan`, `magenta`, `yellow` o `green` (son `CHECK`s). Una categoría o un color nuevos son otra spec: tocan `GameCategory`, `CATS` y los filtros.
- `sort_order` es `unique`. Usa el siguiente libre o, si la spec quiere otra posición, reordena en la misma migración.
- La clase `cover-<id>` se agrega en `app/globals.css`, en la sección `/* ===== Cover art generators (pure CSS) ===== */`. Es arte en CSS puro, como las demás (gradientes + `::before`/`::after`, colores neón del Vault). Para diseñarla, usa el skill `/frontend-design`, como pide `CLAUDE.md` para toda UI.

No pongas puntuaciones de ejemplo en la migración: serían datos falsos en la tabla real (decisión de SPEC 06).

## Aplicar y regenerar

1. `npx supabase db push`, y luego `npx supabase migration list --remote` debe mostrarla aplicada. `db push` escribe en la base **remota** del proyecto: confirma con el usuario antes de ejecutarlo si no lo autorizó ya en este paso.
2. `npm run db:types`. Si solo cambiaron datos, el diff debe salir vacío. Si sale con cambios, revisa qué cambió en el esquema.
3. `get_advisors` (security) del MCP de Supabase: sin alertas nuevas sobre `games`, `scores`, `leaderboard` ni `game_stats`.
4. Comprobación: `select id, accepts_scores from games order by sort_order` (con `execute_sql`, o desde la consola SQL).

## Caché

`getGames()`/`getGame()` cachean el catálogo con `cacheLife("days")` y el tag `games`, y el catálogo solo cambia con migraciones. Después de `db push`:

- En `npm run build` el catálogo se lee de nuevo, así que no hay problema.
- En `npm run dev` el valor cacheado puede seguir mostrando `accepts_scores = false` (modo demo). Si pasa, reinicia el servidor de desarrollo antes de concluir que algo falla.

Las puntuaciones se invalidan solas: `saveScore` llama a `updateTag("scores:<id>")` y `updateTag("scores")`.

## Verificación de punta a punta

- [ ] Con la tabla vacía para ese juego: `/games/<id>` muestra `SIN PUNTUACIONES TODAVÍA`, "Mejor global" `—` y "Puntuaciones" `0`.
- [ ] Guardar desde el modal muestra `GUARDANDO…` y luego `▸ PUNTUACIÓN GUARDADA_`.
- [ ] Sin recargar el servidor, `/games/<id>` muestra la fila, el mejor y el conteo actualizados, y aparece en la pestaña del juego en `/hall-of-fame`.
- [ ] Con la red cortada, el error sale en rojo y se puede reintentar.
- [ ] Un juego simulado sigue en `MODO DEMO · ESTA PUNTUACIÓN NO SE GUARDA`.

Las puntuaciones de prueba quedan en la base real. Pregunta al usuario si quiere borrarlas al terminar: la app no puede borrarlas, así que se borran con `execute_sql` y solo con su permiso explícito.
