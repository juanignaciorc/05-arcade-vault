# nightly-game-builder — memoria

Una entrada por ejecución (la más reciente arriba). Mantener < 150 líneas.

## 2026-12-05 · INVASORES

- Juego: `invasores` · Spec: `specs/14-invasores-juego-real.md` (base: `specs/game-jam/invasores-marea/`, favorito de la jam) · Rama: `spec-14-invasores-juego-real` · PR: https://github.com/juanignaciorc/05-arcade-vault/pull/25 · Resultado: ok
- Migración aplicada con el MCP: el remoto le asignó versión `20261205100802` (no la del nombre local), así que se renombró el archivo local para que coincidan. **Lección:** crear el archivo después de `apply_migration` con la versión que devuelve `list_migrations`.

### Lecciones útiles para la próxima noche

- El worktree no tiene `.env.local` ni `node_modules`: `npm ci` (≈1 min) y, para `npm run build`, exportar solo `NEXT_PUBLIC_SUPABASE_URL`/`..._PUBLISHABLE_KEY` desde el `.env.local` del checkout principal en el shell (sin copiar ni editar archivos `.env`). Sin eso el build falla en `generateStaticParams`.
- `npm run db:types` en el worktree escribe un archivo vacío (CLI no linkeado): restaurar con `git checkout --`. Una migración solo de datos no cambia los tipos.
- Los puertos 3100 y 3123 estaban ocupados por servidores `next` de otras sesiones (sirven otro build → CSS 500, página sin estilos). Elegir un puerto libre comprobado con `netstat` antes de `next start`.
- El panel del navegador oculto deja rAF a ~2 fps: para probar la lógica del motor sirve una simulación en Node 24 (`node run.mts`, type stripping) con canvas/rAF falsos, copiando `lib/<juego>/` al scratchpad y reescribiendo imports a `.ts`. Con un "bot" que apunta se verifican oleadas, bonus, vidas extra, invasión y `destroy()`.
- `npx tsc --noEmit` tiene 3 errores preexistentes (`PageProps`/`LayoutProps`) que se generan en `next build`; no son del juego.
- Las sub-agentes `skin-designer`/`mobile-porter` corren en background aunque se pidan en foreground: esperar la notificación antes de lanzar la siguiente.
