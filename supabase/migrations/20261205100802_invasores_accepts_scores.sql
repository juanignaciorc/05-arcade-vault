-- SPEC 14: INVASORES becomes a real game that saves scores.
-- The row already exists; title, texts, cover, color, category and sort_order stay.
update public.games
set accepts_scores = true
where id = 'invasores';
