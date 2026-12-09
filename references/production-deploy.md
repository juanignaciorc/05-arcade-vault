# Pasar Arcade Vault a producción (Supabase dev → prod)

Runbook para replicar en el proyecto Supabase de **producción** la estructura, el catálogo y la configuración del proyecto de **desarrollo** (`vhppaupcvsmnxayomhxg`).

**Regla de oro: Claude (y cualquier agente) solo tiene acceso a dev.** Todo lo que toca prod lo hace una persona, en su propia terminal y en el dashboard. Este archivo usa placeholders (`<prod-ref>`, `<dominio-prod>`, `<dominio-verificado>`): nunca escribas valores reales de prod en el repo.

## Qué se migra y qué no

| Qué                                                                                  | Cómo llega a prod                         |
| ------------------------------------------------------------------------------------ | ----------------------------------------- |
| Esquema: tablas, vistas, RLS, grants, funciones, triggers, `private.rate_limits`     | Migraciones (`supabase db push`), fase 2  |
| Catálogo de juegos (8, todos con `accepts_scores = true`)                            | Las mismas migraciones lo insertan        |
| Usuarios, perfiles, puntuaciones                                                     | **No se migran**: los de dev son de prueba |
| Auth: URLs, Email, contraseñas, SMTP, plantillas, rate limits, Google/GitHub         | A mano en el dashboard, fase 3            |
| API keys y variables de entorno                                                      | A mano en el hosting, fase 4              |

Dev no tiene buckets de Storage, edge functions ni pg_cron, y usa solo las extensiones que Supabase trae por defecto (`pgcrypto`, `uuid-ossp`, `pg_stat_statements`, `supabase_vault`).

## Fase 0: aislamiento

- [ ] Crear prod en una **organización de Supabase distinta** de la de dev. El token OAuth del MCP de Supabase se concede por organización: al autorizar el MCP, elegir solo la organización de dev. `.mcp.json` fija `project_ref` de dev, pero eso limita las herramientas, no el token.
- [ ] No agregar prod a `.mcp.json` ni a ningún `.env*` del repo. Los secretos de prod viven en el hosting y en el gestor de contraseñas.
- [ ] Ejecutar los comandos contra prod en **una terminal propia, fuera de Claude Code** (no con `! comando`: la salida, con la contraseña, entraría en el contexto del agente).
- [ ] **No** ejecutar `supabase link --project-ref <prod-ref>` en esta carpeta: reescribe `supabase/.temp/project-ref`, que apunta a dev (lo usan `npm run db:types` y la CLI). Para prod siempre `--db-url`.
- `.claude/settings.json` niega a Claude `supabase link`, `supabase db push`, `--db-url` y leer `.env.production*`.

## Fase 1: crear el proyecto prod

- [ ] Postgres **17** (como dev y `db.major_version` en `supabase/config.jsonc`), región cercana al hosting.
- [ ] Guardar la contraseña de la base en el gestor de contraseñas.
- La opción de "RLS automático" del asistente da igual: `20261208015224_codify_rls_auto_enable.sql` crea `rls_auto_enable()` + el event trigger `ensure_rls`, o los deja como están.

## Fase 2: esquema y catálogo

En una terminal externa, desde la raíz del repo, con `master` actualizado:

```bash
# Dashboard de prod → Connect → Session pooler (puerto 5432)
export PROD_DB_URL='postgresql://postgres.<prod-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres'

npx supabase db push --db-url "$PROD_DB_URL" --dry-run   # lista las migraciones pendientes (16 la primera vez)
npx supabase db push --db-url "$PROD_DB_URL"
npx supabase migration list --db-url "$PROD_DB_URL"       # todas con Local = Remote

unset PROD_DB_URL
```

PowerShell: `$env:PROD_DB_URL = '…'` y al final `Remove-Item Env:PROD_DB_URL`.

### Verificación (SQL Editor de prod)

```sql
select id, accepts_scores, sort_order from public.games order by sort_order;
```

