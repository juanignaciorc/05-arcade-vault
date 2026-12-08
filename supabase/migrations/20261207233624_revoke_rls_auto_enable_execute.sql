-- Security checklist: `rls_auto_enable()` is the event-trigger function that
-- turns on RLS for every new table in `public`. Being SECURITY DEFINER in an
-- exposed schema, the linter flags it as callable via /rest/v1/rpc by `anon`
-- and `authenticated`. Event triggers don't need EXECUTE grants to fire, so
-- revoking it from the API roles changes nothing for the trigger itself.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
