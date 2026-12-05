// DUELO PIXEL pure helpers (SPEC 15): difficulty curves, bounce, prediction and points.

import {
  AIM_ERROR_STEP,
  BALL_R,
  BASE_AIM_ERROR,
  BASE_CPU_SPEED,
  BASE_MAX_SPEED,
  BASE_REACT,
  BASE_SERVE_SPEED,
  COURT,
  CPU_SPEED_STEP,
  EDGE_HIT,
  MAX_ANGLE_DEG,
  MAX_CPU_SPEED,
  MAX_REACT,
  MAX_SERVE_SPEED,
  MAX_SPEED_STEP,
  MAX_STREAK,
  MIN_AIM_ERROR,
  PADDLE,
  REACT_STEP,
  RETURN_POINTS,
  SERVE_STEP,
  TOP_MAX_SPEED,
} from "./constants";

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Current speed, px/s (|v|). */
  speed: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Skin key of the color, not the value. */
  color: "player" | "cpu";
  elapsed: number;
}

export interface EdgeRing {
  x: number;
  y: number;
  elapsed: number;
}

const step = (level: number) => Math.max(0, level - 1);

export function serveSpeed(level: number): number {
  return Math.min(BASE_SERVE_SPEED + SERVE_STEP * step(level), MAX_SERVE_SPEED);
}

export function maxSpeed(level: number): number {
  return Math.min(BASE_MAX_SPEED + MAX_SPEED_STEP * step(level), TOP_MAX_SPEED);
}

export function cpuSpeed(level: number): number {
  return Math.min(BASE_CPU_SPEED + CPU_SPEED_STEP * step(level), MAX_CPU_SPEED);
}

export function reactDist(level: number): number {
  return Math.min(BASE_REACT + REACT_STEP * step(level), MAX_REACT);
}

export function aimError(level: number): number {
  return Math.max(BASE_AIM_ERROR - AIM_ERROR_STEP * step(level), MIN_AIM_ERROR);
}

/** Keeps a paddle center inside the court. */
export function clampPaddle(centerY: number): number {
  const half = PADDLE.h / 2;
  return Math.max(COURT.top + half, Math.min(COURT.bottom - half, centerY));
}

/** Where the ball touched the paddle: −1 (top edge) … 1 (bottom edge). */
export function hitOffset(ballY: number, paddleCenter: number): number {
  const o = (ballY - paddleCenter) / (PADDLE.h / 2);
  return Math.max(-1, Math.min(1, o));
}

export function isEdgeHit(offset: number): boolean {
  return Math.abs(offset) >= EDGE_HIT;
}

/** Velocity after a paddle hit: angle = offset × 60°, towards `dir` (1 = right, −1 = left). */
export function bounceVelocity(
  offset: number,
  speed: number,
  dir: 1 | -1,
): { vx: number; vy: number } {
  const a = (offset * MAX_ANGLE_DEG * Math.PI) / 180;
  return { vx: dir * speed * Math.cos(a), vy: speed * Math.sin(a) };
}

/** y of the ball center when it reaches `targetX`, folding wall bounces. */
export function predictY(ball: Ball, targetX: number): number {
  if (ball.vx === 0) return ball.y;
  const t = (targetX - ball.x) / ball.vx;
  if (t <= 0) return ball.y;
  const minY = COURT.top + BALL_R;
  const maxY = COURT.bottom - BALL_R;
  const span = maxY - minY;
  let y = ball.y + ball.vy * t - minY;
  const period = span * 2;
  y = ((y % period) + period) % period;
  if (y > span) y = period - y;
  return minY + y;
}

/** Points for a player return: 10 × min(streak, 5) × level, doubled on an edge hit. */
export function returnPoints(
  streak: number,
  level: number,
  edge: boolean,
): number {
  return RETURN_POINTS * Math.min(streak, MAX_STREAK) * level * (edge ? 2 : 1);
}
