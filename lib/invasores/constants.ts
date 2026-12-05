// INVASORES tuning (SPEC 14). Logical 800×600 canvas; every value is in px, px/s or ms.
// Colors live in lib/invasores/skins.ts (SPEC 10), never here.

export const W = 800;
export const H = 600;
export const SURFACE_Y = 560;
/** frontY ≥ this → invasion, game over. */
export const INVASION_Y = 530;

export const CANNON = {
  w: 48,
  h: 24,
  bottom: 552,
  speed: 380, // px/s
  minX: 24, // center
  maxX: 776,
  startX: 400,
} as const;
/** Centered horizontally, aligned with the cannon's base. */
export const CANNON_HITBOX = { w: 40, h: 18 } as const;

export const SHOT = {
  w: 3,
  h: 14,
  speed: 640,
  cooldownMs: 220,
  max: 2,
} as const;
export const ENEMY_SHOT = { w: 4, h: 12 } as const;

export const ENEMY_KINDS = {
  drone: { w: 28, h: 24, hp: 1, points: 10 },
  shield: { w: 30, h: 26, hp: 2, points: 20 },
  emitter: { w: 28, h: 24, hp: 1, points: 30 },
} as const;

export const FORMATION = {
  centerX: 400,
  spacingX: 56,
  spacingY: 44,
  startY: 70, // initial originY = top edge of row 0
  minY: 50, // the push never lifts originY above this
  swayAmp: 80, // px
} as const;

export const BASE_COLS = 6;
export const MAX_COLS = 10;
export const BASE_ROWS = 3;
export const MAX_ROWS = 6;
export const SHIELD_ROW2_FROM_WAVE = 6;

export const BASE_DESCENT = 10; // px/s
export const DESCENT_STEP = 2.5; // px/s per wave
export const MAX_DESCENT = 40;
export const BASE_SWAY_MS = 5000;
export const SWAY_STEP_MS = 200;
export const MIN_SWAY_MS = 2600;
export const BASE_FIRE_MS = 1300;
export const FIRE_STEP_MS = 70;
export const MIN_FIRE_MS = 460;
export const BASE_ENEMY_SHOT_SPEED = 220; // px/s
export const ENEMY_SHOT_STEP = 12;
export const MAX_ENEMY_SHOT_SPEED = 364;
export const EMITTER_WEIGHT = 3;
export const EMITTER_WARN_MS = 300;
export const EMITTER_BLINK_MS = 75;

export const PUSH_KILL = 9; // px
export const PUSH_HIT = 4; // px

export const ZONES = [
  { maxY: 240, mult: 4 },
  { maxY: 340, mult: 3 },
  { maxY: 440, mult: 2 },
  { maxY: Infinity, mult: 1 },
] as const;
/** The surface pulses once the front is this low. */
export const DANGER_Y = 440;
export const DANGER_PULSE_MS = 500;
/** px per step of the containment bonus. */
export const CONTAINMENT_STEP = 10;

export const START_LIVES = 3;
export const MAX_LIVES = 5;
export const EXTRA_LIFE_EVERY = 20_000;
export const INVULN_MS = 1500;
export const BLINK_MS = 100;
export const HIT_FLASH_MS = 150;
export const SPAWN_FADE_MS = 600;
export const WAVE_GAP_MS = 1200;

export const EXPLOSION_MS = 300;
export const EXPLOSION_PARTICLES = 8;
export const PARTICLE_SPEED = 120; // px/s
export const PARTICLE_SIZE = 3;
export const PUSH_MARK_MS = 150;
export const STAR_COUNT = 60;

export const PHYSICS_STEP_MS = 4;
export const MAX_DT_MS = 50;
export const MAX_SCORE = 9_999_999;
