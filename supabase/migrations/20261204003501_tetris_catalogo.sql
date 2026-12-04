-- SPEC 07: the "caida" catalog entry becomes TETRIS, a real game that accepts scores.
-- The id, cover, category, color and sort_order do not change.
update public.games
set accepts_scores = true,
    title = 'TETRIS',
    short = 'Encaja las piezas antes de que el techo te aplaste.',
    long  = 'El clásico de piezas que caen. Rótalas, encástralas y limpia líneas para sobrevivir. La velocidad aumenta sin piedad cada 10 líneas.'
where id = 'caida';
