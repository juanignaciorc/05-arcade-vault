// BLOCK BUSTER engine: game state, loop and input from references/started-games/04-arkanoid/game.js,
// encapsulated so it can be mounted and destroyed by React.
//
// Differences with the original (SPEC 08):
// - No global state: everything lives inside createBlockBusterGame().
// - New "ready" phase: the level is drawn still until Space is pressed.
// - No HUD, no PAUSE / GAME OVER / win overlays and no level picker on the canvas.
//   Score, lives and level are reported through callbacks to the React HUD.
// - Pause is controlled from outside (setPaused); P / Escape only request it (onPauseToggle).
// - Paddle bounce angle depends on the hit point; levels cycle forever with a speed cap.
// - dt is capped and the ball moves in small sub-steps so it never tunnels.

import {
  BALL_SIZE,
  BASE_SPEED,
  BASE_VX,
  BASE_VY,
  BLOCK_POINTS,
  EXPLOSION_MS,
  H,
  MAX_DT,
  MAX_SCORE,
  PADDLE,
  PHYSICS_STEP,
  START_LIVES,
  W,
} from "./constants";
import {
  buildBlocks,
  collideAABB,
  paddleBounce,
  type Ball,
  type Block,
  type Explosion,
  type Paddle,
} from "./entities";
import { levelPattern, levelSpeed } from "./levels";
import type { GameAction, GameInput } from "@/lib/input";
import { isSkinId, type SkinId } from "../skins";
import { DEFAULT_SKIN, SKINS, type BlockBusterSkin } from "./skins";

export type BlockBusterPhase = "ready" | "playing" | "gameover";

export interface BlockBusterStats {
  score: number;
  lives: number;
  level: number;
}

export interface BlockBusterCallbacks {
  onStats(stats: BlockBusterStats): void; // only when a value changes
  onStart(): void; // ready → playing (Space)
  onGameOver(finalScore: number): void; // out of lives, once
  onPauseToggle(): void; // P / Escape
  skin?: SkinId; // initial palette; DEFAULT_SKIN when absent
}

export interface BlockBusterGame extends GameInput {
  setPaused(paused: boolean): void; // freezes update() and input; the last frame stays on screen
  reset(): void; // new match in the "ready" phase
  destroy(): void; // cancels rAF and removes every listener; idempotent
  setSkin(id: SkinId): void; // swaps the palette without touching the match; invalid ids are ignored
}

/** Gameplay keys whose default browser action (scrolling) is prevented. */
const PREVENT_DEFAULT = new Set(["ArrowLeft", "ArrowRight", "Space"]);
const PAUSE_KEYS = new Set(["KeyP", "Escape"]);
/** Keyboard → action (SPEC 11). Touch buttons call press/release with the same actions. */
const KEY_ACTIONS: Record<string, GameAction> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  Space: "launch",
};

/** Glow (logical px) only on blocks, paddle and ball: blocks use the skin's glow, paddle and
 *  ball scale it (classic: 8 / 14 / 12). */
const PADDLE_GLOW_SCALE = 1.75;
const BALL_GLOW_SCALE = 1.5;
/** How far explosion fragments travel over EXPLOSION_MS (logical px). */
const EXPLOSION_SPREAD = { x: 18, y: 10 } as const;
const FRAGMENT_DIRS = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;

function isEditable(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.isContentEditable
  );
}

