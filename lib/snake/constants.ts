// SNAKE constants: original game designed in SPEC 09. Colors are literal copies of
// app/globals.css tokens (the canvas does not read CSS variables).

/** Fixed logical canvas size (4:3, like .crt-screen). */
export const W = 800;
export const H = 600;

/** Grid: 32×24 square cells of 25 px, filling the whole canvas. */
export const CELL = 25;
export const COLS = 32; // W / CELL
export const ROWS = 24; // H / CELL

/** Starting snake, head first, heading right. */
export const START_BODY = [
  { x: 16, y: 12 },
  { x: 15, y: 12 },
  { x: 14, y: 12 },
] as const;

/** Tick length: max(BASE − STEP × (level − 1), MIN) ms. */
export const BASE_TICK_MS = 150;
export const TICK_STEP_MS = 10; // less per level
export const MIN_TICK_MS = 60;

export const CORES_PER_LEVEL = 5;
export const CORE_POINTS = 10; // × level
export const BONUS_EVERY = 4; // magenta cores
export const BONUS_POINTS = 50; // × level
export const BONUS_MS = 5000;

export const MAX_QUEUED_TURNS = 2;
export const EAT_FLASH_MS = 200;

/** Max simulated time per frame (ms). */
export const MAX_DT_MS = 50;
/** Highest score the database accepts. */
export const MAX_SCORE = 9_999_999;

export const COLORS = {
  background: "#000",
  grid: "#4a4f70", // --ink-faint
  snake: "#00ff88", // --green
  head: "#e6e9ff", // --ink
  crash: "#ff006e", // --magenta
  core: "#ff006e", // --magenta
  bonus: "#f5ff00", // --yellow
} as const;
