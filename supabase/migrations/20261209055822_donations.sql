-- SPEC 21: donations with Mercado Pago Checkout Pro.
--
-- `public.donations` records every Mercado Pago payment of a donation, as the
-- webhook sees it after re-fetching the payment from the Mercado Pago API.
-- Future specs (donor dashboard, Hall of Fame badge) read it: a "donor" is a
-- user with at least one `approved` row.
--
-- Writes: only `public.record_donation`, a SECURITY DEFINER function that the
-- Next server calls with the publishable key (no service_role, by project
-- rule). It is protected by a shared server-only secret whose sha256 lives in
-- `private.app_secrets`. That row is NOT part of any migration (the secret
-- differs per environment and must not be in the repo): it is loaded by hand
-- on each project, see references/mercadopago-setup.md. Without the row, the
-- function rejects every call.
--
-- Reads: no public read. Each authenticated user reads only their own rows, and
-- only the columns a future "my donations" view needs (never the Mercado Pago
-- ids).

-- ─── donations ────────────────────────────────────────────────────────────
create table if not exists public.donations (
  id            uuid        primary key default gen_random_uuid(),
  mp_payment_id bigint      not null unique check (mp_payment_id > 0),
  external_ref  uuid        not null,
  user_id       uuid        null references auth.users on delete set null,
  amount_ars    integer     not null check (amount_ars between 1000 and 1000000),
  status        text        not null check (status in (
                  'pending', 'in_process', 'approved', 'rejected',
                  'cancelled', 'refunded', 'charged_back'
                )),
  approved_at   timestamptz null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists donations_user_id_idx
  on public.donations (user_id)
  where user_id is not null;

alter table public.donations enable row level security;

revoke all on public.donations from public, anon, authenticated;
grant select (id, amount_ars, status, approved_at, created_at)
  on public.donations to authenticated;

drop policy if exists "donations: read own" on public.donations;
create policy "donations: read own"
  on public.donations
  for select
  to authenticated
  using (user_id = (select auth.uid()));

-- ─── shared secrets (hashes only) ─────────────────────────────────────────
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.app_secrets (
  name        text primary key check (name ~ '^[a-z0-9_]{1,32}$'),
  secret_hash text not null check (secret_hash ~ '^[0-9a-f]{64}$')
);

-- No policies: only SECURITY DEFINER functions read it.
alter table private.app_secrets enable row level security;
revoke all on private.app_secrets from public, anon, authenticated;

-- ─── record_donation ──────────────────────────────────────────────────────
-- Upsert by Mercado Pago payment id (notifications can repeat or arrive out of
-- order; the caller always passes the payment's current state, re-fetched from
-- the Mercado Pago API). On update only the state columns change: user_id,
-- amount and external_ref keep the values of the first insert.
create or replace function public.record_donation(
  p_secret       text,
  p_payment_id   bigint,
  p_external_ref uuid,
  p_user_id      uuid,
  p_amount_ars   integer,
  p_status       text,
  p_approved_at  timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_expected text;
  v_user_id  uuid;
begin
  select s.secret_hash into v_expected
  from private.app_secrets s
  where s.name = 'donations_webhook';

  if v_expected is null
     or p_secret is null
     or length(p_secret) not between 32 and 256
     or encode(sha256(convert_to(p_secret, 'UTF8')), 'hex') <> v_expected then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  if p_payment_id is null or p_payment_id <= 0
     or p_external_ref is null
     or p_amount_ars is null
     or p_status is null then
    raise exception 'invalid donation arguments' using errcode = '22023';
  end if;

  -- An unknown user id (deleted account, bad metadata) never fails the call.
  select u.id into v_user_id from auth.users u where u.id = p_user_id;

  insert into public.donations as d
    (mp_payment_id, external_ref, user_id, amount_ars, status, approved_at)
  values
    (p_payment_id, p_external_ref, v_user_id, p_amount_ars, p_status, p_approved_at)
  on conflict (mp_payment_id) do update
    set status      = excluded.status,
        approved_at = excluded.approved_at,
        updated_at  = now();
end;
$$;

-- The webhook calls it with the publishable key (role anon). Accepted advisor
-- exception, guarded by the secret: see references/security/checklist.md.
revoke all on function public.record_donation(text, bigint, uuid, uuid, integer, text, timestamptz)
  from public;
grant execute on function public.record_donation(text, bigint, uuid, uuid, integer, text, timestamptz)
  to anon, authenticated;