export function createBlockBusterGame(
  canvas: HTMLCanvasElement,
  callbacks: BlockBusterCallbacks,
): BlockBusterGame {
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) throw new Error("Canvas 2D context is not available");
  const ctx: CanvasRenderingContext2D = maybeCtx;

  // ── State ─────────────────────────────────────────────────────────────────
  const paddle: Paddle = { x: 0, y: PADDLE.y, w: PADDLE.w, h: PADDLE.h };
  const ball: Ball = { x: 0, y: 0, w: BALL_SIZE, h: BALL_SIZE, vx: 0, vy: 0 };
  let blocks: Block[] = [];
  let explosions: Explosion[] = [];
  let score = 0;
  let lives = START_LIVES;
  let level = 1;
  let phase: BlockBusterPhase = "ready";
  let skin: BlockBusterSkin =
    SKINS[isSkinId(callbacks.skin) ? callbacks.skin : DEFAULT_SKIN];
  let gameOverSent = false;

  let paused = false;
  let destroyed = false;
  let needsDraw = true;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let lastStats: BlockBusterStats | null = null;

  // ── Input ─────────────────────────────────────────────────────────────────
  // Held actions (keyboard and touch pad share them).
  const keys: Partial<Record<GameAction, boolean>> = {};

  function clearKeys() {
    for (const k of Object.keys(keys) as GameAction[]) keys[k] = false;
  }

  /** left/right are held; "start" or "launch" (Space) starts the match in "ready". */
  function press(action: GameAction) {
    if (destroyed || paused || phase === "gameover") return;
    if (phase === "ready" && (action === "start" || action === "launch")) {
      startMatch();
      return;
    }
    keys[action] = true;
  }

  function release(action: GameAction) {
    keys[action] = false;
  }

  function onKeyDown(e: KeyboardEvent) {
    if (isEditable(e.target)) return;
    // Leave browser shortcuts (Ctrl+P, Alt+←, …) alone.
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (PAUSE_KEYS.has(e.code)) {
      if (!e.repeat) callbacks.onPauseToggle();
      return;
    }
    // While paused or after game over, gameplay keys do nothing and keep their default action,
    // so Space still activates focused buttons (e.g. the game-over modal).
    if (paused || phase === "gameover") return;

    if (PREVENT_DEFAULT.has(e.code)) e.preventDefault();

    const action = KEY_ACTIONS[e.code];
    if (!action) return;
    // Holding Space must not start the match from the key repeat.
    if (phase === "ready" && e.repeat) return;
    press(action);
  }

  function onKeyUp(e: KeyboardEvent) {
    const action = KEY_ACTIONS[e.code];
    if (action) release(action);
  }

  // Mouse, touch and pen: the paddle follows the pointer. A finger only moves while it touches
  // the canvas (pointerdown + pointermove); the canvas has touch-action: none so it doesn't scroll.
  function onPointerMove(e: PointerEvent) {
    if (paused || phase !== "playing") return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0) return;
    const mouseX = ((e.clientX - rect.left) * W) / rect.width;
    paddle.x = clampPaddleX(mouseX - paddle.w / 2);
  }

  // ── Rules ─────────────────────────────────────────────────────────────────
  function clampPaddleX(x: number) {
    return Math.max(0, Math.min(W - paddle.w, x));
  }

  function addScore(points: number) {
    score = Math.min(MAX_SCORE, score + points);
  }

  /** Ball on top of the paddle's center, launched up-right at the level's speed (original initBall). */
  function serve() {
    const speed = levelSpeed(level);
    ball.x = paddle.x + (paddle.w - ball.w) / 2;
    ball.y = paddle.y - ball.h;
    ball.vx = BASE_VX * speed;
    ball.vy = BASE_VY * speed;
  }

  function loadLevel(n: number) {
    level = n;
    blocks = buildBlocks(levelPattern(n));
    explosions = [];
    serve();
  }

  function initGame() {
    score = 0;
    lives = START_LIVES;
    phase = "ready";
    gameOverSent = false;
    paddle.x = (W - paddle.w) / 2;
    loadLevel(1);
  }

  function startMatch() {
    phase = "playing";
    lastTime = null;
    callbacks.onStart();
  }

  function emitStats() {
    if (
      lastStats &&
      lastStats.score === score &&
      lastStats.lives === lives &&
      lastStats.level === level
    )
      return;
    lastStats = { score, lives, level };
    callbacks.onStats(lastStats);
  }

  // ── Update ────────────────────────────────────────────────────────────────
  /** One ball physics sub-step. Returns false when the frame must stop stepping (life lost). */
  function stepBall(dt: number): boolean {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // Wall bounces (left, right, top)
    if (ball.x <= 0) {
      ball.x = 0;
      ball.vx = Math.abs(ball.vx);
    }
    if (ball.x + ball.w >= W) {
      ball.x = W - ball.w;
      ball.vx = -Math.abs(ball.vx);
    }
    if (ball.y <= 0) {
      ball.y = 0;
      ball.vy = Math.abs(ball.vy);
    }

    // Paddle bounce (original condition), with the hit-point angle of SPEC 08
    if (
      ball.vy > 0 &&
      ball.x + ball.w > paddle.x &&
      ball.x < paddle.x + paddle.w &&
      ball.y + ball.h >= paddle.y &&
      ball.y + ball.h <= paddle.y + paddle.h + 8
    ) {
      ball.y = paddle.y - ball.h;
      paddleBounce(ball, paddle, BASE_SPEED * levelSpeed(level));
    }

    // Block collisions: one block per step
    for (const block of blocks) {
      if (!block.alive || !collideAABB(ball, block)) continue;
      block.alive = false;
      explosions.push({
        x: block.x,
        y: block.y,
        w: block.w,
        h: block.h,
        color: block.color,
        elapsed: 0,
      });
      addScore(BLOCK_POINTS);
      ball.vy = -ball.vy;
      if (blocks.every((b) => !b.alive)) {
        // Levels cycle forever: keep the explosions of the last block visible.
        const finishing = explosions;
        loadLevel(level + 1);
        explosions = finishing;
      }
      break;
    }

    // Ball lost
    if (ball.y > H) {
      lives--;
      if (lives <= 0) {
        lives = 0;
        phase = "gameover";
      } else {
        serve();
      }
      return false;
    }
    return true;
  }

  function update(dt: number) {
    if (phase !== "playing") return;

    // Paddle (keyboard / touch buttons)
    if (keys.left) paddle.x = clampPaddleX(paddle.x - PADDLE.speed * dt);
    if (keys.right) paddle.x = clampPaddleX(paddle.x + PADDLE.speed * dt);

    // Ball, in equal sub-steps of at most PHYSICS_STEP
    const steps = Math.max(1, Math.ceil(dt / PHYSICS_STEP));
    const sub = dt / steps;
    for (let i = 0; i < steps; i++) {
      if (!stepBall(sub)) break;
    }

    // Explosions
    for (const exp of explosions) exp.elapsed += dt * 1000;
    explosions = explosions.filter((exp) => exp.elapsed < EXPLOSION_MS);
  }

  // ── Draw ──────────────────────────────────────────────────────────────────
  function draw() {
    // Logical 800×600 coordinates, whatever the backing-store size is.
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.fillStyle = skin.background;
    ctx.fillRect(0, 0, W, H);

    drawBlocks();
    drawExplosions();
    drawPaddle();
    drawBall();
  }

  /** Blocks: 2 px gap, soft glow, top highlight and darker bottom edge. */
  function drawBlocks() {
    ctx.shadowBlur = skin.glow ?? 0;
    for (const block of blocks) {
      if (!block.alive) continue;
      const color = skin.blocks[block.color];
      const x = block.x + 1;
      const y = block.y + 1;
      const w = block.w - 2;
      const h = block.h - 2;
      ctx.shadowColor = color;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    }
    ctx.shadowBlur = 0;
    for (const block of blocks) {
      if (!block.alive) continue;
      const x = block.x + 1;
      const y = block.y + 1;
      const w = block.w - 2;
      const h = block.h - 2;
      ctx.fillStyle = skin.blockHighlight;
      ctx.fillRect(x + 2, y + 2, w - 4, 3);
      ctx.fillStyle = skin.blockShade;
      ctx.fillRect(x, y + h - 4, w, 4);
    }
  }

  /** Explosion: the block splits into 4 fragments that fly apart and fade (no glow). */
  function drawExplosions() {
    for (const exp of explosions) {
      const t = Math.min(1, exp.elapsed / EXPLOSION_MS);
      const fw = (exp.w - 2) / 2;
      const fh = (exp.h - 2) / 2;
      const scale = 1 - t * 0.5;
      const cx = exp.x + exp.w / 2;
      const cy = exp.y + exp.h / 2;
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = skin.blocks[exp.color];
      for (const [dx, dy] of FRAGMENT_DIRS) {
        const fx = cx + dx * (fw / 2 + t * EXPLOSION_SPREAD.x);
        const fy = cy + dy * (fh / 2 + t * EXPLOSION_SPREAD.y);
        ctx.fillRect(
          fx - (fw * scale) / 2,
          fy - (fh * scale) / 2,
          fw * scale,
          fh * scale,
        );
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawPaddle() {
    ctx.shadowBlur = (skin.glow ?? 0) * PADDLE_GLOW_SCALE;
    ctx.shadowColor = skin.paddle;
    ctx.fillStyle = skin.paddle;
    ctx.beginPath();
    ctx.roundRect(paddle.x, paddle.y, paddle.w, paddle.h, paddle.h / 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = skin.paddleHighlight;
    ctx.fillRect(paddle.x + 8, paddle.y + 3, paddle.w - 16, 2);
  }

  function drawBall() {
    ctx.shadowBlur = (skin.glow ?? 0) * BALL_GLOW_SCALE;
    ctx.shadowColor = skin.ballGlow;
    ctx.fillStyle = skin.ball;
    ctx.beginPath();
    ctx.arc(
      ball.x + ball.w / 2,
      ball.y + ball.h / 2,
      ball.w / 2,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // ── Loop ──────────────────────────────────────────────────────────────────
  function loop(ts: number) {
    if (destroyed) return;
    if (!paused) {
      const dt =
        lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, MAX_DT);
      lastTime = ts;
      update(dt);
      emitStats();
      if (phase === "gameover" && !gameOverSent) {
        gameOverSent = true;
        callbacks.onGameOver(score);
      }
      draw();
      needsDraw = false;
    } else if (needsDraw) {
      draw();
      needsDraw = false;
    }
    rafId = requestAnimationFrame(loop);
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", clearKeys);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerdown", onPointerMove);

  initGame();
  emitStats();
  rafId = requestAnimationFrame(loop);

  return {
    press,
    release,
    releaseAll: clearKeys,
    setPaused(next: boolean) {
      if (destroyed || next === paused) return;
      paused = next;
      clearKeys();
      // Drop the time spent paused so the first frame after resuming has dt = 0.
      lastTime = null;
    },
    reset() {
      if (destroyed) return;
      clearKeys();
      initGame();
      lastStats = null;
      emitStats();
      lastTime = null;
      needsDraw = true;
    },
    setSkin(id: SkinId) {
      if (destroyed || !isSkinId(id)) return;
      skin = SKINS[id];
      needsDraw = true;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearKeys);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerdown", onPointerMove);
    },
  };
}
