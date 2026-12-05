// GLOTÓN engine (SPEC 16): a ring eats its way through an original maze while four
// chasers hunt it; power cores turn them vulnerable for a few seconds.
//
// - No global state: everything lives inside createGlotonGame().
// - "ready" phase: maze, ring and chasers in the den are drawn still until Space / "start".
// - The canvas draws no score, lives, level, PAUSE or GAME OVER: the React HUD does.
// - Pause is controlled from outside (setPaused); P / Escape only request it (onPauseToggle).
// - Every color comes from the active skin (lib/gloton/skins.ts).

import type { GameAction, GameInput } from "../input";
import { isSkinId, type SkinId } from "../skins";
import {
  AMBUSH_AHEAD,
  CHASER_SIZE,
  CLEAR_BLINK_MS,
  CLEAR_MS,
  CLEAR_POINTS,
  COLS,
  CORE_POINTS,
  CORE_PULSE,
  CORE_PULSE_MS,
  CORE_R,
  DEATH_MS,
  DEN,
  DEN_BOB,
  DEN_EXIT,
  DOT_POINTS,
  DOT_SIZE,
  EXTRA_LIFE_EVERY,
  EYE_SIZE,
  FEAR_BLINK_MS,
  FEAR_BLINK_PERIOD_MS,
  FEAR_SPEED,
  H,
  HIT_DIST,
  INTRO_MS,
  MAX_DT_MS,
  MAX_LIVES,
  MAX_SCORE,
  MIRROR_NEAR,
  MODE_CYCLE_MS,
  ORIGIN_X,
  ORIGIN_Y,
  PARTICLE_MS,
  PARTICLE_SIZE,
  PARTICLE_SPEED,
  PARTICLES,
  PLAYER_CORE_R,
  PLAYER_R,
  PLAYER_START,
  PLAYER_STROKE,
  RELEASE_MS,
  RESPAWN_MS,
  ROWS,
  SCATTER,
  START_LIVES,
  STEP_MS,
  TILE,
  W,
} from "./constants";
import {
  CHASER_KINDS,
  DIRS,
  canGo,
  chaserPoints,
  chaserSpeed,
  chooseDir,
  countPellets,
  fearMs,
  moverPos,
  opposite,
  parseMaze,
  playerSpeed,
  wrapCol,
  type Cell,
  type ChaserKind,
  type Dir,
  type Mover,
  type Particle,
} from "./entities";
import { DEFAULT_SKIN, SKINS, type GlotonSkin } from "./skins";

export type GlotonPhase = "ready" | "playing" | "gameover";
type Stage = "intro" | "run" | "dying" | "clearing";

export interface GlotonStats {
  score: number;
  lives: number;
  level: number;
}

export interface GlotonCallbacks {
  onStats(stats: GlotonStats): void; // only when a value changes
  onStart(): void; // ready → playing (Space or "start")
  onGameOver(finalScore: number): void; // once
  onPauseToggle(): void; // P / Escape
  skin?: SkinId; // initial palette; DEFAULT_SKIN when absent or invalid
}

export interface GlotonGame extends GameInput {
  setPaused(paused: boolean): void; // freezes update() and input; the last frame stays drawn
  reset(): void; // new match in the "ready" phase
  setSkin(id: SkinId): void; // swaps the palette without touching the match; invalid ids are ignored
  destroy(): void; // cancels rAF and removes every listener; idempotent
}

interface Chaser {
  kind: ChaserKind;
  m: Mover;
  inDen: boolean;
  /** ms left before leaving the den. */
  releaseMs: number;
  fear: boolean;
}

/** Keys whose default browser action (scrolling) is prevented. */
const PREVENT_DEFAULT = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Space",
]);
const PAUSE_KEYS = new Set(["KeyP", "Escape"]);
/** Keyboard → action (SPEC 11). Touch buttons call press/release with the same actions. */
const KEY_ACTIONS: Record<string, GameAction> = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  Space: "start",
};
const MOVE_ACTIONS = new Set<GameAction>(["up", "down", "left", "right"]);

function isEditable(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.isContentEditable
  );
}

