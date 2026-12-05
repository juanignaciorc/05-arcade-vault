// GLOTÓN entities (SPEC 16): maze, tile movement, chaser decisions and level curves.
// Pure functions only: the mutable match state lives in engine.ts.

import {
  BASE_CHASER_SPEED,
  BASE_FEAR_MS,
  BASE_PLAYER_SPEED,
  CHASER_POINTS,
  CHASER_SPEED_STEP,
  COLS,
  FEAR_STEP_MS,
  MAX_CHASER_SPEED,
  MAX_PLAYER_SPEED,
  MAZE,
  MIN_FEAR_MS,
  ORIGIN_X,
  ORIGIN_Y,
  PLAYER_SPEED_STEP,
  ROWS,
  TILE,
  TUNNEL_ROW,
} from "./constants";

export type Dir = "up" | "down" | "left" | "right";

export const DIRS: Record<Dir, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

/** Tie-break order for chaser decisions. */
export const DIR_ORDER: readonly Dir[] = ["up", "left", "down", "right"];

export function opposite(d: Dir): Dir {
  switch (d) {
    case "up":
      return "down";
    case "down":
      return "up";
    case "left":
      return "right";
    case "right":
      return "left";
  }
}

export type Cell = "#" | "." | "o" | " " | "T" | "D";

/** Fresh copy of MAZE: the match eats dots from it. */
export function parseMaze(): Cell[][] {
  return MAZE.map((row) => row.split("") as Cell[]);
}

export function wrapCol(c: number): number {
  return ((c % COLS) + COLS) % COLS;
}

export function isOpen(maze: Cell[][], c: number, r: number): boolean {
  if (r < 0 || r >= ROWS) return false;
  if (c < 0 || c >= COLS) {
    if (r !== TUNNEL_ROW) return false;
    c = wrapCol(c);
  }
  const cell = maze[r][c];
  return cell !== "#" && cell !== "D";
}

export function canGo(maze: Cell[][], c: number, r: number, d: Dir): boolean {
  return isOpen(maze, c + DIRS[d].dx, r + DIRS[d].dy);
}

/** Something that walks the maze: on tile (c, r), heading to its neighbor in `dir` with progress p. */
export interface Mover {
  c: number;
  r: number;
  dir: Dir | null;
  p: number;
}

/** Center of a mover in logical px. */
export function moverPos(m: Mover): { x: number; y: number } {
  const d = m.dir ? DIRS[m.dir] : { dx: 0, dy: 0 };
  return {
    x: ORIGIN_X + (m.c + d.dx * m.p) * TILE + TILE / 2,
    y: ORIGIN_Y + (m.r + d.dy * m.p) * TILE + TILE / 2,
  };
}

export function tileCenter(c: number, r: number): { x: number; y: number } {
  return {
    x: ORIGIN_X + c * TILE + TILE / 2,
    y: ORIGIN_Y + r * TILE + TILE / 2,
  };
}

export type ChaserKind = "hunter" | "ambusher" | "mirror" | "wanderer";

export const CHASER_KINDS: readonly ChaserKind[] = [
  "hunter",
  "ambusher",
  "mirror",
  "wanderer",
];

/**
 * Direction at a tile center: among the open exits (no reversing unless it is the only one),
 * the one closest to `target`; random when `target` is null.
 */
export function chooseDir(
  maze: Cell[][],
  m: Mover,
  target: { c: number; r: number } | null,
  rand: () => number,
): Dir | null {
  const back = m.dir ? opposite(m.dir) : null;
  let options = DIR_ORDER.filter((d) => d !== back && canGo(maze, m.c, m.r, d));
  if (options.length === 0) {
    options = back && canGo(maze, m.c, m.r, back) ? [back] : [];
  }
  if (options.length === 0) return null;
  if (!target) return options[Math.floor(rand() * options.length)];
  let best = options[0];
  let bestDist = Infinity;
  for (const d of options) {
    const nc = m.c + DIRS[d].dx;
    const nr = m.r + DIRS[d].dy;
    const dist = (nc - target.c) ** 2 + (nr - target.r) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      best = d;
    }
  }
  return best;
}

export function playerSpeed(level: number): number {
  return Math.min(
    BASE_PLAYER_SPEED + PLAYER_SPEED_STEP * (level - 1),
    MAX_PLAYER_SPEED,
  );
}

export function chaserSpeed(level: number): number {
  return Math.min(
    BASE_CHASER_SPEED + CHASER_SPEED_STEP * (level - 1),
    MAX_CHASER_SPEED,
  );
}

export function fearMs(level: number): number {
  return Math.max(BASE_FEAR_MS - FEAR_STEP_MS * (level - 1), MIN_FEAR_MS);
}

/** 200, 400, 800, 1600… for the k-th chaser eaten with the current core (k from 0). */
export function chaserPoints(k: number): number {
  return CHASER_POINTS * 2 ** k;
}

export function countPellets(maze: Cell[][]): number {
  let n = 0;
  for (const row of maze)
    for (const cell of row) if (cell === "." || cell === "o") n++;
  return n;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: ChaserKind;
  elapsed: number;
}