Esperado: `block-buster`, `tetris`, `snake`, `gloton`, `invasores`, `rocas`, `ranaria`, `duelo-pixel` (sort_order 1–8), todos `true`.

```sql
select 'policy' kind, tablename||' · '||policyname||' · '||cmd||' · '||array_to_string(roles,',') detail from pg_policies where schemaname='public'
union all
select 'col_grant', table_name||'.'||column_name||' · '||grantee||' · '||privilege_type from information_schema.column_privileges where table_schema='public' and table_name='scores' and grantee in ('anon','authenticated')
union all
select 'function', p.proname||'('||pg_get_function_identity_arguments(p.oid)||') · definer='||p.prosecdef||' · exec='||coalesce((select string_agg(distinct grantee,',') from information_schema.routine_privileges r where r.routine_schema=n.nspname and r.routine_name=p.proname and grantee in ('anon','authenticated','public','PUBLIC')),'-') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private')
union all
select 'trigger', tgname||' on '||tgrelid::regclass from pg_trigger where not tgisinternal and tgrelid::regclass::text in ('auth.users','public.scores','public.profiles','public.games')
union all
select 'event_trigger', evtname from pg_event_trigger where evtname = 'ensure_rls'
union all
select 'view', schemaname||'.'||viewname from pg_views where schemaname='public'
union all
select 'rls', schemaname||'.'||tablename||' rls='||rowsecurity from pg_tables where schemaname in ('public','private')
order by 1,2;
```

Resultado esperado (tomado de dev el 2026-12-08):

```
col_grant      scores.created_at · anon · SELECT
col_grant      scores.created_at · authenticated · SELECT
col_grant      scores.game_id · anon · INSERT
col_grant      scores.game_id · anon · SELECT
col_grant      scores.game_id · authenticated · INSERT
col_grant      scores.game_id · authenticated · SELECT
col_grant      scores.id · anon · SELECT
col_grant      scores.id · authenticated · SELECT
col_grant      scores.initials · anon · INSERT
col_grant      scores.initials · anon · SELECT
col_grant      scores.initials · authenticated · INSERT
col_grant      scores.initials · authenticated · SELECT
col_grant      scores.score · anon · INSERT
col_grant      scores.score · anon · SELECT
col_grant      scores.score · authenticated · INSERT
col_grant      scores.score · authenticated · SELECT
col_grant      scores.user_id · authenticated · INSERT        ← user_id nunca con SELECT
event_trigger  ensure_rls
function       handle_new_user() · definer=true · exec=-
function       is_alias_available(p_alias text) · definer=true · exec=anon,authenticated
function       rate_limit_consume(p_bucket text, p_key text, p_max integer, p_window_seconds integer) · definer=true · exec=anon,authenticated
function       rls_auto_enable() · definer=true · exec=-
policy         games · games: lectura pública · SELECT · anon,authenticated
policy         profiles · profiles: cada usuario lee el suyo · SELECT · authenticated
policy         scores · scores: inserción en juegos que aceptan puntuaciones · INSERT · anon,authenticated
policy         scores · scores: lectura pública · SELECT · anon,authenticated
rls            private.rate_limits rls=true
rls            public.games rls=true
rls            public.profiles rls=true
rls            public.scores rls=true
trigger        on_auth_user_created on auth.users
view           public.game_stats
view           public.leaderboard
```

- [ ] **Advisors** (Database → Advisors → Security y Performance): sin errores. Solo se acepta `auth_leaked_password_protection` mientras siga diferido (requiere plan Pro).

## Fase 3: configuración del dashboard

Seguir `references/supabase-auth-setup.md` sección por sección con estos valores:

