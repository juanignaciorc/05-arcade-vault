// GLOTÓN constants (SPEC 16). Logical 800×600 canvas; the maze is a 31×23 grid of 24 px tiles.
// Colors live in lib/gloton/skins.ts (SPEC 10), never in constants/engine/entities.

export const W = 800;
export const H = 600;
export const TILE = 24;
export const COLS = 31;
export const ROWS = 23;
export const ORIGIN_X = 28;
export const ORIGIN_Y = 24;

// Generated once (symmetric seeded spanning tree + loops, no dead ends), then fixed.
// # wall · . dot · o power core · " " corridor without dot · T tunnel mouth · D den
export const MAZE: readonly string[] = [
  "###############################",
  "#o......#.............#......o#",
  "#.###.#.#.###.###.###.#.#.###.#",
  "#.#...#.#.............#.#...#.#",
  "#.#.###.#.#.#.#.#.#.#.#.###.#.#",
  "#.#.#.......#.....#.......#.#.#",
  "#.#.#.#.#.###.#.#.###.#.#.#.#.#",
  "#...#.......#.....#.......#...#",
  "#####.#.###.###.###.###.#.#####",
  "#..........         ..........#",
  "#.#.###.#.# DDDDDDD #.#.###.#.#",
  "T.......#.. DDDDDDD ..#.......T",
  "#.#.###.#.# DDDDDDD #.#.###.#.#",
  "#.......#.#         #.#.......#",
  "#.###.#.#.#.#.#.#.#.#.#.#.###.#",
  "#...#.....#.#.. ..#.#.....#...#",
  "#.#.#.#.###.#.#.#.#.###.#.#.#.#",
  "#.#...........#.#...........#.#",
  "#.###.#.#.#.#.#.#.#.#.#.#.###.#",
  "#.........#.........#.........#",
  "#.#####.#.###.#.#.###.#.#####.#",
  "#o...........................o#",
  "###############################",
];

export const TUNNEL_ROW = 11;
export const PLAYER_START = { c: 15, r: 15 } as const;
export const DEN_EXIT = { c: 15, r: 9 } as const;
export const DEN = { c0: 12, r0: 10, c1: 18, r1: 12 } as const;

// Speeds in tiles per second.
export const BASE_PLAYER_SPEED = 8;
export const PLAYER_SPEED_STEP = 0.25;
export const MAX_PLAYER_SPEED = 9;
export const BASE_CHASER_SPEED = 6.2;
export const CHASER_SPEED_STEP = 0.3;
export const MAX_CHASER_SPEED = 8.8;
export const FEAR_SPEED = 4.5;

export const BASE_FEAR_MS = 7000;
export const FEAR_STEP_MS = 600;
export const MIN_FEAR_MS = 2000;
export const FEAR_BLINK_MS = 1500;
export const FEAR_BLINK_PERIOD_MS = 150;

/** Scatter, chase, scatter, chase, scatter; then chase forever. */
export const MODE_CYCLE_MS: readonly number[] = [
  6000, 20000, 6000, 20000, 4000,
];
/** Den release times (game ms after the intro), one per chaser. */
export const RELEASE_MS: readonly number[] = [0, 4000, 8000, 12000];
export const RESPAWN_MS = 3000;
export const AMBUSH_AHEAD = 4;
export const MIRROR_NEAR = 2;
/** Scatter corners (outside the grid on purpose: chasers circle the nearest block). */
export const SCATTER = {
  hunter: { c: 29, r: -2 },
  ambusher: { c: 1, r: -2 },
  mirror: { c: 29, r: 24 },
  wanderer: { c: 1, r: 24 },
} as const;

/** Center distance (px) that counts as a collision. */
export const HIT_DIST = 18;

export const DOT_POINTS = 10;
export const CORE_POINTS = 50;
export const CHASER_POINTS = 200; // × 2^k
export const CLEAR_POINTS = 1000; // × level
export const EXTRA_LIFE_EVERY = 10_000;
export const START_LIVES = 3;
export const MAX_LIVES = 5;

export const INTRO_MS = 1000;
export const DEATH_MS = 1200;
export const CLEAR_MS = 1500;
export const CLEAR_BLINK_MS = 250;

// Drawing.
export const PLAYER_R = 9;
export const PLAYER_STROKE = 3;
export const PLAYER_CORE_R = 3;
export const CHASER_SIZE = 22;
export const EYE_SIZE = 3;
export const DOT_SIZE = 4;
export const CORE_R = 6;
export const CORE_PULSE = 1.5;
export const CORE_PULSE_MS = 600;
export const DEN_BOB = 2;

export const PARTICLES = 12;
export const PARTICLE_SIZE = 3;
export const PARTICLE_SPEED = 160;
export const PARTICLE_MS = 400;

export const STEP_MS = 8;
export const MAX_DT_MS = 50;
export const MAX_SCORE = 9_999_999;
