// SNAKE engine: original game designed in SPEC 09, encapsulated so it can be mounted
// and destroyed by React.
//
// - No global state: everything lives inside createSnakeGame().
// - "ready" phase: the starting snake and the first core are drawn still until Space is pressed.
// - No HUD, PAUSE or GAME OVER on the canvas: score and level go to the React HUD via callbacks.
// - Pause is controlled from outside (setPaused); P / Escape only request it (onPauseToggle).
// - Movement is per cell on a fixed tick; dt is capped and accumulated into ticks.

import {
  BONUS_EVERY,
  BONUS_MS,
  BONUS_POINTS,
  CELL,
  COLS,
  CORE_POINTS,
  CORES_PER_LEVEL,
  EAT_FLASH_MS,
  H,
  MAX_DT_MS,
  MAX_QUEUED_TURNS,
  MAX_SCORE,
  ROWS,
  START_BODY,
  W,
} from "./constants";
import {
  cellKey,
  isOpposite,
  outOfBounds,
  randomFreeCell,
  step,
  tickMs,
  type Bonus,
  type Cell,
  type Dir,
  type Flash,
} from "./entities";
import type { GameAction, GameInput } from "@/lib/input";
import { isSkinId, type SkinId } from "../skins";
import { DEFAULT_SKIN, SKINS, type SnakeSkin } from "./skins";

export type SnakePhase = "ready" | "playing" | "gameover";

export interface SnakeStats {
  score: number;
  level: number;
}

export interface SnakeCallbacks {
  onStats(stats: SnakeStats): void; // only when a value changes
  onStart(): void; // ready → playing (Space)
  onGameOver(finalScore: number): void; // once
  onPauseToggle(): void; // P / Escape
  skin?: SkinId; // initial palette; DEFAULT_SKIN when absent
}

export interface SnakeGame extends GameInput {
  setPaused(paused: boolean): void; // freezes ticks, bonus and animations; the last frame stays on screen
  reset(): void; // new match in the "ready" phase
  destroy(): void; // cancels rAF and removes every listener; idempotent
  setSkin(id: SkinId): void; // swaps the palette without touching the match; invalid ids are ignored
}

/** Keyboard → action (SPEC 11). Touch buttons call press/release with the same actions. */
const KEY_ACTIONS: Record<string, GameAction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  KeyW: "up",
  KeyS: "down",
  KeyA: "left",
  KeyD: "right",
  Space: "start",
};
/** Actions that turn the snake. */
const ACTION_DIRS: Partial<Record<GameAction, Dir>> = {
  up: "up",
  down: "down",
  left: "left",
  right: "right",
};
/** Gameplay keys whose default browser action (scrolling) is prevented. */
const PREVENT_DEFAULT = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Space",
]);
const PAUSE_KEYS = new Set(["KeyP", "Escape"]);

/** Unit vectors per heading, for the eyes. */
const DIR_VECTORS: Record<Dir, readonly [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

// Drawing (logical px). Glow only on the head (skin glow), the core and the bonus (scaled).
const GRID_DOT = 2;
const SEGMENT_GAP = 2;
const SEGMENT_RADIUS = 5;
const EYE_RADIUS = 2.5;
const EYE_FORWARD = 4;
const EYE_SPREAD = 5;
const CORE_RADIUS = 9;
const CORE_PULSE_MS = 1000;
const BONUS_RADIUS = 7;
const BONUS_RING_RADIUS = 11;
/** How far the eat-flash ring grows over EAT_FLASH_MS. */
const FLASH_SPREAD = 14;

function isEditable(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.isContentEditable
  );
}

