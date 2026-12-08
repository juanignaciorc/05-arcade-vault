-- Security audit 2026-12-07 (security-guardian): repo <-> remote drift.
--
-- `public.rls_auto_enable()` and the event trigger `ensure_rls` exist in the
-- remote project (created outside the migrations, from the dashboard) but in no
-- migration file. Migration 20261207233624 already revokes EXECUTE on that
-- function, so a database built only from the repo (`supabase db reset`, a new
-- environment, a branch) either fails there or ends up without the automatic
-- RLS safety net for new tables in `public`.
--
-- This migration codifies the exact remote definition (pg_get_functiondef on
-- 2026-12-08) so the repo is the source of truth. It is idempotent: on the
-- remote it replaces the function with the same body, keeps the existing event
-- trigger and re-applies the revoke.

create or replace function public.rls_auto_enable()
returns event_trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  cmd record;
  tbl name;
begin
  for cmd in
    select *
    from pg_event_trigger_ddl_commands()
    where command_tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      and object_type in ('table', 'partitioned table')
  loop
    if cmd.schema_name is not null
       and cmd.schema_name in ('public')
       and cmd.schema_name not in ('pg_catalog', 'information_schema')
       and cmd.schema_name not like 'pg_toast%'
       and cmd.schema_name not like 'pg_temp%' then
      begin
        select c.relname into tbl from pg_catalog.pg_class c where c.oid = cmd.objid;
        execute format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        raise log 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      exception
        when others then
          raise log 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      end;
    else
      raise log 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
    end if;
  end loop;
end;
$$;

-- Event triggers fire without EXECUTE grants: keep it out of /rest/v1/rpc.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

do $$
begin
  if not exists (select 1 from pg_catalog.pg_event_trigger where evtname = 'ensure_rls') then
    create event trigger ensure_rls
      on ddl_command_end
      when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      execute function public.rls_auto_enable();
  end if;
end;
$$;
