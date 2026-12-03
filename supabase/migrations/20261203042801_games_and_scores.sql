-- SPEC 06: catálogo de juegos y puntuaciones reales.

-- ─── games ────────────────────────────────────────────────────────────────
create table public.games (
  id             text primary key check (id ~ '^[a-z0-9-]+$'),
  title          text not null,
  short          text not null,
  long           text not null,
  cat            text not null check (cat in ('ARCADE', 'PUZZLE', 'SHOOTER', 'VERSUS')),
  cover          text not null,
  color          text not null check (color in ('cyan', 'magenta', 'yellow', 'green')),
  accepts_scores boolean not null default false,
  sort_order     smallint not null unique,
  created_at     timestamptz not null default now()
);

insert into public.games (id, title, short, long, cat, cover, color, accepts_scores, sort_order) values
  ('bloque-buster', 'BLOQUE BUSTER', 'Rebota la pelota y destruye muros de neón.',
   'Pilota una nave-paleta y rebota un núcleo de plasma para pulverizar muros de bloques cromáticos. Cada nivel reorganiza la grilla en patrones imposibles. ¿Hasta dónde llegará tu racha?',
   'ARCADE', 'cover-bricks', 'cyan', false, 1),
  ('caida', 'CAÍDA', 'Encaja las piezas antes de que el techo te aplaste.',
   'Piezas geométricas descienden desde la oscuridad. Rótalas, encástralas y limpia líneas para sobrevivir. La velocidad aumenta sin piedad cada 10 líneas.',
   'PUZZLE', 'cover-tetro', 'magenta', false, 2),
  ('serpentina', 'SERPENTINA', 'Crece sin morder tu propia cola.',
   'Una serpiente de luz recorre la grilla buscando núcleos magenta. Cada bocado la alarga y la hace más veloz. Un movimiento en falso y se devora a sí misma.',
   'ARCADE', 'cover-snake', 'green', false, 3),
  ('gloton', 'GLOTÓN', 'Devora puntos y escapa de los fantasmas.',
   'Un círculo glotón patrulla un laberinto coleccionando puntos luminosos. Cuatro espectros lo persiguen, pero cada cierto tiempo aparece una píldora que invierte los papeles.',
   'ARCADE', 'cover-glot', 'yellow', false, 4),
  ('invasores', 'INVASORES', 'Defiende el planeta de filas alienígenas.',
   'Olas de pixeles hostiles descienden formación tras formación. Mueve tu cañón en horizontal y abre fuego con precisión, antes de que toquen la superficie.',
   'SHOOTER', 'cover-invaders', 'green', false, 5),
  ('rocas', 'ROCAS', 'Pulveriza asteroides en gravedad cero.',
   'Tu nave triangular flota en vacío absoluto. Dispara y rota para dividir rocas en fragmentos cada vez más pequeños. Cuidado con los OVNIs en el horizonte.',
   'SHOOTER', 'cover-rocas', 'yellow', true, 6),
  ('ranaria', 'RANARIA', 'Cruza la autopista de pixeles.',
   'Salta entre carriles de coches a toda velocidad y troncos a la deriva en el río. Llega a los nenúfares antes de que se acabe el tiempo.',
   'ARCADE', 'cover-rana', 'green', false, 7),
  ('duelo-pixel', 'DUELO PIXEL', 'Dos paletas. Una pelota. Reflejos máximos.',
   'El duelo más puro: dos paletas verticales se enfrentan por rebotar una pelota luminosa. Modo solitario contra la CPU o partida local a dos jugadores.',
   'VERSUS', 'cover-duelo', 'cyan', false, 8);

-- ─── scores ───────────────────────────────────────────────────────────────
create table public.scores (
  id         bigint generated always as identity primary key,
  game_id    text not null references public.games (id) on delete cascade,
  initials   text not null check (initials ~ '^[A-Z0-9]{3}$'),
  score      integer not null check (score between 0 and 9999999),
  created_at timestamptz not null default now()
);

create index scores_game_rank_idx on public.scores (game_id, score desc, created_at asc);

-- ─── vistas ───────────────────────────────────────────────────────────────
-- Rango por juego. Empate: gana la puntuación más antigua.
create view public.leaderboard with (security_invoker = true) as
  select
    s.id,
    s.game_id,
    s.initials,
    s.score,
    s.created_at,
    row_number() over (
      partition by s.game_id
      order by s.score desc, s.created_at asc, s.id asc
    ) as rank
  from public.scores s;

create view public.game_stats with (security_invoker = true) as
  select
    g.id as game_id,
    max(s.score) as best,
    count(s.id)::int as score_count
  from public.games g
  left join public.scores s on s.game_id = g.id
  group by g.id;

-- ─── RLS ──────────────────────────────────────────────────────────────────
alter table public.games enable row level security;
alter table public.scores enable row level security;

create policy "games: lectura pública"
  on public.games for select
  to anon, authenticated
  using (true);

create policy "scores: lectura pública"
  on public.scores for select
  to anon, authenticated
  using (true);

create policy "scores: inserción en juegos que aceptan puntuaciones"
  on public.scores for insert
  to anon, authenticated
  with check (
    exists (
      select 1 from public.games g
      where g.id = game_id and g.accepts_scores
    )
  );

-- ─── privilegios ──────────────────────────────────────────────────────────
-- Se parte de cero y se concede solo lo necesario.
revoke all on public.games, public.scores, public.leaderboard, public.game_stats
  from anon, authenticated;

grant select on public.games, public.scores, public.leaderboard, public.game_stats
  to anon, authenticated;

-- El cliente no puede fijar id ni created_at.
grant insert (game_id, initials, score) on public.scores to anon, authenticated;
