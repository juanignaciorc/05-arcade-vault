// RANARIA types and pure helpers (SPEC 12). No state, no canvas.

import {
  BASE_TIME_S,
  CELL,
  FROG_HITBOX,
  GOAL_COLS,
  LANES,
  LILY_FLOAT_MS,
  LILY_SUNK_MS,
  LILY_WARN_MS,
  MAX_SPEED_FACTOR,
  MIN_TIME_S,
  RIVER_GRACE,
  SPEED_STEP,
  W,
} from "./constants";

export type Dir = "up" | "down" | "left" | "right";

export type LaneKind = "car" | "van" | "truck" | "log" | "lily";

export interface LaneSpec {
  row: number;
  kind: LaneKind;
  /** Cells. */
  length: number;
  /** Cells between two movers. */
  gap: number;
  /** px/s at level 1. */
  speed: number;
  dir: 1 | -1;
}

export interface Mover {
  /** Left edge, px. Always in [-length·CELL, period − length·CELL). */
  x: number;
  /** Cells. */
  length: number;
  /** Lily pads only: position in the float/warn/sunk cycle, ms. */
  phaseMs?: number;
}

export interface Lane {
  spec: LaneSpec;
  /** px/s for the current level. */
  speed: number;
  /** Wrap distance, px: ≥ W + mover width, so a mover fully leaves before coming back. */
  period: number;
  movers: Mover[];
}

export type LilyState = "float" | "warn" | "sunk";

const LILY_CYCLE_MS = LILY_FLOAT_MS + LILY_WARN_MS + LILY_SUNK_MS;

export function isRoad(kind: LaneKind) {
  return kind === "car" || kind === "van" || kind === "truck";
}

/** min(1 + 0.12·(level − 1), 2) */
export function speedFactor(level: number): number {
  return Math.min(1 + SPEED_STEP * (level - 1), MAX_SPEED_FACTOR);
}

/** max(25 − (level − 1), 15) seconds. */
export function roundTime(level: number): number {
  return Math.max(BASE_TIME_S - (level - 1), MIN_TIME_S);
}

export function lilyState(phaseMs: number): LilyState {
  const t = ((phaseMs % LILY_CYCLE_MS) + LILY_CYCLE_MS) % LILY_CYCLE_MS;
  if (t < LILY_FLOAT_MS) return "float";
  if (t < LILY_FLOAT_MS + LILY_WARN_MS) return "warn";
  return "sunk";
}

export function buildLanes(level: number, rand: () => number): Lane[] {
  const factor = speedFactor(level);
  return LANES.map((spec) => {
    const width = spec.length * CELL;
    const spacing = (spec.length + spec.gap) * CELL;
    const count = Math.ceil((W + width) / spacing);
    const period = count * spacing;
    const start = -width + rand() * spacing;
    const movers: Mover[] = [];
    for (let i = 0; i < count; i++) {
      const mover: Mover = { x: start + i * spacing, length: spec.length };
      if (spec.kind === "lily") mover.phaseMs = rand() * LILY_CYCLE_MS;
      movers.push(mover);
    }
    for (const m of movers) wrapMover(m, period);
    return { spec, speed: spec.speed * factor, period, movers };
  });
}

function wrapMover(m: Mover, period: number) {
  const width = m.length * CELL;
  while (m.x >= period - width) m.x -= period;
  while (m.x < -width) m.x += period;
}

/** Moves every mover of the lane by dt and advances lily cycles. Returns the displacement in px. */
export function advanceLane(lane: Lane, dtMs: number): number {
  const dx = (lane.speed * lane.spec.dir * dtMs) / 1000;
  for (const m of lane.movers) {
    m.x += dx;
    wrapMover(m, lane.period);
    if (m.phaseMs !== undefined) m.phaseMs += dtMs;
  }
  return dx;
}

/**
 * The log or lily chain holding a frog centered on x (px), or null: the frog's center
 * must be within the mover's span widened by RIVER_GRACE on both ends.
 */
export function supportAt(lane: Lane, x: number): Mover | null {
  for (const m of lane.movers) {
    if (x >= m.x - RIVER_GRACE && x < m.x + m.length * CELL + RIVER_GRACE)
      return m;
  }
  return null;
}

/** Whether a vehicle overlaps the frog's 30 px box centered on frogX. */
export function hitsVehicle(lane: Lane, frogX: number): boolean {
  const left = frogX - FROG_HITBOX / 2;
  const right = frogX + FROG_HITBOX / 2;
  return lane.movers.some((m) => m.x < right && m.x + m.length * CELL > left);
}

/** Index in GOAL_COLS, or -1 if the column is reeds. */
export function goalIndex(col: number): number {
  return (GOAL_COLS as readonly number[]).indexOf(col);
}
