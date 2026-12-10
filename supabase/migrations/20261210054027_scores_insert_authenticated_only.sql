-- SPEC 22: los invitados juegan, pero solo las cuentas escriben en el ranking.
--
-- Desde SPEC 22 cualquiera abre /games/<id>/play sin sesión. saveScore ya
-- rechaza a los invitados, pero la RLS todavía dejaba insertar a `anon` con
-- user_id nulo usando la publishable key. Esta migración deja la base como la
-- barrera real: solo `authenticated` inserta, y siempre con su propio user_id.
--
-- Las filas viejas con user_id nulo no se tocan (siguen en el leaderboard), y
-- el `on delete set null` de user_id no pasa por esta política.

-- ─── RLS ──────────────────────────────────────────────────────────────────
drop policy if exists "scores: inserción en juegos que aceptan puntuaciones" on public.scores;

create policy "scores: inserción en juegos que aceptan puntuaciones"
  on public.scores for insert
  to authenticated
  with check (
    exists (
      select 1 from public.games g
      where g.id = game_id and g.accepts_scores
    )
    and user_id = (select auth.uid())
  );

-- ─── privilegios ──────────────────────────────────────────────────────────
-- anon tenía insert por columnas (game_id, initials, score): se quita todo.
-- authenticated conserva insert (game_id, initials, score, user_id).
revoke insert (game_id, initials, score) on public.scores from anon;
revoke insert on public.scores from anon;
