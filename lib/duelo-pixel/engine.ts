// DUELO PIXEL engine (SPEC 15): paddle duel against an endless ladder of CPU rivals.
// Every rival falls after 3 player goals; every CPU goal costs a life.
//
// - No global state: everything lives inside createDueloPixelGame().
// - "ready" phase: court, paddles and ball are drawn still until Space / "start".
// - The canvas draws no score, lives, level, PAUSE or GAME OVER: the React HUD does.
// - Pause is controlled from outside (setPaused); P / Escape only request it (onPauseToggle).
// - Every color comes from the active skin (lib/duelo-pixel/skins.ts).

import type { GameAction, GameInput } from "../input";
import { isSkinId, type SkinId } from "../skins";
import {
  BALL_R,
  COURT,
  CPU_DEAD_ZONE,
  CPU_SPIN,
  EDGE_BOOST,
  EDGE_RING_FROM,
  EDGE_RING_MS,
  EDGE_RING_TO,
  FIRST_SERVE_WAIT_MS,
  FLASH_MS,
  GOAL_PARTICLES,
  GOAL_POINTS,
  GOALS_TO_WIN,
  H,
  HIT_SPEEDUP,
  MAX_DT_MS,
  MAX_LIVES,
  MAX_SCORE,
  PADDLE,
  PARTICLE_MS,
  PARTICLE_SIZE,
  PARTICLE_SPEED,
  PHYSICS_STEP_MS,
  PIP,
  RIVAL_GAP_MS,
  RIVAL_POINTS,
  SERVE_ANGLE_DEG,
  SERVE_WAIT_MS,
  START_LIVES,
  TRAIL_LEN,
  TRAIL_SIZE,
  W,
} from "./constants";
import {
  aimError,
  bounceVelocity,
  clampPaddle,
  cpuSpeed,
  hitOffset,
  isEdgeHit,
  maxSpeed,
  predictY,
  reactDist,
  returnPoints,
  serveSpeed,
  type Ball,
  type EdgeRing,
  type Particle,
} from "./entities";
import { DEFAULT_SKIN, SKINS, type DueloPixelSkin } from "./skins";

export type DueloPixelPhase = "ready" | "playing" | "gameover";

export interface DueloPixelStats {
  score: number;
  lives: number;
  level: number;
}

export interface DueloPixelCallbacks {
  onStats(stats: DueloPixelStats): void; // only when a value changes
  onStart(): void; // ready → playing (Space or "start")
  onGameOver(finalScore: number): void; // once
  onPauseToggle(): void; // P / Escape
  skin?: SkinId; // initial palette; DEFAULT_SKIN when absent or invalid
}

export interface DueloPixelGame extends GameInput {
  setPaused(paused: boolean): void; // freezes update() and input; the last frame stays drawn
  reset(): void; // new match in the "ready" phase
  setSkin(id: SkinId): void; // swaps the palette without touching the match; invalid ids are ignored
  destroy(): void; // cancels rAF and removes every listener; idempotent
}

/** Keys whose default browser action (scrolling) is prevented. */
const PREVENT_DEFAULT = new Set(["ArrowUp", "ArrowDown", "Space"]);
const PAUSE_KEYS = new Set(["KeyP", "Escape"]);
/** Keyboard → action (SPEC 11). Touch buttons call press/release with the same actions. */
const KEY_ACTIONS: Record<string, GameAction> = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  Space: "start",
};

/** Front faces the ball touches. */
const PLAYER_FACE = PADDLE.playerX + PADDLE.w;
const CPU_FACE = PADDLE.cpuRight - PADDLE.w;
const NET_RHOMBUS = 8;

function isEditable(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.isContentEditable
  );
}

function centeredBall(): Ball {
  return { x: COURT.centerX, y: COURT.centerY, vx: 0, vy: 0, speed: 0 };
}

