// SNAKE entities: plain data plus pure functions (SPEC 09).

import {
  BASE_TICK_MS,
  COLS,
  MIN_TICK_MS,
  ROWS,
  TICK_STEP_MS,
} from "./constants";

export type Dir = "up" | "down" | "left" | "right";

export interface Cell {
  x: number;
  y: number;
}

export interface Bonus {
  cell: Cell;
  /** ms of game time left */
  remaining: number;
}

export interface Flash {
  cell: Cell;
  /** What was eaten; the color comes from the active skin when drawing. */
  kind: "core" | "bonus";
  /** ms since the core was eaten */
  elapsed: number;
}

/** Tick length for a level: 150 ms at level 1, 60 ms from level 10 on. */
export function tickMs(level: number): number {
  return Math.max(BASE_TICK_MS - TICK_STEP_MS * (level - 1), MIN_TICK_MS);
}

const OPPOSITE: Record<Dir, Dir> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

export function isOpposite(a: Dir, b: Dir): boolean {
  return OPPOSITE[a] === b;
}

/** The neighbouring cell in a direction (may be out of bounds). */
export function step(cell: Cell, dir: Dir): Cell {
  switch (dir) {
    case "up":
      return { x: cell.x, y: cell.y - 1 };
    case "down":
      return { x: cell.x, y: cell.y + 1 };
    case "left":
      return { x: cell.x - 1, y: cell.y };
    case "right":
      return { x: cell.x + 1, y: cell.y };
  }
}

export function outOfBounds(cell: Cell): boolean {
  return cell.x < 0 || cell.x >= COLS || cell.y < 0 || cell.y >= ROWS;
}

/** Set key for a cell: y·COLS + x. */
export function cellKey(cell: Cell): number {
  return cell.y * COLS + cell.x;
}

/**
 * A random cell not in `occupied` (keys from `cellKey`), or null if the grid is full.
 * Walks the free cells once (max 768) — no retries.
 */
export function randomFreeCell(occupied: Set<number>): Cell | null {
  const free: number[] = [];
  for (let key = 0; key < COLS * ROWS; key++) {
    if (!occupied.has(key)) free.push(key);
  }
  if (free.length === 0) return null;
  const key = free[Math.floor(Math.random() * free.length)];
  return { x: key % COLS, y: Math.floor(key / COLS) };
}
