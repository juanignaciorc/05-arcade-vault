// BLOQUE BUSTER constants. Game rules are copied value by value from
// references/started-games/04-arkanoid/game.js; colors are the Vault's (SPEC 08).

/** Fixed logical canvas size (4:3, like .crt-screen) — same as the original. */
export const W = 800;
export const H = 600;

/** Paddle: 81×14 px at y = 560, moved at 400 px/s by keyboard. */
export const PADDLE = { y: 560, w: 81, h: 14, speed: 400 } as const;

export const BALL_SIZE = 16;
/** Ball velocity on every serve, before the level multiplier (px/s). */
export const BASE_VX = 200;
export const BASE_VY = -300;
/** Ball speed magnitude at ×1.0 (≈ 360.6 px/s); kept constant through paddle bounces. */
export const BASE_SPEED = Math.hypot(BASE_VX, BASE_VY);
/** Max exit angle from the vertical when the ball hits the paddle's edge (SPEC 08). */
export const MAX_BOUNCE_ANGLE = Math.PI / 3;

/** Block grid: 10×6 cells of 64×24 px, origin centered horizontally. */
export const BLOCK = {
  w: 64,
  h: 24,
  cols: 10,
  rows: 6,
  originX: 80, // (800 − 10 × 64) / 2
  originY: 80,
} as const;
export const BLOCK_POINTS = 10;

export const START_LIVES = 3;

/** Speed multiplier growth per level from level 6 on, and its cap (SPEC 08). */
export const SPEED_GROWTH = 1.1;
export const MAX_SPEED_MULT = 2.0;

/** Block explosion duration (ms). */
export const EXPLOSION_MS = 150;

/** Max simulated time per frame (s); the original had no cap. */
export const MAX_DT = 0.05;
/** Max ball physics sub-step (s), so the ball never tunnels through blocks or the paddle. */
export const PHYSICS_STEP = 1 / 240;

/** Highest score the database accepts. */
export const MAX_SCORE = 9_999_999;

/** Literal copies of app/globals.css tokens: the canvas does not read CSS variables. */
export const COLORS = {
  background: "#000",
  paddle: "#00f5ff", // --cyan
  ball: "#e6e9ff", // --ink
  ballGlow: "#00f5ff", // --cyan
  /** Original color names (kept in levels.ts) → Vault tones. */
  blocks: {
    red: "#ff006e", // --magenta
    yellow: "#f5ff00", // --yellow
    cyan: "#00f5ff", // --cyan
    magenta: "#aa00ff", // violet, from cover-tetro
    hotpink: "#ffae00", // orange, from cover-bricks
    green: "#00ff88", // --green
    gray: "#8a8fb5", // --ink-dim
  },
} as const;

export type BlockColor = keyof typeof COLORS.blocks;
