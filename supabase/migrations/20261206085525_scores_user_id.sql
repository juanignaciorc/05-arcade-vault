-- SPEC 18: las puntuaciones guardan el usuario si hay sesión.

-- ─── columna ──────────────────────────────────────────────────────────────
-- Nullable: las puntuaciones anónimas siguen igual. Si se borra la cuenta,
-- sus puntuaciones quedan anónimas y el leaderboard no cambia.
alter table public.scores
  add column user_id uuid null references auth.users (id) on delete set null;

create index scores_user_idx on public.scores (user_id) where user_id is not null;

-- ─── RLS ──────────────────────────────────────────────────────────────────
-- Misma condición de accepts_scores, más: user_id vacío o el del propio usuario.
drop policy "scores: inserción en juegos que aceptan puntuaciones" on public.scores;

create policy "scores: inserción en juegos que aceptan puntuaciones"
  on public.scores for insert
  to anon, authenticated
  with check (
    exists (
      select 1 from public.games g
      where g.id = game_id and g.accepts_scores
    )
    and (user_id is null or user_id = (select auth.uid()))
  );

-- ─── privilegios ──────────────────────────────────────────────────────────
-- Solo un usuario con sesión puede fijar user_id.
grant insert (user_id) on public.scores to authenticated;

-- Lectura por columnas, sin user_id: no se expone qué cuenta hizo cada
-- puntuación. leaderboard y game_stats no usan user_id.
revoke select on public.scores from anon, authenticated;
grant select (id, game_id, initials, score, created_at) on public.scores to anon, authenticated;
