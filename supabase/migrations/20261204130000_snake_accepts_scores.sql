-- SPEC 09: SNAKE becomes a real game that saves scores.
-- The row already has id 'snake' and title 'SNAKE'; texts, cover, color and sort_order stay.
update public.games
set accepts_scores = true
where id = 'snake';
