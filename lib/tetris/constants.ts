// TETRIS constants. Game rules are copied value by value from
// references/started-games/03-tetris/game.js; layout and colors are the Vault's (SPEC 07).

/** Fixed logical canvas size (4:3, like .crt-screen). */
export const W = 800;
export const H = 600;

export const COLS = 10;
export const ROWS = 20;
/** Cell size in logical px: 10×20 cells → 280×560 board. */
export const CELL = 28;
/** Board centered horizontally, 20 px margin top and bottom. */
export const BOARD_X = (W - COLS * CELL) / 2; // 260
export const BOARD_Y = (H - ROWS * CELL) / 2; // 20

/** Points for clearing 0–4 lines at once, multiplied by the level. */
export const LINE_SCORES = [0, 100, 300, 500, 800] as const;
/** Horizontal offsets tried, in order, when a rotation collides. */
export const KICKS = [0, -1, 1, -2, 2] as const;

/** Highest score the database accepts. */
export const MAX_SCORE = 9_999_999;
/** Max ms of simulated time per frame (the original had no cap). */
export const MAX_DT = 50;

/** Piece shapes by type (1–7); the cell value is the type. Index 0 is unused.
 *  The original's 8th piece (the "tuerca" 3×3 ring) is removed (SPEC 07, Enmienda 1). */
export const PIECES: readonly (readonly (readonly number[])[] | null)[] = [
  null,
  [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ], // I
  [
    [2, 2],
    [2, 2],
  ], // O
  [
    [0, 3, 0],
    [3, 3, 3],
    [0, 0, 0],
  ], // T
  [
    [0, 4, 4],
    [4, 4, 0],
    [0, 0, 0],
  ], // S
  [
    [5, 5, 0],
    [0, 5, 5],
    [0, 0, 0],
  ], // Z
  [
    [6, 0, 0],
    [6, 6, 6],
    [0, 0, 0],
  ], // J
  [
    [0, 0, 7],
    [7, 7, 7],
    [0, 0, 0],
  ], // L
];

/** Literal colors copied from app/globals.css and cover-tetro (the canvas does not read CSS vars). */
export const COLORS = {
  pieces: [
    null,
    "#00f5ff", // I cyan
    "#f5ff00", // O yellow
    "#aa00ff", // T violet
    "#00ff88", // S green
    "#ff006e", // Z magenta
    "#3d6bff", // J blue
    "#ff7700", // L orange
  ],
  grid: "rgba(0, 245, 255, 0.08)",
  border: "rgba(0, 245, 255, 0.18)", // --line
  label: "#8a8fb5", // --ink-dim
  value: "#e6e9ff", // --ink
  background: "#000",
} as const;
