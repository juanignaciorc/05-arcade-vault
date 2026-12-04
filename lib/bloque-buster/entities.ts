// BLOQUE BUSTER entities: plain data plus pure functions, ported from
// references/started-games/04-arkanoid/game.js (SPEC 08).

import { BLOCK, MAX_BOUNCE_ANGLE, type BlockColor } from "./constants";
import type { LevelDef } from "./levels";

export interface Paddle {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Ball {
  x: number;
  y: number;
  w: number;
  h: number;
  /** px/s */
  vx: number;
  vy: number;
}

export interface Block {
  x: number;
  y: number;
  w: number;
  h: number;
  color: BlockColor;
  alive: boolean;
}

export interface Explosion {
  x: number;
  y: number;
  w: number;
  h: number;
  color: BlockColor;
  /** ms since the block broke */
  elapsed: number;
}

/** Live blocks for a level, laid out on the 10×6 grid (original `loadLevel`). */
export function buildBlocks(level: LevelDef): Block[] {
  return level.blocks.map((b) => ({
    x: BLOCK.originX + b.col * BLOCK.w,
    y: BLOCK.originY + b.row * BLOCK.h,
    w: BLOCK.w,
    h: BLOCK.h,
    color: b.color,
    alive: true,
  }));
}

/** Axis-aligned overlap between the ball and a block (original `collideAABB`). */
export function collideAABB(ball: Ball, block: Block): boolean {
  return (
    ball.x < block.x + block.w &&
    ball.x + ball.w > block.x &&
    ball.y < block.y + block.h &&
    ball.y + ball.h > block.y
  );
}

/**
 * Sends the ball upward with an angle that depends on where it hit the paddle
 * (SPEC 08): center → vertical, edges → MAX_BOUNCE_ANGLE from the vertical.
 * The speed magnitude is the given one (the level's), not the incoming one.
 */
export function paddleBounce(ball: Ball, paddle: Paddle, speed: number): void {
  const ballCenter = ball.x + ball.w / 2;
  const paddleCenter = paddle.x + paddle.w / 2;
  const reach = paddle.w / 2 + ball.w / 2;
  const offset = Math.max(-1, Math.min(1, (ballCenter - paddleCenter) / reach));
  const angle = offset * MAX_BOUNCE_ANGLE;
  ball.vx = speed * Math.sin(angle);
  ball.vy = -speed * Math.cos(angle);
}
