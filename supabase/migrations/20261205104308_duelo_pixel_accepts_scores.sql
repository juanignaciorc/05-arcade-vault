-- SPEC 15: DUELO PIXEL becomes a real game that saves scores.
-- The 2-player mode is out of scope, so the long text stops promising it.
-- Title, short, cover, color, category and sort_order stay.
update public.games
set accepts_scores = true,
    long = 'El duelo más puro: dos paletas verticales se enfrentan por rebotar una pelota luminosa. Vence a una escalera de rivales CPU, cada uno más rápido y certero que el anterior.'
where id = 'duelo-pixel';
