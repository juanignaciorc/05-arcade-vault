# security-guardian — memoria

Proyecto Supabase: `vhppaupcvsmnxayomhxg`. Fuente de verdad: `references/security/checklist.md`.

## Estado por ítem (última auditoría completa: 2026-12-07)

| Ítem                                           | Estado           | Nota                                                                           |
| ---------------------------------------------- | ---------------- | ------------------------------------------------------------------------------ |
| RLS en `games`, `scores`, `profiles`           | ok (2026-12-07)  | relrowsecurity = true                                                          |
| Políticas (`pg_policies`)                      | ok (2026-12-07)  | 4 políticas; sin escrituras permisivas; profiles select `(select auth.uid())`  |
| Grants tablas / columnas                       | ok (2026-12-07)  | scores select por columna sin user_id; insert user_id solo authenticated       |
| Vistas `leaderboard`/`game_stats` invoker      | ok (2026-12-07)  | reloptions security_invoker=true                                               |
| Funciones SECURITY DEFINER                     | ok (2026-12-07)  | search_path fijado en las 3; handle_new_user y rls_auto_enable sin EXECUTE API |
| Constraints de datos                           | ok (2026-12-07)  |                                                                                |
| Extensiones en public                          | ok (2026-12-07)  | ninguna                                                                        |
| Migraciones repo ↔ remoto (13)                 | ok (2026-12-07)  | versiones y nombres coinciden                                                  |
| `rls_auto_enable`/`ensure_rls` fuera del repo  | ok               | `20261208015224_codify_rls_auto_enable.sql` aplicada 2026-12-07                |
| Secuencia + default privileges a anon/auth     | ok               | `20261208015225_harden_default_privileges.sql` aplicada 2026-12-07             |
| Secretos / service_role / .env                 | ok (2026-12-07)  | git grep limpio; solo .env.example versionado                                  |
| server-only / 'use cache'                      | ok (2026-12-07)  |                                                                                |
| Server Actions (validación, errores fijos)     | ok (2026-12-07)  |                                                                                |
| Open redirect `safeNext`                       | ok (2026-12-07)  | corregido: aceptaba `/\t/evil.com`, `/\n/evil.com`                             |
| XSS sinks                                      | ok (2026-12-07)  | ninguno                                                                        |
| Headers nosniff/DENY/Referrer/Permissions/HSTS | ok (2026-12-07)  | Permissions-Policy y HSTS (solo prod) agregados; verificado con curl           |
| CSP                                            | ok               | SPEC 20, `lib/csp.ts`; `'unsafe-inline'` aceptado (2026-12-08)                 |
| Rate limiting propio (auth + contacto)         | pendiente-spec   | `specs/19-rate-limit-server-actions.md`                                        |
| npm audit (prod)                               | ok (2026-12-07)  | 0 vulnerabilidades                                                             |
| Password requirements (dashboard)              | ok               | confirmado por el usuario 2026-12-07                                           |
| Minimum password length 8 (dashboard)          | ok               | confirmado por el usuario 2026-12-07                                           |
| Leaked password protection (dashboard)         | aceptado         | diferido por decisión del usuario 2026-12-07 (plan Pro); advisor lo marca      |
| Rate limit sign-ups 15/5 min (dashboard)       | manual-pendiente | NO bajarlo antes de SPEC 19: Supabase ve la IP del servidor para todos         |
| Resto de `supabase-auth-setup.md` (URL, SMTP…) | manual-pendiente | sin confirmación del usuario                                                   |

## Excepciones aceptadas

- CSP con `script-src`/`style-src` `'unsafe-inline'` (SPEC 20): aceptado por el usuario 2026-12-08; un nonce rompe el shell prerenderado de cacheComponents.

- `is_alias_available(text)` ejecutable por `anon` y `authenticated`: intencional (solo devuelve booleano). Advisor lints 0028/0029.
- Advisor `auth_leaked_password_protection`: aceptado hasta que se active el paso manual (requiere plan Pro).
- `rate_limit_consume(text, text, integer, integer)` ejecutable por `anon` y `authenticated` (lints 0028/0029): aceptado por el usuario (SPEC 19, 2026-12-07); claves HMAC, no puede apuntar a otro jugador.
- `rls_enabled_no_policy` (INFO) en `private.rate_limits`: intencional (solo la escribe la función; esquema no expuesto).
- Advisor perf `unused_index` `scores_user_idx`: no es de seguridad; esperable con la base recién recreada.

## Hallazgos abiertos

- [resuelto 2026-12-07] Deriva `rls_auto_enable()`/`ensure_rls`: codificada en `20261208015224` y `20261207233624` protegida con `to_regprocedure` (el usuario lo aprobó).
- [medio] Rate limits de Auth comparten la IP del servidor (publishable key no permite `Sb-Forwarded-For`). Contacto sin límite. → SPEC 19.
- [resuelto 2026-12-08] CSP → SPEC 20 implementada (`'unsafe-inline'` aceptado por el usuario: nonce incompatible con cacheComponents).
- [bajo] `scores_id_seq` con UPDATE para anon/authenticated; default privileges amplios en `public`. → migración `..015225`.
- [bajo] Local `config.jsonc`: `secure_password_change: false`, `enable_confirmations: false` (difiere del remoto; solo local).

## Notas técnicas

- Server Actions de auth llaman a Supabase desde el servidor: cualquier límite "por IP" de Supabase ve la IP del server.
- `npm run lint` falla por `.claude/worktrees/` (worktrees locales, excluidos en `.git/info/exclude`); usar `npx eslint --ignore-pattern ".claude/worktrees/**" .`.
- La base remota se recreó el 2026-12-07 aplicando las 13 migraciones; `auth.users` vaciado.

## Historial

- 2026-12-07: agente creado; memoria sembrada desde el checklist.
- 2026-12-07: primera auditoría completa. Fix `safeNext` + headers; 2 migraciones y SPEC 19/20 escritas (sin aplicar ni aprobar).
- 2026-12-07: el usuario confirmó Minimum password length 8 en el dashboard y difirió leaked password protection. Migraciones 20261208015224 y 20261208015225 aplicadas en remoto (15/15) y verificadas; advisor: solo is_alias_available (aceptado) y leaked password (aceptado).
