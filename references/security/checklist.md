## Checklist de seguridad básico

- [x] RLS: Row Level Security habilitado en las tablas `games`, `scores` y `profiles` (verificado en la base remota). `leaderboard` y `game_stats` son **vistas**: no llevan RLS propio, se crean con `security_invoker = true` y por eso aplican el RLS de `scores`/`games` con los permisos de quien consulta.
- [ ] Minimum password length — mínimo 8 caracteres. **Manual** en el dashboard (Authentication → Sign In / Providers → Email). La app ya lo exige (`PASSWORD_MIN` en `lib/auth.ts`) y `supabase/config.jsonc` lo tiene en 8 para el entorno local.
- [x] Password requirements — activado en el dashboard (2026-12-07): `Lowercase, uppercase letters, digits and symbols`. La app aplica la misma regla en `validatePassword` (`lib/auth.ts`), muestra la pista bajo el campo de registro y de nueva contraseña, y `weak_password` se traduce a `LA CONTRASEÑA NECESITA MAYÚSCULA, MINÚSCULA, NÚMERO Y SÍMBOLO`. SPEC 18 actualizada.
- [ ] Leaked password protection — **manual** en el dashboard (Authentication → Sign In / Providers → Email → _Prevent use of leaked passwords_). Requiere plan Pro.
- [ ] Max signup rate — limitar signups por IP (anti-bot). **Manual** en el dashboard (Authentication → Rate Limits → _sign-ups and sign-ins_: 15 cada 5 min). Local: `supabase/config.jsonc`.
- [x] Headers de seguridad en Next.js — `next.config.ts` envía `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` y `Referrer-Policy: strict-origin-when-cross-origin` en todas las rutas.

Los tres pasos manuales también están en `references/supabase-auth-setup.md`. La configuración de Auth del proyecto remoto no se cambia con migraciones ni con el MCP de Supabase.

## Por el lado de Supabase

- [x] Security Advisor revisado (2026-12-07):
  - `rls_auto_enable()` (función `SECURITY DEFINER` del event trigger que activa RLS en tablas nuevas) era ejecutable por `anon`/`authenticated` vía `/rest/v1/rpc`. Se revocó con la migración `20261207233624_revoke_rls_auto_enable_execute.sql`.
  - `is_alias_available(text)` sigue ejecutable por `anon`: **es intencional** (el formulario de registro chequea el alias antes de crear la cuenta). Solo devuelve un booleano.
  - `auth_leaked_password_protection`: se resuelve con el paso manual de arriba.
- [x] Sin `service_role` en el código; los clientes usan la publishable key y RLS.
- [x] Lectura de `scores` concedida por columna, sin `user_id`.

## Auditoría repetible

El agente `security-guardian` (`.claude/agents/security-guardian.md`) audita la base de datos y la aplicación contra este checklist, corrige lo acotado, escribe migraciones (sin aplicarlas) y mantiene este archivo al día. Su memoria está en `.claude/agent-memory/security-guardian/MEMORY.md`.
