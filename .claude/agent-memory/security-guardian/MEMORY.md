# security-guardian — memoria

Proyecto Supabase: `vhppaupcvsmnxayomhxg`. Fuente de verdad: `references/security/checklist.md`.

## Estado conocido (semilla, 2026-12-07 — tomada del checklist, re-verificar en la primera auditoría)

| Ítem                                           | Estado           | Nota                                                            |
| ---------------------------------------------- | ---------------- | --------------------------------------------------------------- |
| RLS en `games`, `scores`, `profiles`           | sin-verificar    | checklist dice ok (verificado en remoto 2026-12-07)             |
| Vistas `leaderboard`/`game_stats` invoker      | sin-verificar    | creadas con `security_invoker = true`                           |
| `scores` select por columna sin `user_id`      | sin-verificar    | checklist dice ok                                               |
| `rls_auto_enable()` EXECUTE anon/authenticated | sin-verificar    | revocado en `20261207233624_revoke_rls_auto_enable_execute.sql` |
| `service_role` en el código                    | sin-verificar    | checklist dice ok                                               |
| Headers en `next.config.ts`                    | sin-verificar    | nosniff, DENY, strict-origin-when-cross-origin                  |
| CSP / HSTS                                     | sin-verificar    | no configurados aún                                             |
| Password requirements (dashboard)              | ok               | activado 2026-12-07 (confirmado por el usuario)                 |
| Minimum password length 8 (dashboard)          | manual-pendiente |                                                                 |
| Leaked password protection (dashboard)         | manual-pendiente | requiere plan Pro                                               |
| Rate limit sign-ups 15/5 min (dashboard)       | manual-pendiente |                                                                 |

## Excepciones aceptadas

- `is_alias_available(text)` ejecutable por `anon`: intencional (chequeo de alias en el registro; solo devuelve booleano).
- Advisor `auth_leaked_password_protection`: aceptado hasta que se active el paso manual (requiere plan Pro).

## Hallazgos abiertos

- (ninguno registrado todavía)

## Historial

- 2026-12-07: agente creado; memoria sembrada desde el checklist.
