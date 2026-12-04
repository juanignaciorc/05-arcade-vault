-- The catalog id "bloque-buster" becomes "block-buster" (title BLOCK BUSTER).
-- scores.game_id has no ON UPDATE CASCADE and sort_order is unique, so: free the old row's
-- sort_order, insert the new row as a copy, move its scores over and delete the old row.
-- Existing scores are kept.
update public.games set sort_order = -1 where id = 'bloque-buster';

insert into public.games (id, title, short, long, cat, cover, color, accepts_scores, sort_order)
select 'block-buster', 'BLOCK BUSTER', short, long, cat, cover, color, accepts_scores, 1
from public.games
where id = 'bloque-buster';

update public.scores set game_id = 'block-buster' where game_id = 'bloque-buster';

delete from public.games where id = 'bloque-buster';