export function createSnakeGame(
  canvas: HTMLCanvasElement,
  callbacks: SnakeCallbacks,
): SnakeGame {
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) throw new Error("Canvas 2D context is not available");
  const ctx: CanvasRenderingContext2D = maybeCtx;

  // ── State ─────────────────────────────────────────────────────────────────
  /** Head first. */
  let body: Cell[] = [];
  let dir: Dir = "right";
  let turns: Dir[] = [];
  let pendingGrowth = 0;
  let skin: SnakeSkin =
    SKINS[isSkinId(callbacks.skin) ? callbacks.skin : DEFAULT_SKIN];
  let core: Cell = { x: 0, y: 0 };
  let bonus: Bonus | null = null;
  let flashes: Flash[] = [];
  /** Magenta cores eaten this match (the bonus does not count). */
  let eaten = 0;
  let score = 0;
  let level = 1;
  let phase: SnakePhase = "ready";
  let crashed = false;
  let gameOverSent = false;
  /** ms of unconsumed play time; kept across pauses. */
  let acc = 0;
  /** ms of play time, for animations; frozen while paused and outside "playing". */
  let animTime = 0;

  let paused = false;
  let destroyed = false;
  let needsDraw = true;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let lastStats: SnakeStats | null = null;

  // ── Input ─────────────────────────────────────────────────────────────────
  function clearTurns() {
    turns = [];
  }

  function queueTurn(next: Dir) {
    if (turns.length >= MAX_QUEUED_TURNS) return;
    const last = turns.length > 0 ? turns[turns.length - 1] : dir;
    if (next === last || isOpposite(next, last)) return;
    turns.push(next);
  }

  /** Impulse: each press queues one turn, or starts the match in "ready". */
  function press(action: GameAction) {
    if (destroyed || paused || phase === "gameover") return;
    if (phase === "ready") {
      if (action === "start") startMatch();
      return; // turns are not queued before the match starts
    }
    const turn = ACTION_DIRS[action];
    if (turn) queueTurn(turn);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (isEditable(e.target)) return;
    // Leave browser shortcuts (Ctrl+P, Alt+←, …) alone.
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;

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
    if (action === "start" && e.repeat) return;
    press(action);
  }

  // ── Rules ─────────────────────────────────────────────────────────────────
  function addScore(points: number) {
    score = Math.min(MAX_SCORE, score + points);
  }

  function occupiedKeys(): Set<number> {
    const set = new Set<number>();
    for (const c of body) set.add(cellKey(c));
    return set;
  }

  /** New core on a free cell (not the snake, not the bonus). False if the grid is full. */
  function placeCore(): boolean {
    const occupied = occupiedKeys();
    if (bonus) occupied.add(cellKey(bonus.cell));
    const cell = randomFreeCell(occupied);
    if (!cell) return false;
    core = cell;
    return true;
  }

  function placeBonus() {
    if (bonus) return;
    const occupied = occupiedKeys();
    occupied.add(cellKey(core));
    const cell = randomFreeCell(occupied);
    if (cell) bonus = { cell, remaining: BONUS_MS };
  }

  function initGame() {
    body = START_BODY.map((c) => ({ x: c.x, y: c.y }));
    dir = "right";
    clearTurns();
    pendingGrowth = 0;
    bonus = null;
    flashes = [];
    eaten = 0;
    score = 0;
    level = 1;
    phase = "ready";
    crashed = false;
    gameOverSent = false;
    acc = 0;
    animTime = 0;
    placeCore();
  }

  function startMatch() {
    phase = "playing";
    lastTime = null;
    callbacks.onStart();
  }

  function emitStats() {
    if (lastStats && lastStats.score === score && lastStats.level === level)
      return;
    lastStats = { score, level };
    callbacks.onStats(lastStats);
  }

  function sameCell(a: Cell, b: Cell) {
    return a.x === b.x && a.y === b.y;
  }

  /** One cell of movement. */
  function tick() {
    const turn = turns.shift();
    if (turn) dir = turn;

    const head = step(body[0], dir);
    const growing = pendingGrowth > 0;

    // Borders kill.
    if (outOfBounds(head)) {
      crash();
      return;
    }
    // Own body kills; the tail cell is free this tick unless the snake is growing.
    const checked = growing ? body : body.slice(0, -1);
    if (checked.some((c) => sameCell(c, head))) {
      crash();
      return;
    }

    // Move.
    body.unshift(head);
    if (growing) pendingGrowth--;
    else body.pop();

    // Eat.
    if (sameCell(head, core)) {
      pendingGrowth++;
      eaten++;
      addScore(CORE_POINTS * level);
      level = 1 + Math.floor(eaten / CORES_PER_LEVEL);
      flashes.push({ cell: head, kind: "core", elapsed: 0 });
      if (!placeCore()) {
        phase = "gameover"; // grid full
        return;
      }
      if (eaten % BONUS_EVERY === 0) placeBonus();
    } else if (bonus && sameCell(head, bonus.cell)) {
      pendingGrowth++;
      addScore(BONUS_POINTS * level);
      flashes.push({ cell: head, kind: "bonus", elapsed: 0 });
      bonus = null;
    }
  }

  function crash() {
    crashed = true;
    phase = "gameover";
  }

  // ── Update ────────────────────────────────────────────────────────────────
  function update(dtMs: number) {
    if (phase !== "playing") return;
    animTime += dtMs;

    acc += dtMs;
    while (phase === "playing" && acc >= tickMs(level)) {
      acc -= tickMs(level);
      tick();
    }
    if (phase !== "playing") return;

    // Bonus timer and flashes advance with game time, once per frame.
    if (bonus) {
      bonus.remaining -= dtMs;
      if (bonus.remaining <= 0) bonus = null;
    }
    for (const f of flashes) f.elapsed += dtMs;
    flashes = flashes.filter((f) => f.elapsed < EAT_FLASH_MS);
  }

  // ── Draw ──────────────────────────────────────────────────────────────────
  function draw() {
    // Logical 800×600 coordinates, whatever the backing-store size is.
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.fillStyle = skin.background;
    ctx.fillRect(0, 0, W, H);

    drawGrid();
    drawCore();
    drawBonus();
    drawSnake();
    drawFlashes();
  }

  /** Dot reticle on every grid intersection, at the skin's grid alpha. */
  function drawGrid() {
    ctx.globalAlpha = skin.gridAlpha;
    ctx.fillStyle = skin.grid;
    ctx.beginPath();
    for (let gx = 0; gx <= COLS; gx++) {
      for (let gy = 0; gy <= ROWS; gy++) {
        ctx.rect(
          gx * CELL - GRID_DOT / 2,
          gy * CELL - GRID_DOT / 2,
          GRID_DOT,
          GRID_DOT,
        );
      }
    }
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  /** Core and bonus glow: 6/7 of the head's (classic 14 → 12). */
  function itemGlow() {
    return ((skin.glow ?? 0) * 6) / 7;
  }

  function cellCenter(cell: Cell) {
    return { cx: cell.x * CELL + CELL / 2, cy: cell.y * CELL + CELL / 2 };
  }

  /** Core: glowing circle pulsing between 0.85 and 1.0 scale (1 s period). */
  function drawCore() {
    const { cx, cy } = cellCenter(core);
    const pulse =
      0.925 + 0.075 * Math.sin((animTime / CORE_PULSE_MS) * Math.PI * 2);
    ctx.shadowBlur = itemGlow();
    ctx.shadowColor = skin.core;
    ctx.fillStyle = skin.core;
    ctx.beginPath();
    ctx.arc(cx, cy, CORE_RADIUS * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  /** Bonus: glowing circle plus a time-left ring that empties (the ring has no glow). */
  function drawBonus() {
    if (!bonus) return;
    const { cx, cy } = cellCenter(bonus.cell);
    ctx.shadowBlur = itemGlow();
    ctx.shadowColor = skin.bonus;
    ctx.fillStyle = skin.bonus;
    ctx.beginPath();
    ctx.arc(cx, cy, BONUS_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    const left = Math.max(0, bonus.remaining / BONUS_MS);
    ctx.strokeStyle = skin.bonus;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(
      cx,
      cy,
      BONUS_RING_RADIUS,
      -Math.PI / 2,
      -Math.PI / 2 + left * Math.PI * 2,
    );
    ctx.stroke();
  }

  /** Snake: rounded squares with a 2 px gap, fading to tailAlpha toward the tail; glowing head with eyes. */
  function drawSnake() {
    const n = body.length;
    ctx.fillStyle = skin.snake;
    for (let i = n - 1; i >= 1; i--) {
      ctx.globalAlpha = 1 - (1 - skin.tailAlpha) * (i / (n - 1));
      segmentPath(body[i]);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const head = body[0];
    ctx.shadowBlur = skin.glow ?? 0;
    ctx.shadowColor = crashed ? skin.crash : skin.headGlow;
    ctx.fillStyle = crashed ? skin.crash : skin.head;
    segmentPath(head);
    ctx.fill();
    ctx.shadowBlur = 0;
    drawEyes(head);
  }

  function segmentPath(cell: Cell) {
    ctx.beginPath();
    ctx.roundRect(
      cell.x * CELL + SEGMENT_GAP / 2,
      cell.y * CELL + SEGMENT_GAP / 2,
      CELL - SEGMENT_GAP,
      CELL - SEGMENT_GAP,
      SEGMENT_RADIUS,
    );
  }

  /** Two dark eyes on the head, toward the current heading. */
  function drawEyes(head: Cell) {
    const { cx, cy } = cellCenter(head);
    const [fx, fy] = DIR_VECTORS[dir];
    // Perpendicular to the heading.
    const px = -fy;
    const py = fx;
    ctx.fillStyle = skin.background;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(
        cx + fx * EYE_FORWARD + px * EYE_SPREAD * side,
        cy + fy * EYE_FORWARD + py * EYE_SPREAD * side,
        EYE_RADIUS,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }

  /** Eat flash: a ring that expands and fades over EAT_FLASH_MS (no glow). */
  function drawFlashes() {
    ctx.lineWidth = 2;
    for (const f of flashes) {
      const t = Math.min(1, f.elapsed / EAT_FLASH_MS);
      const { cx, cy } = cellCenter(f.cell);
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = skin[f.kind];
      ctx.beginPath();
      ctx.arc(cx, cy, CELL / 2 + t * FLASH_SPREAD, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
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
        clearTurns();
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
  window.addEventListener("blur", clearTurns);

  initGame();
  emitStats();
  rafId = requestAnimationFrame(loop);

  return {
    press,
    // Nothing is held in SNAKE (turns are impulses); release is a no-op.
    release() {},
    // Drops the queued turns, like losing focus.
    releaseAll: clearTurns,
    setPaused(next: boolean) {
      if (destroyed || next === paused) return;
      paused = next;
      clearTurns();
      // Drop the time spent paused so the first frame after resuming has dt = 0.
      // The tick accumulator keeps its remainder.
      lastTime = null;
    },
    reset() {
      if (destroyed) return;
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
      window.removeEventListener("blur", clearTurns);
    },
  };
}
