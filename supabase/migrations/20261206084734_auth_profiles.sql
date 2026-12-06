-- SPEC 18: perfiles de usuario (alias) creados por trigger al nacer cada usuario.

-- ─── profiles ─────────────────────────────────────────────────────────────
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  alias      text not null unique check (alias ~ '^[a-z0-9_]{3,16}$'),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Cada usuario lee solo su propio perfil (el Nav lo necesita).
create policy "profiles: cada usuario lee el suyo"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));

-- Nadie inserta ni actualiza desde el cliente: solo el trigger.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;

-- ─── alias al nacer el usuario ────────────────────────────────────────────
-- Registro con contraseña: el alias elegido (raw_user_meta_data.alias), tal cual
-- si ya es válido. OAuth: user_name (GitHub), preferred_username o la parte local
-- del email, normalizado y recortado a 12. Si el alias está ocupado se prueba
-- <base>_2, <base>_3, … (máx. 16 en total). Nunca falla por el alias: un error
-- aquí bloquearía el registro entero.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  chosen       text := new.raw_user_meta_data ->> 'alias';
  candidate    text;
  base         text;
  result_alias text;
  n            int := 1;
begin
  if chosen is not null and chosen ~ '^[a-z0-9_]{3,16}$' then
    base := chosen;
  else
    candidate := coalesce(
      nullif(chosen, ''),
      nullif(new.raw_user_meta_data ->> 'user_name', ''),
      nullif(new.raw_user_meta_data ->> 'preferred_username', ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), '')
    );
    base := left(regexp_replace(lower(coalesce(candidate, '')), '[^a-z0-9_]', '_', 'g'), 12);
    if length(base) < 3 then
      base := 'jugador';
    end if;
  end if;

  result_alias := base;
  loop
    begin
      insert into public.profiles (id, alias) values (new.id, result_alias);
      return new;
    exception when unique_violation then
      n := n + 1;
      result_alias := left(base, 16 - length(n::text) - 1) || '_' || n;
    end;
  end loop;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─── disponibilidad de alias ──────────────────────────────────────────────
-- La usa signUp antes de registrar, para responder "ESE ALIAS YA ESTÁ EN USO".
create function public.is_alias_available(p_alias text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(p_alias ~ '^[a-z0-9_]{3,16}$', false)
     and not exists (select 1 from public.profiles p where p.alias = p_alias);
$$;

revoke all on function public.is_alias_available(text) from public;
grant execute on function public.is_alias_available(text) to anon, authenticated;
