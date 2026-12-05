// INVASORES types and pure functions (SPEC 14): wave curves, formation layout, front, zones, bonus.

import {
  BASE_COLS,
  BASE_DESCENT,
  BASE_ENEMY_SHOT_SPEED,
  BASE_FIRE_MS,
  BASE_ROWS,
  BASE_SWAY_MS,
  CONTAINMENT_STEP,
  DESCENT_STEP,
  EMITTER_WEIGHT,
  ENEMY_KINDS,
  ENEMY_SHOT_STEP,
  FIRE_STEP_MS,
  FORMATION,
  INVASION_Y,
  MAX_COLS,
  MAX_DESCENT,
  MAX_ENEMY_SHOT_SPEED,
  MAX_ROWS,
  MIN_FIRE_MS,
  MIN_SWAY_MS,
  SHIELD_ROW2_FROM_WAVE,
  SPAWN_FADE_MS,
  SWAY_STEP_MS,
  ZONES,
} from "./constants";

export type EnemyKind = "drone" | "shield" | "emitter";

/** Top-left corner plus size. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Enemy {
  col: number;
  row: number;
  kind: EnemyKind;
  hp: number;
  alive: boolean;
  /** > 0 while an emitter is warning before it fires. */
  warnMs: number;
}

export interface Formation {
  wave: number;
  cols: number;
  rows: number;
  originY: number;
  /** Game ms since the wave started moving. */
  swayT: number;
  /** > 0 while the wave is materializing. */
  fadeMs: number;
  enemies: Enemy[];
}

export interface Shot {
  x: number; // center
  y: number; // top edge
  vy: number; // px/s (negative = up)
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Skin key, not a color value. */
  color: EnemyKind;
  elapsed: number; // ms
}

const step = (wave: number) => Math.max(0, wave - 1);

export function waveCols(wave: number) {
  return Math.min(BASE_COLS + Math.floor(step(wave) / 2), MAX_COLS);
}

export function waveRows(wave: number) {
  return Math.min(BASE_ROWS + Math.floor(step(wave) / 3), MAX_ROWS);
}

export function rowKind(row: number, wave: number): EnemyKind {
  if (row === 0) return "emitter";
  if (row === 1) return "shield";
  if (row === 2 && wave >= SHIELD_ROW2_FROM_WAVE) return "shield";
  return "drone";
}

export function descentSpeed(wave: number) {
  return Math.min(BASE_DESCENT + DESCENT_STEP * step(wave), MAX_DESCENT);
}

export function swayPeriodMs(wave: number) {
  return Math.max(BASE_SWAY_MS - SWAY_STEP_MS * step(wave), MIN_SWAY_MS);
}

export function fireIntervalMs(wave: number) {
  return Math.max(BASE_FIRE_MS - FIRE_STEP_MS * step(wave), MIN_FIRE_MS);
}

export function enemyShotSpeed(wave: number) {
  return Math.min(
    BASE_ENEMY_SHOT_SPEED + ENEMY_SHOT_STEP * step(wave),
    MAX_ENEMY_SHOT_SPEED,
  );
}

export function buildFormation(wave: number): Formation {
  const cols = waveCols(wave);
  const rows = waveRows(wave);
  const enemies: Enemy[] = [];
  for (let row = 0; row < rows; row++) {
    const kind = rowKind(row, wave);
    for (let col = 0; col < cols; col++) {
      enemies.push({
        col,
        row,
        kind,
        hp: ENEMY_KINDS[kind].hp,
        alive: true,
        warnMs: 0,
      });
    }
  }
  return {
    wave,
    cols,
    rows,
    originY: FORMATION.startY,
    swayT: 0,
    fadeMs: SPAWN_FADE_MS,
    enemies,
  };
}

export function swayOffset(f: Formation) {
  return (
    FORMATION.swayAmp * Math.sin((2 * Math.PI * f.swayT) / swayPeriodMs(f.wave))
  );
}

/** Center x = 400 + sway + (col − (cols − 1) / 2)·56; top y = originY + row·44. */
export function enemyRect(f: Formation, e: Enemy, sway = swayOffset(f)): Rect {
  const { w, h } = ENEMY_KINDS[e.kind];
  const cx =
    FORMATION.centerX + sway + (e.col - (f.cols - 1) / 2) * FORMATION.spacingX;
  return { x: cx - w / 2, y: f.originY + e.row * FORMATION.spacingY, w, h };
}

/** Bottom edge of the lowest living enemy; null when none is left. */
export function frontY(f: Formation): number | null {
  let front: number | null = null;
  for (const e of f.enemies) {
    if (!e.alive) continue;
    const bottom =
      f.originY + e.row * FORMATION.spacingY + ENEMY_KINDS[e.kind].h;
    if (front === null || bottom > front) front = bottom;
  }
  return front;
}

export function zoneMult(front: number) {
  for (const z of ZONES) if (front < z.maxY) return z.mult;
  return 1;
}

export function containmentBonus(front: number, wave: number) {
  const steps = Math.floor((INVASION_Y - front) / CONTAINMENT_STEP);
  return Math.max(0, steps * CONTAINMENT_STEP * wave);
}

export function overlaps(a: Rect, b: Rect) {
  return (
    a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
  );
}

/** Random living enemy, weight 3 for emitters and 1 for the rest. */
export function pickShooter(
  enemies: Enemy[],
  rand: () => number,
): Enemy | null {
  let total = 0;
  for (const e of enemies)
    if (e.alive) total += e.kind === "emitter" ? EMITTER_WEIGHT : 1;
  if (total === 0) return null;
  let r = rand() * total;
  for (const e of enemies) {
    if (!e.alive) continue;
    r -= e.kind === "emitter" ? EMITTER_WEIGHT : 1;
    if (r < 0) return e;
  }
  return null;
}
