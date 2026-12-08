-- SPEC 19: rate limiting for the auth and contact Server Actions.
--
-- Supabase Auth's own rate limits only see the Next server's IP (the publishable
-- key cannot forward the player's IP), so the app counts attempts per player
-- itself. Counters live in `private`, a schema the Data API does not expose.
-- Keys are HMAC-SHA256 hex digests computed on the server with a server-only
-- secret: no IP or email is ever stored in plain text, and a caller of the RPC
-- cannot target another player's key.

-- ─── storage ──────────────────────────────────────────────────────────────
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.rate_limits (
  bucket       text        not null check (bucket ~ '^[a-z0-9_:-]{1,32}$'),
  key          text        not null check (key ~ '^[0-9a-f]{64}$'),
  window_start timestamptz not null,
  hits         integer     not null default 1 check (hits >= 1),
  primary key (bucket, key, window_start)
);

-- No policies: only the SECURITY DEFINER function below touches the table.
alter table private.rate_limits enable row level security;
revoke all on private.rate_limits from public, anon, authenticated;

-- ─── consume ──────────────────────────────────────────────────────────────
-- Fixed window: counts one hit for (bucket, key) in the current window and
-- returns true while the count stays within p_max. Expired rows are deleted
-- opportunistically (windows last at most one day, so 2 days is always safe).
create function public.rate_limit_consume(
  p_bucket text,
  p_key text,
  p_max integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window timestamptz;
  v_hits   integer;
begin
  if p_bucket is null or p_bucket !~ '^[a-z0-9_:-]{1,32}$'
     or p_key is null or p_key !~ '^[0-9a-f]{64}$'
     or p_max is null or p_max not between 1 and 1000
     or p_window_seconds is null or p_window_seconds not between 1 and 86400 then
    raise exception 'invalid rate limit arguments' using errcode = '22023';
  end if;

  v_window := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds
  );

  insert into private.rate_limits as r (bucket, key, window_start, hits)
  values (p_bucket, p_key, v_window, 1)
  on conflict (bucket, key, window_start)
    do update set hits = r.hits + 1
  returning r.hits into v_hits;

  if random() < 0.01 then
    delete from private.rate_limits
    where window_start < now() - interval '2 days';
  end if;

  return v_hits <= p_max;
end;
$$;

-- The server calls it with the publishable key (role anon, or authenticated
-- when a session cookie is present). Accepted advisor exception: see
-- references/security/checklist.md.
revoke all on function public.rate_limit_consume(text, text, integer, integer) from public;
grant execute on function public.rate_limit_consume(text, text, integer, integer)
  to anon, authenticated;
