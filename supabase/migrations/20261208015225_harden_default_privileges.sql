-- Security audit 2026-12-07 (security-guardian): least privilege for the API roles.
--
-- 1. `public.scores_id_seq` inherited USAGE/SELECT/UPDATE for `anon` and
--    `authenticated` from Supabase's default privileges. `scores.id` is
--    `generated always as identity`, whose nextval() does not check sequence
--    privileges, so the API roles never need them (UPDATE would allow setval()).
-- 2. Default privileges of `postgres` in `public` grant ALL on every new table
--    and sequence, and EXECUTE on every new function, to `anon` and
--    `authenticated`. Every migration of this project already revokes and grants
--    explicitly; this makes "nothing exposed unless granted" the default, so a
--    future table or SECURITY DEFINER function is not reachable via the API by
--    accident. Explicit grants in migrations keep working as before.
--
-- Not covered: default privileges owned by `supabase_admin` (only the platform
-- can change them; the objects of this project are created by `postgres`).

revoke all on sequence public.scores_id_seq from anon, authenticated;

alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;
-- EXECUTE for PUBLIC is a global (not per-schema) default: revoke it globally
-- for objects created by `postgres`, or anon would still inherit it via PUBLIC.
alter default privileges for role postgres
  revoke execute on functions from public;
