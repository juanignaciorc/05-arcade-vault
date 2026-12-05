// DUELO PIXEL constants (SPEC 15). Logical 800×600 canvas; every value is in px, px/s or ms.

export const W = 800;
export const H = 600;

export const COURT = {
  top: 40,
  bottom: 560,
  centerX: 400,
  centerY: 300,
} as const;

export const PADDLE = {
  w: 12,
  h: 84,
  /** Left edge of the player's paddle. */
  playerX: 36,
  /** Right edge of the CPU paddle. */
  cpuRight: 764,
  /** Player speed, px/s. */
  speed: 480,
} as const;

export const BALL_R = 7;
export const MAX_ANGLE_DEG = 60;
export const SERVE_ANGLE_DEG = 30;
/** |offset| ≥ this on the paddle → edge hit. */
export const EDGE_HIT = 0.75;
export const EDGE_BOOST = 40; // px/s
export const HIT_SPEEDUP = 18; // px/s per return

export const BASE_SERVE_SPEED = 380;
export const SERVE_STEP = 25;
export const MAX_SERVE_SPEED = 605;
export const BASE_MAX_SPEED = 760;
export const MAX_SPEED_STEP = 20;
export const TOP_MAX_SPEED = 940;

export const BASE_CPU_SPEED = 250;
export const CPU_SPEED_STEP = 30;
export const MAX_CPU_SPEED = 520;
export const BASE_REACT = 360;
export const REACT_STEP = 30;
export const MAX_REACT = 630;
export const BASE_AIM_ERROR = 46;
export const AIM_ERROR_STEP = 4;
export const MIN_AIM_ERROR = 10;
/** Random extra offset the CPU aims with, so it does not always return straight. */
export const CPU_SPIN = 30;
export const CPU_DEAD_ZONE = 4;

export const GOALS_TO_WIN = 3;
export const START_LIVES = 3;
export const MAX_LIVES = 5;

export const RETURN_POINTS = 10;
export const MAX_STREAK = 5;
export const GOAL_POINTS = 300;
export const RIVAL_POINTS = 1000;

export const SERVE_WAIT_MS = 900;
export const FIRST_SERVE_WAIT_MS = 1200;
export const RIVAL_GAP_MS = 1200;

export const FLASH_MS = 120;
export const EDGE_RING_MS = 250;
export const EDGE_RING_FROM = 8;
export const EDGE_RING_TO = 28;
export const TRAIL_LEN = 6;
export const TRAIL_SIZE = 4;
export const GOAL_PARTICLES = 12;
export const PARTICLE_SPEED = 160;
export const PARTICLE_MS = 400;
export const PARTICLE_SIZE = 3;

export const PIP = { size: 10, gap: 6, y: 16, fromCenter: 24 } as const;

export const PHYSICS_STEP_MS = 4;
export const MAX_DT_MS = 50;
export const MAX_SCORE = 9_999_999;
// Colors live in lib/duelo-pixel/skins.ts (SPEC 10), never in constants/engine/entities.
