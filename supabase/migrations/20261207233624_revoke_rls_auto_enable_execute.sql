-- Security checklist: `rls_auto_enable()` is the event-trigger function that
-- turns on RLS for every new table in `public`. Being SECURITY DEFINER in an
-- exposed schema, the linter flags it as callable via /rest/v1/rpc by `anon`
-- and `authenticated`. Event triggers don't need EXECUTE grants to fire, so
-- revoking it from the API roles changes nothing for the trigger itself.
--
-- Guarded: the function was created from the dashboard, not by a migration, so
-- a database built only from the repo doesn't have it yet at this point.
-- 20261208015224_codify_rls_auto_enable.sql creates it and repeats the revoke.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end;
$$;
