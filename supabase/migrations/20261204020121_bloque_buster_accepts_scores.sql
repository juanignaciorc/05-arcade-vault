-- SPEC 08: BLOQUE BUSTER becomes a real game and saves scores.
-- Title, texts, cover, category, color and sort_order do not change.
update public.games
set accepts_scores = true
where id = 'bloque-buster';
