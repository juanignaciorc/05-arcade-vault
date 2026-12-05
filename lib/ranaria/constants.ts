// RANARIA constants (SPEC 12). Logical 800×600 canvas, 16×12 grid of 50 px cells.
// Colors live in skins.ts: the engine always paints from the active skin.

import type { LaneSpec } from "./entities";

export const W = 800;
export const H = 600;
export const CELL = 50;
export const COLS = 16; // W / CELL
export const ROWS = 12; // H / CELL

// Rows, 0 = top.
export const ROW_GOALS = 0;
export const ROW_RIVER = [1, 2, 3, 4] as const;
export const ROW_MID = 5;
export const ROW_ROAD = [6, 7, 8, 9, 10] as const;
export const ROW_START = 11;
export const START_COL = 7;
/** Columns of the 4 goal lily pads on row 0 (symmetric in 16 columns). */
export const GOAL_COLS = [1, 5, 10, 14] as const;

export const HOP_MS = 110;
export const DEATH_MS = 600;
/** Frog collision box width against vehicles, centered on the frog. */
export const FROG_HITBOX = 30;
/**
 * River grace, px: the frog still stands on a log or lily chain when its center is
 * up to this far past either end (about a quarter of its 34 px body still on it).
 */
export const RIVER_GRACE = 8;
export const LIVES = 3;

export const BASE_TIME_S = 25;
export const MIN_TIME_S = 15;
export const LOW_TIME_S = 5;

// Drifting lily pad cycle: afloat → warning (blinking) → sunk.
export const LILY_FLOAT_MS = 3000;
export const LILY_WARN_MS = 800;
export const LILY_SUNK_MS = 1400;

export const SPEED_STEP = 0.12; // per level
export const MAX_SPEED_FACTOR = 2;

export const ROW_POINTS = 10;
export const GOAL_POINTS = 50;
export const TIME_BONUS_PER_S = 10;
export const ROUND_POINTS = 1000; // × level

export const MAX_DT_MS = 50;
export const MAX_SCORE = 9_999_999;

/**
 * Lanes at level 1. `length` and `gap` in cells, `speed` in px/s, `dir` 1 = →, -1 = ←.
 * Road gaps ≥ 2 cells, river gaps ≥ 1 cell.
 */
export const LANES: readonly LaneSpec[] = [
  // Road
  { row: 10, kind: "car", length: 1, gap: 3, speed: 70, dir: -1 },
  { row: 9, kind: "van", length: 2, gap: 3, speed: 95, dir: 1 },
  { row: 8, kind: "car", length: 1, gap: 4, speed: 130, dir: -1 },
  { row: 7, kind: "truck", length: 3, gap: 3, speed: 60, dir: 1 },
  { row: 6, kind: "car", length: 1, gap: 5, speed: 150, dir: -1 },
  // River
  { row: 4, kind: "log", length: 3, gap: 2, speed: 55, dir: 1 },
  { row: 3, kind: "lily", length: 3, gap: 2, speed: 70, dir: -1 },
  { row: 2, kind: "log", length: 4, gap: 2, speed: 85, dir: 1 },
  { row: 1, kind: "lily", length: 2, gap: 2, speed: 65, dir: -1 },
];