/** Where each waiting chaser sits inside the den (logical px). */
function denSpot(i: number): { x: number; y: number } {
  const x0 = ORIGIN_X + DEN.c0 * TILE;
  const width = (DEN.c1 - DEN.c0 + 1) * TILE;
  return {
    x: x0 + (width * (i + 1)) / (CHASER_KINDS.length + 1),
    y: ORIGIN_Y + ((DEN.r0 + DEN.r1 + 1) / 2) * TILE,
  };
}

/** Turns around on the spot, also halfway between two tiles. */
function reverse(m: Mover) {
  if (!m.dir) return;
  if (m.p > 0) {
    const d = DIRS[m.dir];
    m.c = wrapCol(m.c + d.dx);
    m.r += d.dy;
    m.p = 1 - m.p;
  }
  m.dir = opposite(m.dir);
}

/**
 * Moves `m` by `dist` tiles. At every tile center calls `arrive` and then `decide`
 * for the next direction (null = stop there).
 */
function advance(
  m: Mover,
  dist: number,
  decide: (m: Mover) => Dir | null,
  arrive?: (m: Mover) => void,
) {
  for (let guard = 0; dist > 1e-9 && guard < 8; guard++) {
    if (m.dir === null) {
      const d = decide(m);
      if (!d) return;
      m.dir = d;
    }
    const rest = 1 - m.p;
    if (dist < rest) {
      m.p += dist;
      return;
    }
    dist -= rest;
    const d = DIRS[m.dir];
    m.c = wrapCol(m.c + d.dx);
    m.r += d.dy;
    m.p = 0;
    arrive?.(m);
    m.dir = decide(m);
    if (!m.dir) return;
  }
}