| Área                                | Prod                                                                                                                                              |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| URL Configuration → Site URL        | `https://<dominio-prod>`                                                                                                                          |
| URL Configuration → Redirect URLs   | **solo** `https://<dominio-prod>/**` (sin localhost)                                                                                              |
| Email provider                      | activado, **Confirm email** activado                                                                                                              |
| Contraseñas                         | mínimo `8`; `Lowercase, uppercase letters, digits and symbols` (igual que `validatePassword` en `lib/auth.ts`)                                    |
| SMTP (Resend)                       | `smtp.resend.com`, `465`, user `resend`, password = **API key nueva solo de envío** para prod; remitente `no-reply@<dominio-verificado>`, nombre `Arcade Vault` |
| Rate Limits                         | emails ≈ 30/h; sign-ups + sign-ins: default (30 / 5 min) o más, **nunca menos**                                                                  |
| Plantillas                          | Confirm signup y Reset password: asunto y cuerpo de la sección 5 de la guía                                                                      |
| Google                              | OAuth client **nuevo** de prod: origin `https://<dominio-prod>`, redirect `https://<prod-ref>.supabase.co/auth/v1/callback`                      |
| GitHub                              | **OAuth App nueva** (admite un solo callback): homepage `https://<dominio-prod>`, callback `https://<prod-ref>.supabase.co/auth/v1/callback`     |
| Data API (Settings → API)           | Exposed schemas `public`, `graphql_public` (**nunca** `private`); Max rows `1000`, igual que dev                                                 |

Prerequisito: `<dominio-verificado>` verificado en Resend (Domains). Con el remitente sandbox `onboarding@resend.dev` solo llegan correos al dueño de la cuenta de Resend.

## Fase 4: variables de entorno del hosting

| Variable                               | Valor                                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | `https://<prod-ref>.supabase.co`                                                                        |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` de prod (Settings → API Keys). **Nunca** `service_role` ni una secret key            |
| `SITE_URL`                             | `https://<dominio-prod>`, sin barra final, igual a la Site URL de Supabase                              |
| `RATE_LIMIT_SECRET`                    | **nuevo**, distinto del de dev: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `RESEND_API_KEY`                       | key de Resend de prod                                                                                   |
| `CONTACT_FROM_EMAIL`                   | `Arcade Vault <no-reply@<dominio-verificado>>`                                                          |
| `CONTACT_TO_EMAIL`                     | buzón real de contacto                                                                                  |

- [ ] El hosting o el proxy inverso **sobrescribe** `x-forwarded-for` (no le agrega valores). Si no, los límites por IP de SPEC 19 se pueden falsificar, o todos los jugadores caen en el bucket `"unknown"`.

## Fase 5: smoke test

- [ ] `/games` lista los 8 juegos; `/games/tetris` muestra el leaderboard vacío.
- [ ] Registro en `/auth`: el correo llega desde Resend, en español, y el enlace es `https://<dominio-prod>/auth/confirm?next=…&token_hash=…&type=email`.
- [ ] Login con Google y con GitHub; `SALIR` cierra la sesión.
- [ ] Sin sesión, `/games/tetris/play` redirige a `/auth?next=…`.
- [ ] Jugar y guardar un score: aparece en `/games/<id>` y en `/hall-of-fame`.
- [ ] Recuperar contraseña de punta a punta (`/auth?mode=forgot` → correo → `/auth/reset`).
- [ ] Formulario de `/about`: llega el correo.
- [ ] Muchos logins fallidos seguidos → mensaje de rate limit.

## Fase 6: de ahora en adelante

- **Todo** cambio en la base de dev (esquema, RLS, grants, funciones, catálogo, flags) es una migración: nunca SQL Editor, Table Editor ni `execute_sql` que escriba. Se crea en `supabase/migrations/`, se aplica en dev con `mcp__supabase__apply_migration`, se alinea el nombre del archivo con la versión que registró dev (`list_migrations`), se commitea y se mergea. Después, una persona repite la **fase 2** contra prod (`--dry-run` y luego `db push`). Detalle en `CLAUDE.md` → "Changing the database".
- Una migración ya aplicada no se edita ni se borra: se corrige con otra nueva.
- Datos de prueba de dev (scores, usuarios) no van en migraciones.
- Cambio de configuración de Auth o del dashboard: se actualiza `references/supabase-auth-setup.md` y se aplica a mano en **los dos** proyectos.
- `npm run db:types` genera los tipos desde dev. El esquema es el mismo porque sale de las mismas migraciones.