export function createDueloPixelGame(
  canvas: HTMLCanvasElement,
  callbacks: DueloPixelCallbacks,
): DueloPixelGame {
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) throw new Error("Canvas 2D context is not available");
  const ctx: CanvasRenderingContext2D = maybeCtx;

  // ── State ─────────────────────────────────────────────────────────────────
  let phase: DueloPixelPhase = "ready";
  let playerY: number = COURT.centerY;
  let cpuY: number = COURT.centerY;
  let ball: Ball = centeredBall();
  /** True while the ball moves; false during serve waits and the rival gap. */
  let inPlay = false;
  /** ms left before the next serve (or before the next rival). */
  let waitMs = 0;
  /** Direction of the next serve: 1 = towards the CPU, −1 = towards the player. */
  let serveDir: 1 | -1 = 1;
  let level = 1;
  let score = 0;
  let lives = START_LIVES;
  let playerGoals = 0;
  let cpuGoals = 0;
  /** Player returns in the current point. */
  let streak = 0;
  /** CPU aim: error + spin, re-rolled at every player return. */
  let cpuAim = 0;
  let playerFlashMs = 0;
  let cpuFlashMs = 0;
  let trail: { x: number; y: number }[] = [];
  let rings: EdgeRing[] = [];
  let particles: Particle[] = [];
  let gameOverSent = false;

  let skin: DueloPixelSkin =
    SKINS[isSkinId(callbacks.skin) ? callbacks.skin : DEFAULT_SKIN];
  let paused = false;
  let destroyed = false;
  let needsDraw = true;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let lastStats: DueloPixelStats | null = null;

  // ── Input ─────────────────────────────────────────────────────────────────
  // Held actions (keyboard and touch pad share them).
  const keys: Partial<Record<GameAction, boolean>> = {};
  let startRequested = false;

  function clearKeys() {
    for (const k of Object.keys(keys) as GameAction[]) keys[k] = false;
    startRequested = false;
  }

  function press(action: GameAction) {
    if (destroyed || paused || phase === "gameover") return;
    if (phase === "ready" && action === "start") startRequested = true;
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
    // While paused or after game over, gameplay keys keep their default action,
    // so Space still activates focused buttons (e.g. the game-over modal).
    if (paused || phase === "gameover") return;

    if (PREVENT_DEFAULT.has(e.code)) e.preventDefault();

    const action = KEY_ACTIONS[e.code];
    if (action) press(action);
  }

  function onKeyUp(e: KeyboardEvent) {
    const action = KEY_ACTIONS[e.code];
    if (action) release(action);
  }

  // ── Helpers ───────────────────────────────────────────────────────────────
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

  function addScore(n: number) {
    score = Math.min(MAX_SCORE, score + Math.max(0, Math.floor(n)));
  }

  function rollCpuAim() {
    const err = aimError(level);
    cpuAim = (Math.random() * 2 - 1) * err + (Math.random() * 2 - 1) * CPU_SPIN;
  }

  function initGame() {
    phase = "ready";
    playerY = COURT.centerY;
    cpuY = COURT.centerY;
    ball = centeredBall();
    inPlay = false;
    waitMs = 0;
    serveDir = 1;
    level = 1;
    score = 0;
    lives = START_LIVES;
    playerGoals = 0;
    cpuGoals = 0;
    streak = 0;
    cpuAim = 0;
    playerFlashMs = 0;
    cpuFlashMs = 0;
    trail = [];
    rings = [];
    particles = [];
    gameOverSent = false;
    startRequested = false;
  }

  function startMatch() {
    phase = "playing";
    waitMs = FIRST_SERVE_WAIT_MS;
    serveDir = 1;
    rollCpuAim();
    callbacks.onStart();
  }

  function serve() {
    const a = ((Math.random() * 2 - 1) * SERVE_ANGLE_DEG * Math.PI) / 180;
    const speed = serveSpeed(level);
    ball = {
      x: COURT.centerX,
      y: COURT.centerY,
      vx: serveDir * speed * Math.cos(a),
      vy: speed * Math.sin(a),
      speed,
    };
    trail = [];
    streak = 0;
    inPlay = true;
  }

  function burst(x: number, y: number, color: Particle["color"]) {
    for (let i = 0; i < GOAL_PARTICLES; i++) {
      const a = (i / GOAL_PARTICLES) * Math.PI * 2 + Math.random() * 0.5;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * PARTICLE_SPEED,
        vy: Math.sin(a) * PARTICLE_SPEED,
        color,
        elapsed: 0,
      });
    }
  }

  function goal(byPlayer: boolean) {
    inPlay = false;
    const x = byPlayer ? W : 0;
    const y = Math.max(COURT.top, Math.min(COURT.bottom, ball.y));
    // Particles in the color of whoever conceded.
    burst(x, y, byPlayer ? "cpu" : "player");
    streak = 0;
    if (byPlayer) {
      playerGoals++;
      addScore(GOAL_POINTS * level);
      serveDir = 1; // towards the CPU, who conceded
      if (playerGoals >= GOALS_TO_WIN) {
        addScore(RIVAL_POINTS * level);
        if (lives < MAX_LIVES) lives++;
        level++;
        playerGoals = 0;
        cpuGoals = 0;
        waitMs = RIVAL_GAP_MS + FIRST_SERVE_WAIT_MS;
        ball = centeredBall();
        return;
      }
    } else {
      cpuGoals++;
      lives--;
      serveDir = -1; // towards the player, who conceded
      if (lives <= 0) {
        lives = 0;
        phase = "gameover";
        return;
      }
    }
    waitMs = SERVE_WAIT_MS;
    ball = centeredBall();
  }

  function paddleHit(isPlayer: boolean) {
    const center = isPlayer ? playerY : cpuY;
    const offset = hitOffset(ball.y, center);
    const edge = isEdgeHit(offset);
    let speed = Math.min(maxSpeed(level), ball.speed + HIT_SPEEDUP);
    if (isPlayer) {
      streak++;
      addScore(returnPoints(streak, level, edge));
      if (edge) {
        speed = Math.min(maxSpeed(level), speed + EDGE_BOOST);
        rings.push({ x: PLAYER_FACE, y: ball.y, elapsed: 0 });
      }
      playerFlashMs = FLASH_MS;
      rollCpuAim();
    } else {
      cpuFlashMs = FLASH_MS;
    }
    const v = bounceVelocity(offset, speed, isPlayer ? 1 : -1);
    ball.vx = v.vx;
    ball.vy = v.vy;
    ball.speed = speed;
    ball.x = isPlayer ? PLAYER_FACE + BALL_R : CPU_FACE - BALL_R;
  }

  function overlapsPaddle(center: number) {
    return (
      ball.y + BALL_R >= center - PADDLE.h / 2 &&
      ball.y - BALL_R <= center + PADDLE.h / 2
    );
  }

  // ── Update ────────────────────────────────────────────────────────────────
  function physicsStep(stepMs: number) {
    const s = stepMs / 1000;
    const prevX = ball.x;
    ball.x += ball.vx * s;
    ball.y += ball.vy * s;

    // Walls.
    if (ball.y - BALL_R < COURT.top) {
      ball.y = COURT.top + BALL_R;
      ball.vy = Math.abs(ball.vy);
    } else if (ball.y + BALL_R > COURT.bottom) {
      ball.y = COURT.bottom - BALL_R;
      ball.vy = -Math.abs(ball.vy);
    }

    // Paddles: only the front face, only when the ball crosses it this sub-step.
    if (
      ball.vx < 0 &&
      prevX - BALL_R >= PLAYER_FACE - 1 &&
      ball.x - BALL_R <= PLAYER_FACE &&
      overlapsPaddle(playerY)
    ) {
      paddleHit(true);
    } else if (
      ball.vx > 0 &&
      prevX + BALL_R <= CPU_FACE + 1 &&
      ball.x + BALL_R >= CPU_FACE &&
      overlapsPaddle(cpuY)
    ) {
      paddleHit(false);
    }

    // Goals.
    if (ball.x + BALL_R < 0) goal(false);
    else if (ball.x - BALL_R > W) goal(true);
  }

  function moveCpu(dt: number) {
    const s = dt / 1000;
    const speed = cpuSpeed(level);
    let target: number = COURT.centerY;
    let max = speed / 2;
    if (inPlay && ball.vx > 0 && ball.x >= W - reactDist(level)) {
      target = predictY(ball, CPU_FACE - BALL_R) + cpuAim;
      max = speed;
    }
    const diff = target - cpuY;
    if (Math.abs(diff) > CPU_DEAD_ZONE) {
      cpuY += Math.sign(diff) * Math.min(Math.abs(diff), max * s);
    }
    cpuY = clampPaddle(cpuY);
  }

  function update(dt: number) {
    if (phase === "ready") {
      if (startRequested) {
        startRequested = false;
        startMatch();
      }
      return;
    }
    if (phase !== "playing") return;

    // 1. Player paddle.
    const dir = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    playerY = clampPaddle(playerY + (dir * PADDLE.speed * dt) / 1000);

    // 2. CPU paddle.
    moveCpu(dt);

    // 3. Serve wait / rival gap, or the ball in sub-steps.
    if (!inPlay) {
      waitMs -= dt;
      if (waitMs <= 0) serve();
    } else {
      const steps = Math.max(1, Math.ceil(dt / PHYSICS_STEP_MS));
      const stepMs = dt / steps;
      for (let i = 0; i < steps && inPlay && phase === "playing"; i++) {
        physicsStep(stepMs);
      }
      if (inPlay) {
        trail.push({ x: ball.x, y: ball.y });
        if (trail.length > TRAIL_LEN) trail.shift();
      } else {
        trail = [];
      }
    }

    // 4. Effects.
    playerFlashMs = Math.max(0, playerFlashMs - dt);
    cpuFlashMs = Math.max(0, cpuFlashMs - dt);
    for (const r of rings) r.elapsed += dt;
    rings = rings.filter((r) => r.elapsed < EDGE_RING_MS);
    for (const p of particles) {
      p.elapsed += dt;
      p.x += (p.vx * dt) / 1000;
      p.y += (p.vy * dt) / 1000;
    }
    particles = particles.filter((p) => p.elapsed < PARTICLE_MS);
  }

  // ── Draw ──────────────────────────────────────────────────────────────────
  function glow(color: string, blur: number) {
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
  }

  function noGlow() {
    ctx.shadowBlur = 0;
  }

  function drawCourt() {
    ctx.fillStyle = skin.line;
    ctx.fillRect(0, COURT.top - 2, W, 2);
    ctx.fillRect(0, COURT.bottom, W, 2);

    ctx.fillStyle = skin.net;
    ctx.fillRect(COURT.centerX - 1, COURT.top, 2, COURT.bottom - COURT.top);
    ctx.strokeStyle = skin.net;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(COURT.centerX, COURT.centerY - NET_RHOMBUS);
    ctx.lineTo(COURT.centerX + NET_RHOMBUS, COURT.centerY);
    ctx.lineTo(COURT.centerX, COURT.centerY + NET_RHOMBUS);
    ctx.lineTo(COURT.centerX - NET_RHOMBUS, COURT.centerY);
    ctx.closePath();
    ctx.fillStyle = skin.background;
    ctx.fill();
    ctx.stroke();
  }

  function drawPips() {
    const { size, gap, y, fromCenter } = PIP;
    // Player: 3 slots growing leftwards from the center.
    ctx.lineWidth = 1;
    for (let i = 0; i < GOALS_TO_WIN; i++) {
      const x = COURT.centerX - fromCenter - size - i * (size + gap);
      if (i < playerGoals) {
        ctx.fillStyle = skin.pip;
        ctx.fillRect(x, y, size, size);
      } else {
        ctx.strokeStyle = skin.pipEmpty;
        ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
      }
    }
    // CPU: one filled square per goal against this rival, rightwards.
    ctx.fillStyle = skin.pip;
    for (let i = 0; i < Math.min(cpuGoals, MAX_LIVES); i++) {
      const x = COURT.centerX + fromCenter + i * (size + gap);
      ctx.fillRect(x, y, size, size);
    }
  }

  function drawBall() {
    // Trail: oldest first, fading in, no glow.
    ctx.fillStyle = skin.trail;
    for (let i = 0; i < trail.length; i++) {
      const t = trail[i];
      ctx.globalAlpha = ((i + 1) / (trail.length + 1)) * 0.5;
      ctx.fillRect(
        t.x - TRAIL_SIZE / 2,
        t.y - TRAIL_SIZE / 2,
        TRAIL_SIZE,
        TRAIL_SIZE,
      );
    }
    ctx.globalAlpha = 1;
    // During the rival gap the ball is hidden; during a serve wait it sits in the center.
    ctx.fillStyle = skin.ball;
    glow(skin.ball, skin.glow ?? 0);
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    noGlow();
  }

  function drawPaddles() {
    const pColor = playerFlashMs > 0 ? skin.flash : skin.player;
    ctx.fillStyle = pColor;
    glow(pColor, skin.glow ?? 0);
    ctx.fillRect(PADDLE.playerX, playerY - PADDLE.h / 2, PADDLE.w, PADDLE.h);
    const cColor = cpuFlashMs > 0 ? skin.flash : skin.cpu;
    ctx.fillStyle = cColor;
    glow(cColor, skin.glow ?? 0);
    ctx.fillRect(CPU_FACE, cpuY - PADDLE.h / 2, PADDLE.w, PADDLE.h);
    noGlow();
  }

  function drawEffects() {
    ctx.strokeStyle = skin.edge;
    ctx.lineWidth = 2;
    for (const r of rings) {
      const t = r.elapsed / EDGE_RING_MS;
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.beginPath();
      ctx.arc(
        r.x,
        r.y,
        EDGE_RING_FROM + (EDGE_RING_TO - EDGE_RING_FROM) * t,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.elapsed / PARTICLE_MS);
      ctx.fillStyle = skin[p.color];
      ctx.fillRect(
        p.x - PARTICLE_SIZE / 2,
        p.y - PARTICLE_SIZE / 2,
        PARTICLE_SIZE,
        PARTICLE_SIZE,
      );
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    // Logical 800×600 coordinates, whatever the backing-store size is.
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.fillStyle = skin.background;
    ctx.fillRect(0, 0, W, H);

    drawCourt();
    drawPips();
    // Only the rival gap waits longer than FIRST_SERVE_WAIT_MS: the ball is hidden then.
    if (inPlay || waitMs <= FIRST_SERVE_WAIT_MS) drawBall();
    drawPaddles();
    drawEffects();
  }

  // ── Loop ──────────────────────────────────────────────────────────────────
  function loop(ts: number) {
    if (destroyed) return;
    if (!paused) {
      const dt = lastTime === null ? 0 : Math.min(ts - lastTime, MAX_DT_MS);
      lastTime = ts;
      update(dt);
      emitStats();
      if (phase === "gameover" && !gameOverSent) {
        gameOverSent = true;
        clearKeys();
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
      needsDraw = true;
    },
    reset() {
      if (destroyed) return;
      initGame();
      clearKeys();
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
    },
  };
}