export function createGlotonGame(
  canvas: HTMLCanvasElement,
  callbacks: GlotonCallbacks,
): GlotonGame {
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) throw new Error("Canvas 2D context is not available");
  const ctx: CanvasRenderingContext2D = maybeCtx;

  // Static maze geometry (the walls never change): fill rects and outline segments.
  const wallFill = new Path2D();
  const wallLine = new Path2D();
  buildWalls(parseMaze(), wallFill, wallLine);

  // ── State ─────────────────────────────────────────────────────────────────
  let phase: GlotonPhase = "ready";
  let stage: Stage = "intro";
  let stageMs = 0;
  let maze: Cell[][] = parseMaze();
  let pelletsLeft = countPellets(maze);
  let player: Mover = { c: PLAYER_START.c, r: PLAYER_START.r, dir: null, p: 0 };
  let facing: Dir = "left";
  let desired: Dir | null = null;
  let chasers: Chaser[] = [];
  let denExitLeft = true;
  let modeIdx = 0;
  let modeMs = MODE_CYCLE_MS[0];
  let fearLeft = 0;
  let fearChain = 0;
  let level = 1;
  let score = 0;
  let lives = START_LIVES;
  let nextLifeAt = EXTRA_LIFE_EVERY;
  let chompMs = 0;
  let clock = 0;
  let particles: Particle[] = [];
  let gameOverSent = false;

  let skin: GlotonSkin =
    SKINS[isSkinId(callbacks.skin) ? callbacks.skin : DEFAULT_SKIN];
  let paused = false;
  let destroyed = false;
  let needsDraw = true;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let lastStats: GlotonStats | null = null;
  let startRequested = false;

  // ── Input ─────────────────────────────────────────────────────────────────
  function clearKeys() {
    startRequested = false;
  }

  function press(action: GameAction) {
    if (destroyed || paused || phase === "gameover") return;
    if (action === "start") {
      if (phase === "ready") startRequested = true;
      return;
    }
    if (MOVE_ACTIONS.has(action)) desired = action as Dir;
  }

  function release() {
    // Directions are remembered, not held: nothing to release.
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
    while (score >= nextLifeAt) {
      if (lives < MAX_LIVES) lives++;
      nextLifeAt += EXTRA_LIFE_EVERY;
    }
  }

  function resetPositions() {
    player = { c: PLAYER_START.c, r: PLAYER_START.r, dir: null, p: 0 };
    facing = "left";
    desired = null;
    chasers = CHASER_KINDS.map((kind, i) => ({
      kind,
      m: { c: DEN_EXIT.c, r: DEN_EXIT.r, dir: null, p: 0 },
      inDen: true,
      releaseMs: RELEASE_MS[i],
      fear: false,
    }));
    denExitLeft = true;
    modeIdx = 0;
    modeMs = MODE_CYCLE_MS[0];
    fearLeft = 0;
    fearChain = 0;
  }

  function initGame() {
    phase = "ready";
    stage = "intro";
    stageMs = 0;
    maze = parseMaze();
    pelletsLeft = countPellets(maze);
    level = 1;
    score = 0;
    lives = START_LIVES;
    nextLifeAt = EXTRA_LIFE_EVERY;
    chompMs = 0;
    clock = 0;
    particles = [];
    gameOverSent = false;
    startRequested = false;
    resetPositions();
  }

  function startMatch() {
    phase = "playing";
    stage = "intro";
    stageMs = INTRO_MS;
    callbacks.onStart();
  }

  const scatterMode = () => modeIdx < MODE_CYCLE_MS.length && modeIdx % 2 === 0;

  function chaserTarget(ch: Chaser): { c: number; r: number } | null {
    if (ch.fear) return null;
    if (scatterMode()) return SCATTER[ch.kind];
    const pc = player.c;
    const pr = player.r;
    switch (ch.kind) {
      case "hunter":
        return { c: pc, r: pr };
      case "ambusher": {
        const d = DIRS[facing];
        return { c: pc + AMBUSH_AHEAD * d.dx, r: pr + AMBUSH_AHEAD * d.dy };
      }
      case "mirror": {
        const mc = COLS - 1 - pc;
        const near =
          (ch.m.c - mc) ** 2 + (ch.m.r - pr) ** 2 <= MIRROR_NEAR ** 2;
        return near ? { c: pc, r: pr } : { c: mc, r: pr };
      }
      case "wanderer":
        return null;
    }
  }

  function decidePlayer(m: Mover): Dir | null {
    if (desired && canGo(maze, m.c, m.r, desired)) return desired;
    if (m.dir && canGo(maze, m.c, m.r, m.dir)) return m.dir;
    return null;
  }

  function eat(m: Mover) {
    const cell = maze[m.r]?.[m.c];
    if (cell === ".") {
      maze[m.r][m.c] = " ";
      pelletsLeft--;
      addScore(DOT_POINTS);
      chompMs = 120;
    } else if (cell === "o") {
      maze[m.r][m.c] = " ";
      pelletsLeft--;
      addScore(CORE_POINTS);
      chompMs = 200;
      fearLeft = fearMs(level);
      fearChain = 0;
      for (const ch of chasers) {
        if (ch.inDen) continue;
        ch.fear = true;
        reverse(ch.m);
      }
    }
    if (pelletsLeft <= 0 && stage === "run") {
      addScore(CLEAR_POINTS * level);
      stage = "clearing";
      stageMs = CLEAR_MS;
    }
  }

  function burst(x: number, y: number, color: ChaserKind) {
    for (let i = 0; i < PARTICLES; i++) {
      const a = (i / PARTICLES) * Math.PI * 2 + Math.random() * 0.5;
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

  function collide() {
    const pp = moverPos(player);
    for (const ch of chasers) {
      if (ch.inDen) continue;
      const cp = moverPos(ch.m);
      if ((pp.x - cp.x) ** 2 + (pp.y - cp.y) ** 2 >= HIT_DIST ** 2) continue;
      if (ch.fear) {
        addScore(chaserPoints(fearChain));
        fearChain++;
        burst(cp.x, cp.y, ch.kind);
        ch.fear = false;
        ch.inDen = true;
        ch.releaseMs = RESPAWN_MS;
      } else {
        lives = Math.max(0, lives - 1);
        stage = "dying";
        stageMs = DEATH_MS;
        return;
      }
    }
  }

  function stepRun(dt: number) {
    // Modes (frozen while the chasers are vulnerable).
    if (fearLeft > 0) {
      fearLeft -= dt;
      if (fearLeft <= 0) {
        fearLeft = 0;
        for (const ch of chasers) ch.fear = false;
      }
    } else if (modeIdx < MODE_CYCLE_MS.length) {
      modeMs -= dt;
      if (modeMs <= 0) {
        modeIdx++;
        modeMs = MODE_CYCLE_MS[modeIdx] ?? Infinity;
        for (const ch of chasers) if (!ch.inDen) reverse(ch.m);
      }
    }

    // Den releases.
    for (const ch of chasers) {
      if (!ch.inDen) continue;
      ch.releaseMs -= dt;
      if (ch.releaseMs <= 0) {
        ch.inDen = false;
        ch.fear = false;
        ch.m = {
          c: DEN_EXIT.c,
          r: DEN_EXIT.r,
          dir: denExitLeft ? "left" : "right",
          p: 0,
        };
        denExitLeft = !denExitLeft;
      }
    }

    // Player: reversing is immediate, also halfway between tiles.
    if (desired && player.dir && desired === opposite(player.dir)) {
      reverse(player);
    }
    advance(player, (playerSpeed(level) * dt) / 1000, decidePlayer, eat);
    if (player.dir) facing = player.dir;
    if (stage !== "run") return;

    // Chasers.
    const base = chaserSpeed(level);
    for (const ch of chasers) {
      if (ch.inDen) continue;
      const speed = ch.fear ? FEAR_SPEED : base;
      advance(ch.m, (speed * dt) / 1000, (m) =>
        chooseDir(maze, m, chaserTarget(ch), Math.random),
      );
    }

    collide();
  }

  // ── Update ────────────────────────────────────────────────────────────────
  function update(dt: number) {
    clock += dt;
    if (phase === "ready") {
      if (startRequested) {
        startRequested = false;
        startMatch();
      }
      return;
    }
    if (phase !== "playing") return;

    chompMs = Math.max(0, chompMs - dt);

    if (stage === "intro") {
      stageMs -= dt;
      if (stageMs <= 0) stage = "run";
    } else if (stage === "run") {
      const steps = Math.max(1, Math.ceil(dt / STEP_MS));
      const stepMs = dt / steps;
      for (let i = 0; i < steps && stage === "run"; i++) stepRun(stepMs);
    } else if (stage === "dying") {
      stageMs -= dt;
      if (stageMs <= 0) {
        if (lives <= 0) {
          phase = "gameover";
        } else {
          resetPositions();
          stage = "intro";
          stageMs = INTRO_MS;
        }
      }
    } else if (stage === "clearing") {
      stageMs -= dt;
      if (stageMs <= 0) {
        level++;
        maze = parseMaze();
        pelletsLeft = countPellets(maze);
        resetPositions();
        stage = "intro";
        stageMs = INTRO_MS;
      }
    }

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

  function drawMaze() {
    ctx.fillStyle = skin.wallFill;
    ctx.fill(wallFill);

    const blink =
      stage === "clearing" &&
      Math.floor((CLEAR_MS - stageMs) / CLEAR_BLINK_MS) % 2 === 1;
    const wall = blink ? skin.flash : skin.wall;
    ctx.strokeStyle = wall;
    ctx.lineWidth = 2;
    glow(wall, skin.glow ?? 0);
    ctx.stroke(wallLine);

    // Den: outline plus the door on top.
    const x = ORIGIN_X + DEN.c0 * TILE + 2;
    const y = ORIGIN_Y + DEN.r0 * TILE + 2;
    const w = (DEN.c1 - DEN.c0 + 1) * TILE - 4;
    const h = (DEN.r1 - DEN.r0 + 1) * TILE - 4;
    ctx.strokeRect(x, y, w, h);
    noGlow();
    ctx.fillStyle = skin.background;
    ctx.fillRect(W / 2 - TILE, y - 2, TILE * 2, 4);
    ctx.fillStyle = skin.door;
    ctx.fillRect(W / 2 - TILE, y - 1, TILE * 2, 2);
  }

  function drawPellets() {
    ctx.fillStyle = skin.dot;
    for (let r = 0; r < ROWS; r++) {
      const row = maze[r];
      for (let c = 0; c < COLS; c++) {
        if (row[c] !== ".") continue;
        ctx.fillRect(
          ORIGIN_X + c * TILE + (TILE - DOT_SIZE) / 2,
          ORIGIN_Y + r * TILE + (TILE - DOT_SIZE) / 2,
          DOT_SIZE,
          DOT_SIZE,
        );
      }
    }
    const pulse =
      CORE_R + CORE_PULSE * Math.sin((clock / CORE_PULSE_MS) * Math.PI * 2);
    ctx.fillStyle = skin.core;
    glow(skin.core, skin.glow ?? 0);
    for (let r = 0; r < ROWS; r++) {
      const row = maze[r];
      for (let c = 0; c < COLS; c++) {
        if (row[c] !== "o") continue;
        ctx.beginPath();
        ctx.arc(
          ORIGIN_X + c * TILE + TILE / 2,
          ORIGIN_Y + r * TILE + TILE / 2,
          pulse,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
    noGlow();
  }

  function chaserColor(ch: Chaser) {
    if (!ch.fear) return skin[ch.kind];
    const blink =
      fearLeft < FEAR_BLINK_MS &&
      Math.floor(fearLeft / FEAR_BLINK_PERIOD_MS) % 2 === 0;
    return blink ? skin.fearBlink : skin.fear;
  }

  function drawChasers() {
    const half = CHASER_SIZE / 2;
    chasers.forEach((ch, i) => {
      let x: number;
      let y: number;
      if (ch.inDen) {
        const spot = denSpot(i);
        x = spot.x;
        y = spot.y + Math.sin(clock / 300 + i * 1.7) * DEN_BOB;
      } else {
        const pos = moverPos(ch.m);
        x = pos.x;
        y = pos.y;
      }
      const color = chaserColor(ch);
      ctx.fillStyle = color;
      glow(color, skin.glow ?? 0);
      ctx.beginPath();
      ctx.moveTo(x, y - half);
      ctx.lineTo(x + half, y);
      ctx.lineTo(x, y + half);
      ctx.lineTo(x - half, y);
      ctx.closePath();
      ctx.fill();
      noGlow();
      if (ch.fear) return;
      // Eyes look where the chaser is heading.
      const d = ch.m.dir && !ch.inDen ? DIRS[ch.m.dir] : { dx: 0, dy: 0 };
      const ox = d.dx * 2;
      const oy = d.dy * 2 - 2;
      ctx.fillStyle = skin.eye;
      ctx.fillRect(x - 5 + ox, y + oy - 1, EYE_SIZE, EYE_SIZE);
      ctx.fillRect(x + 2 + ox, y + oy - 1, EYE_SIZE, EYE_SIZE);
    });
  }

  function drawPlayer() {
    const { x, y } = moverPos(player);
    let scale = 1;
    let alpha = 1;
    if (stage === "dying") {
      const t = 1 - Math.max(0, stageMs) / DEATH_MS;
      scale = Math.max(0, 1 - t);
      alpha = Math.max(0, 1 - t * 0.6);
    }
    if (scale <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = skin.player;
    ctx.fillStyle = skin.player;
    ctx.lineWidth = PLAYER_STROKE;
    glow(skin.player, skin.glow ?? 0);
    ctx.beginPath();
    ctx.arc(x, y, PLAYER_R * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(
      x,
      y,
      (PLAYER_CORE_R + (chompMs > 0 ? 1.5 : 0)) * scale,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    noGlow();
    ctx.globalAlpha = 1;
  }

  function drawParticles() {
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

    drawMaze();
    drawPellets();
    if (stage !== "clearing") drawChasers();
    drawPlayer();
    drawParticles();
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
      window.removeEventListener("blur", clearKeys);
    },
  };
}

/** Wall fill rects plus a neon outline on every wall edge that faces a corridor. */
function buildWalls(maze: Cell[][], fill: Path2D, line: Path2D) {
  const solid = (c: number, r: number) =>
    r < 0 || r >= ROWS || c < 0 || c >= COLS
      ? true
      : maze[r][c] === "#" || maze[r][c] === "D";
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (maze[r][c] !== "#") continue;
      const x = ORIGIN_X + c * TILE;
      const y = ORIGIN_Y + r * TILE;
      fill.rect(x, y, TILE, TILE);
      if (!solid(c, r - 1)) {
        line.moveTo(x, y + 1);
        line.lineTo(x + TILE, y + 1);
      }
      if (!solid(c, r + 1)) {
        line.moveTo(x, y + TILE - 1);
        line.lineTo(x + TILE, y + TILE - 1);
      }
      if (!solid(c - 1, r)) {
        line.moveTo(x + 1, y);
        line.lineTo(x + 1, y + TILE);
      }
      if (!solid(c + 1, r)) {
        line.moveTo(x + TILE - 1, y);
        line.lineTo(x + TILE - 1, y + TILE);
      }
    }
  }
}
