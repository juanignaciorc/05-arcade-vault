-- SPEC 12: RANARIA becomes a real game that saves scores.
-- Texts, cover, category, color and sort_order stay.
update public.games
set accepts_scores = true
where id = 'ranaria';
