# nightly-game-builder — memoria

Una entrada por ejecución (la más reciente arriba). Mantener < 150 líneas.

## 2026-12-05 (3ª ejecución, continuada a pedido) · GLOTÓN

- Juego: `gloton` · Spec: `specs/16-gloton-juego-real.md` (diseño nuevo: laberinto 31×23 generado una vez con semilla, anillo + rombos, IA cazador/emboscador/espejo/errante) · Rama: `spec-16-gloton-juego-real` · PR: https://github.com/juanignaciorc/05-arcade-vault/pull/27 · Resultado: ok (la noche quedó en draft por límite de uso; el usuario pidió continuar y se terminó en la misma sesión)
- Migración aplicada con el MCP → versión `20261205212057`; archivo local creado después con esa versión.
- Ya no quedan juegos simulados en el catálogo: la próxima noche termina en `nada-que-hacer` salvo que el usuario elija un diseño nuevo.
- **Lección:** el generador de laberintos con semilla + validador (conexo, sin callejones, simétrico) es rápido y garantiza originalidad; guardar el script en el scratchpad no alcanza, la spec documenta cómo se hizo.
- **Lección:** un bot BFS que calcula desde la casilla que *deja* oscila a mitad de casilla; calcular desde la casilla destino y no pedir la inversa salvo peligro.
- **Lección:** el límite de uso puede cortar la noche: commitear y pushear temprano (spec + cada paso) para que una PR draft tenga algo útil.

## 2026-12-05 (2ª ejecución) · DUELO PIXEL

- Juego: `duelo-pixel` · Spec: `specs/15-duelo-pixel-juego-real.md` (diseño nuevo: escalera de rivales CPU, 3 goles por rival, vidas = goles recibidos; sin 2 jugadores, se corrigió el `long` del catálogo) · Rama: `spec-15-duelo-pixel-juego-real` · PR: https://github.com/juanignaciorc/05-arcade-vault/pull/26 · Resultado: ok
- Migración aplicada con el MCP → versión `20261205104308`; el archivo local se creó después con esa versión (lección anterior aplicada, sin renombrar).
- **Lección:** `next start` mostró MODO DEMO porque el build reutilizó `.next/cache` (catálogo con `cacheLife("days")`) de un build anterior a la migración. Hacer `rm -rf .next` antes del build de verificación posterior a la migración.
- **Lección:** `TaskStop` sobre `npx next start` deja vivo el proceso `node … next start` hijo, que sigue ocupando el puerto y sirviendo el build viejo (chunks 500). Lanzar con `exec node node_modules/next/dist/bin/next start -p <puerto>` o matar el PID que da `netstat`.
- **Lección:** nunca dejar un `cat >> /dev/null` (u otro comando que lea stdin) en un bash: se cuelga hasta el timeout.
- Playwright: el del cache npx (`npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright`) con `createRequire` + `chromium.launch({ channel: "chrome" })` funciona en headless sin depender del panel oculto.
- Queda solo `gloton` como simulado (costo L, cuidado de originalidad).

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
