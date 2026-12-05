// RANARIA engine: original lane-crossing game designed in SPEC 12, encapsulated so it can be
// mounted and destroyed by React.
//
// - No global state: everything lives inside createRanariaGame().
// - "ready" phase: lanes and frog are drawn still until Space (or a tap) starts the match.
// - No HUD, PAUSE or GAME OVER on the canvas: score, lives and level go to the React HUD.
//   The time bar is in-game information (like TETRIS' next piece) and stays on the canvas.
// - Pause is controlled from outside (setPaused); P / Escape only request it (onPauseToggle).
// - Every color comes from the active skin (skins.ts); setSkin swaps it mid-match.

import { isSkinId, type SkinId } from "../skins";
import type { GameAction, GameInput } from "../input";
import {
  CELL,
  COLS,
  DEATH_MS,
  GOAL_COLS,
  GOAL_POINTS,
  H,
  HOP_MS,
  LIVES,
  LOW_TIME_S,
  MAX_DT_MS,
  MAX_SCORE,
  ROUND_POINTS,
  ROW_GOALS,
  ROW_MID,
  ROW_POINTS,
  ROW_START,
  START_COL,
  TIME_BONUS_PER_S,
  W,
} from "./constants";
import {
  advanceLane,
  buildLanes,
  goalIndex,
  hitsVehicle,
  isRoad,
  lilyState,
  supportAt,
  roundTime,
  type Dir,
  type Lane,
} from "./entities";
import { DEFAULT_SKIN, SKINS, type RanariaSkin } from "./skins";

export type RanariaPhase = "ready" | "playing" | "dying" | "gameover";

export interface RanariaStats {
  score: number;
  lives: number;
  level: number;
}

export interface RanariaCallbacks {
  onStats(stats: RanariaStats): void; // only when a value changes
  onStart(): void; // ready → playing
  onGameOver(finalScore: number): void; // once
  onPauseToggle(): void; // P / Escape
  skin?: SkinId; // initial palette; DEFAULT_SKIN when absent or invalid
}

export interface RanariaGame extends GameInput {
  setPaused(paused: boolean): void; // freezes lanes, lily cycles, timer and animations
  reset(): void; // new match in the "ready" phase
  destroy(): void; // cancels rAF and removes every listener; idempotent
  setSkin(id: SkinId): void; // swaps the palette without touching the match; invalid ids are ignored
}

/** Keyboard → action (SPEC 11). Touch buttons call press with the same actions. */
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

const START_X = START_COL * CELL + CELL / 2;
const TIMER_BAR_H = 6;

// Drawing (logical px).
const LANE_DASH = [20, 20];
/** Reeds per bank cell: [x offset, top y offset]. */
const REED_STROKES: readonly (readonly [number, number])[] = [
  [10, 14],
  [18, 6],
  [27, 12],
  [35, 4],
  [42, 16],
];
const GOAL_RADIUS = 21;
const GOAL_FILL_ALPHA = 0.18;
const LILY_RADIUS = 19;
/** Half-angle of the lily pad notch, radians. */
/** Half-angle of the lily pad slit, radians: a thin cut, not a wedge. */
const LILY_NOTCH = 0.09;
/** The slit points up-left, like a floating leaf. */
const LILY_NOTCH_ANGLE = -Math.PI * 0.7;
/** Vein angles from the center, radians. */
const LILY_VEINS = [-Math.PI * 0.2, Math.PI * 0.25, Math.PI * 0.75];
const LILY_BLINK_MS = 120;
const LILY_BLINK_ALPHA = 0.3;
const CAB_DEPTH = 18;
/** River ripples: short dashes drifting with the lane, two staggered lines per lane. */
const WAVE_DASH = 14;
const WAVE_SPACING = 64;
const WAVE_LINES: readonly (readonly [number, number])[] = [
  [14, 0], // [y offset in the lane, x stagger]
  [36, WAVE_SPACING / 2],
];
/** Water splash: droplet angles, radians. */
const SPLASH_DROPS = [-2.4, -1.9, -1.25, -0.7];
/** Log grain lines: [y fraction, x start fraction, x end fraction]. */
const LOG_GRAIN: readonly (readonly [number, number, number])[] = [
  [0.3, 0.12, 0.55],
  [0.55, 0.4, 0.88],
  [0.78, 0.18, 0.45],
];
/** Legs: [x, y, stretch direction along y]. */
const FROG_LEGS: readonly (readonly [number, number, number])[] = [
  [-15, -9, -1],
  [15, -9, -1],
  [-15, 11, 1],
  [15, 11, 1],
];
const FACING_ANGLE: Record<Dir, number> = {
  up: 0,
  right: Math.PI / 2,
  down: Math.PI,
  left: -Math.PI / 2,
};

interface Frog {
  /** Center, px (continuous: the river carries it). */
  x: number;
  row: number;
  hopping: boolean;
  hopMs: number;
  fromX: number;
  fromRow: number;
  toX: number;
  toRow: number;
  /** Last hop direction, for drawing. */
  facing: Dir;
}

function isEditable(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.isContentEditable
  );
}

function colCenter(x: number) {
  const col = Math.min(COLS - 1, Math.max(0, Math.floor(x / CELL)));
  return col * CELL + CELL / 2;
}

export function createRanariaGame(
  canvas: HTMLCanvasElement,
  callbacks: RanariaCallbacks,
): RanariaGame {
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) throw new Error("Canvas 2D context is not available");
  const ctx: CanvasRenderingContext2D = maybeCtx;

  let skin: RanariaSkin =
    SKINS[isSkinId(callbacks.skin) ? callbacks.skin : DEFAULT_SKIN];

  // ── State ─────────────────────────────────────────────────────────────────
  let lanes: Lane[] = [];
  let laneByRow = new Map<number, Lane>();
  let frog: Frog = newFrog();
  /** One hop queued while another one is in the air. */
  let pending: Dir | null = null;
  /** Highest row (smallest index) reached on the current trip. */
  let bestRow = ROW_START;
  let goals: boolean[] = GOAL_COLS.map(() => false);
  let score = 0;
  let lives = LIVES;
  let level = 1;
  /** ms left for the current frog. */
  let timeLeft = roundTime(1) * 1000;
  let timeTotal = timeLeft;
  let phase: RanariaPhase = "ready";
  let deathMs = 0;
  let deathAt = { x: START_X, y: ROW_START * CELL + CELL / 2 };
  /** The last death was in the water: drawn as a splash instead of a ring. */
  let drowned = false;
  let gameOverSent = false;
  /** ms of play time, for animations; frozen while paused. */
  let animTime = 0;

  let paused = false;
  let destroyed = false;
  let needsDraw = true;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let lastStats: RanariaStats | null = null;

  function newFrog(): Frog {
    return {
      x: START_X,
      row: ROW_START,
      hopping: false,
      hopMs: 0,
      fromX: START_X,
      fromRow: ROW_START,
      toX: START_X,
      toRow: ROW_START,
      facing: "up",
    };
  }

  // ── Input ─────────────────────────────────────────────────────────────────
  function clearPending() {
    pending = null;
  }

  /** Impulse: each press is one hop (or starts the match in "ready"). */
  function press(action: GameAction) {
    if (destroyed || paused) return;
    if (phase === "ready") {
      if (action === "start") startMatch();
      return; // hops are not stored before the match starts
    }
    if (phase !== "playing") return;
    const dir = ACTION_DIRS[action];
    if (!dir) return;
    if (frog.hopping) pending = dir;
    else startHop(dir);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (isEditable(e.target)) return;
    // Leave browser shortcuts (Ctrl+P, Alt+←, …) alone.
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;

    if (PAUSE_KEYS.has(e.code)) {
      if (!e.repeat) callbacks.onPauseToggle();
      return;
    }
    // While paused or after game over, gameplay keys keep their default action,
    // so Space still activates focused buttons (e.g. the game-over modal).
    if (paused || phase === "gameover") return;

    if (PREVENT_DEFAULT.has(e.code)) e.preventDefault();

    const action = KEY_ACTIONS[e.code];
    // No auto-repeat: holding a key is one hop; holding Space does not start twice.
    if (!action || e.repeat) return;
    press(action);
  }

  // ── Rules ─────────────────────────────────────────────────────────────────
  function addScore(points: number) {
    score = Math.min(MAX_SCORE, score + points);
  }

  function setLanes() {
    lanes = buildLanes(level, Math.random);
    laneByRow = new Map(lanes.map((l) => [l.spec.row, l]));
  }

  function respawn() {
    frog = newFrog();
    clearPending();
    bestRow = ROW_START;
    timeTotal = roundTime(level) * 1000;
    timeLeft = timeTotal;
  }

  function initGame() {
    score = 0;
    lives = LIVES;
    level = 1;
    goals = GOAL_COLS.map(() => false);
    phase = "ready";
    deathMs = 0;
    gameOverSent = false;
    animTime = 0;
    setLanes();
    respawn();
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

  function startHop(dir: Dir) {
    let toX = frog.x;
    let toRow = frog.row;
    if (dir === "up") toRow -= 1;
    else if (dir === "down") toRow += 1;
    else if (dir === "left") toX -= CELL;
    else toX += CELL;
    // Edges: the hop is ignored.
    if (toRow < ROW_GOALS || toRow > ROW_START) return;
    if (toX < CELL / 2 || toX > W - CELL / 2) return;
    frog.hopping = true;
    frog.hopMs = 0;
    frog.fromX = frog.x;
    frog.fromRow = frog.row;
    frog.toX = toX;
    frog.toRow = toRow;
    frog.facing = dir;
  }

  /** Row the frog counts as standing on (switches halfway through a hop). */
  function currentRow() {
    if (!frog.hopping) return frog.row;
    return frog.hopMs < HOP_MS / 2 ? frog.fromRow : frog.toRow;
  }

  function frogCenterY() {
    if (!frog.hopping) return frog.row * CELL + CELL / 2;
    const t = Math.min(1, frog.hopMs / HOP_MS);
    return (frog.fromRow + (frog.toRow - frog.fromRow) * t) * CELL + CELL / 2;
  }

  function die(inWater = false) {
    deathAt = { x: frog.x, y: frogCenterY() };
    drowned = inWater;
    lives -= 1;
    phase = "dying";
    deathMs = 0;
    clearPending();
  }

  function land() {
    frog.hopping = false;
    frog.x = frog.toX;
    frog.row = frog.toRow;

    if (frog.row < bestRow) {
      bestRow = frog.row;
      addScore(ROW_POINTS);
    }

    const lane = laneByRow.get(frog.row);
    if (frog.row === ROW_GOALS) {
      reachGoals();
      return;
    }
    if (lane && !isRoad(lane.spec.kind)) {
      const support = supportAt(lane, frog.x);
      if (
        !support ||
        (support.phaseMs !== undefined && lilyState(support.phaseMs) === "sunk")
      ) {
        die(true);
        return;
      }
    } else {
      // Banks and road are on the grid.
      frog.x = colCenter(frog.x);
    }

    if (pending) {
      const next = pending;
      pending = null;
      startHop(next);
    }
  }

  function reachGoals() {
    const idx = goalIndex(Math.floor(frog.x / CELL));
    if (idx < 0 || goals[idx]) {
      die(); // reeds or a taken goal
      return;
    }
    goals[idx] = true;
    addScore(GOAL_POINTS + TIME_BONUS_PER_S * Math.floor(timeLeft / 1000));
    if (goals.every(Boolean)) {
      addScore(ROUND_POINTS * level);
      level += 1;
      goals = GOAL_COLS.map(() => false);
      setLanes();
    }
    respawn();
  }

  // ── Update ────────────────────────────────────────────────────────────────
  function update(dtMs: number) {
    if (phase !== "playing" && phase !== "dying") return;
    animTime += dtMs;

    // Support is read before the lanes move, so the frog travels with it.
    const row = currentRow();
    const lane = laneByRow.get(row);
    const inRiver =
      phase === "playing" &&
      !frog.hopping &&
      lane !== undefined &&
      !isRoad(lane.spec.kind);
    const riding = inRiver ? supportAt(lane, frog.x) : null;

    for (const l of lanes) {
      const dx = advanceLane(l, dtMs);
      if (riding && l === lane) frog.x += dx;
    }

    if (phase === "dying") {
      deathMs += dtMs;
      if (deathMs >= DEATH_MS) {
        if (lives <= 0) phase = "gameover";
        else {
          phase = "playing";
          respawn();
        }
      }
      return;
    }

    // Hop.
    if (frog.hopping) {
      frog.hopMs += dtMs;
      if (frog.hopMs >= HOP_MS) {
        land();
        if (phase !== "playing") return;
      }
    }

    // River: the support may sink, slip away, or carry the frog off the canvas.
    if (inRiver && !riding) {
      die(true);
      return;
    }
    if (riding) {
      if (
        riding.phaseMs !== undefined &&
        lilyState(riding.phaseMs) === "sunk"
      ) {
        die(true);
        return;
      }
      if (frog.x < 0 || frog.x >= W) {
        die();
        return;
      }
    }

    // Road: vehicles.
    const nowRow = currentRow();
    const nowLane = laneByRow.get(nowRow);
    if (nowLane && isRoad(nowLane.spec.kind)) {
      const x = frog.hopping
        ? frog.fromX + (frog.toX - frog.fromX) * (frog.hopMs / HOP_MS)
        : frog.x;
      if (hitsVehicle(nowLane, x)) {
        die();
        return;
      }
    }

    // Timer.
    timeLeft -= dtMs;
    if (timeLeft <= 0) {
      timeLeft = 0;
      die();
    }
  }

  // ── Draw ──────────────────────────────────────────────────────────────────
  function draw() {
    // Logical 800×600 coordinates, whatever the backing-store size is.
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.fillStyle = skin.background;
    ctx.fillRect(0, 0, W, H);

    drawZones();
    drawGoals();
    drawLanes();
    if (phase === "dying" || phase === "gameover") drawDeath();
    else drawFrog();
    drawTimer();
  }

  /** Glow only on the frog, vehicles and goals; 0 in skins without glow. */
  function glow(color: string) {
    ctx.shadowBlur = skin.glow ?? 0;
    ctx.shadowColor = color;
  }

  function noGlow() {
    ctx.shadowBlur = 0;
  }

  function drawZones() {
    for (const row of [ROW_GOALS, ROW_MID, ROW_START]) {
      ctx.fillStyle = skin.bank;
      ctx.fillRect(0, row * CELL, W, CELL);
    }
    for (const lane of lanes) {
      ctx.fillStyle = isRoad(lane.spec.kind) ? skin.road : skin.river;
      ctx.fillRect(0, lane.spec.row * CELL, W, CELL);
    }

    // Dashed marks between road lanes.
    ctx.strokeStyle = skin.laneMark;
    ctx.lineWidth = 2;
    ctx.setLineDash(LANE_DASH);
    ctx.beginPath();
    for (const lane of lanes) {
      const row = lane.spec.row;
      const below = laneByRow.get(row + 1);
      if (isRoad(lane.spec.kind) && below && isRoad(below.spec.kind)) {
        ctx.moveTo(0, (row + 1) * CELL);
        ctx.lineTo(W, (row + 1) * CELL);
      }
    }
    ctx.stroke();
    ctx.setLineDash([]);

    drawWaves();

    // Reeds on the goal bank, outside the goal pads.
    ctx.strokeStyle = skin.reeds;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let col = 0; col < COLS; col++) {
      if (goalIndex(col) >= 0) continue;
      for (const [dx, top] of REED_STROKES) {
        const x = col * CELL + dx;
        ctx.moveTo(x, ROW_GOALS * CELL + CELL - 4);
        ctx.lineTo(x, ROW_GOALS * CELL + top);
      }
    }
    ctx.stroke();
  }

  /** Ripples drift a bit slower than the lane, so the river reads as flowing water. */
  function drawWaves() {
    ctx.strokeStyle = skin.wave;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const lane of lanes) {
      if (isRoad(lane.spec.kind)) continue;
      const drift = (animTime / 1000) * lane.speed * 0.5 * lane.spec.dir;
      for (const [dy, stagger] of WAVE_LINES) {
        const y = lane.spec.row * CELL + dy;
        const offset =
          (((drift + stagger) % WAVE_SPACING) + WAVE_SPACING) % WAVE_SPACING;
        for (let x = offset - WAVE_SPACING; x < W; x += WAVE_SPACING) {
          ctx.moveTo(x, y);
          ctx.lineTo(x + WAVE_DASH, y);
        }
      }
    }
    ctx.stroke();
    ctx.lineCap = "butt";
  }

  /** Big goal lily pad with a border; a small frog inside when taken. */
  function drawGoals() {
    GOAL_COLS.forEach((col, i) => {
      const cx = col * CELL + CELL / 2;
      const cy = ROW_GOALS * CELL + CELL / 2;
      glow(skin.goal);
      ctx.strokeStyle = skin.goal;
      ctx.lineWidth = 3;
      lilyPath(cx, cy, GOAL_RADIUS);
      ctx.stroke();
      noGlow();
      ctx.globalAlpha = GOAL_FILL_ALPHA;
      ctx.fillStyle = skin.goal;
      lilyPath(cx, cy, GOAL_RADIUS);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (goals[i]) drawFrogShape(cx, cy, 0.7, skin.goalFilled, "down", false);
    });
  }

  /** Lily pad: a circle with a thin slit from the edge to the center. */
  function lilyPath(cx: number, cy: number, r: number) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(
      cx,
      cy,
      r,
      LILY_NOTCH_ANGLE + LILY_NOTCH,
      LILY_NOTCH_ANGLE + Math.PI * 2 - LILY_NOTCH,
    );
    ctx.closePath();
  }

  /** Short veins from the center, in the color of the water or bank below. */
  function lilyVeins(cx: number, cy: number, r: number, color: string) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const a of LILY_VEINS) {
      ctx.moveTo(cx + Math.cos(a) * r * 0.2, cy + Math.sin(a) * r * 0.2);
      ctx.lineTo(cx + Math.cos(a) * r * 0.75, cy + Math.sin(a) * r * 0.75);
    }
    ctx.stroke();
  }

  function drawLanes() {
    for (const lane of lanes) {
      const y = lane.spec.row * CELL;
      for (const m of lane.movers) {
        const w = m.length * CELL;
        switch (lane.spec.kind) {
          case "car":
            drawVehicle(m.x, y, w, lane.spec.dir, skin.car, false);
            break;
          case "van":
            drawVehicle(m.x, y, w, lane.spec.dir, skin.van, true);
            break;
          case "truck":
            drawVehicle(m.x, y, w, lane.spec.dir, skin.truck, true);
            break;
          case "log":
            drawLog(m.x, y, w);
            break;
          case "lily":
            drawLilyChain(m.x, y, m.length, m.phaseMs ?? 0);
            break;
        }
      }
    }
  }

  /** Rounded body with two headlights at the front; vans and trucks add a cab line. */
  function drawVehicle(
    x: number,
    y: number,
    w: number,
    dir: 1 | -1,
    color: string,
    cab: boolean,
  ) {
    const left = x + 5;
    const width = w - 10;
    const top = y + 10;
    const height = CELL - 20;
    glow(color);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(left, top, width, height, 6);
    ctx.fill();
    noGlow();

    const front = dir > 0 ? left + width : left;
    const inward = dir > 0 ? -1 : 1;
    ctx.fillStyle = skin.background;
    for (const ly of [top + 7, top + height - 7]) {
      ctx.beginPath();
      ctx.arc(front + inward * 5, ly, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (cab) {
      ctx.strokeStyle = skin.background;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(front + inward * CAB_DEPTH, top + 3);
      ctx.lineTo(front + inward * CAB_DEPTH, top + height - 3);
      ctx.stroke();
    }
  }

  /** Rounded bar with grain lines (no glow). */
  function drawLog(x: number, y: number, w: number) {
    const left = x + 3;
    const width = w - 6;
    const top = y + 9;
    const height = CELL - 18;
    ctx.fillStyle = skin.log;
    ctx.beginPath();
    ctx.roundRect(left, top, width, height, height / 2);
    ctx.fill();
    ctx.strokeStyle = skin.river;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const [fy, fx0, fx1] of LOG_GRAIN) {
      ctx.moveTo(left + width * fx0, top + height * fy);
      ctx.lineTo(left + width * fx1, top + height * fy);
    }
    ctx.stroke();
  }

  /** Drifting lily pads: solid afloat, blinking in warning, faint outline when sunk. */
  function drawLilyChain(
    x: number,
    y: number,
    length: number,
    phaseMs: number,
  ) {
    const state = lilyState(phaseMs);
    const blinkOff =
      state === "warn" && Math.floor(animTime / LILY_BLINK_MS) % 2 === 1;
    for (let i = 0; i < length; i++) {
      const cx = x + i * CELL + CELL / 2;
      const cy = y + CELL / 2;
      if (state === "sunk") {
        ctx.strokeStyle = skin.laneMark;
        ctx.lineWidth = 1.5;
        lilyPath(cx, cy, LILY_RADIUS);
        ctx.stroke();
        continue;
      }
      ctx.globalAlpha = blinkOff ? LILY_BLINK_ALPHA : 1;
      ctx.fillStyle = skin.lily;
      lilyPath(cx, cy, LILY_RADIUS);
      ctx.fill();
      lilyVeins(cx, cy, LILY_RADIUS, skin.river);
      ctx.globalAlpha = 1;
    }
  }

  function drawFrog() {
    const t = frog.hopping ? Math.min(1, frog.hopMs / HOP_MS) : 0;
    const x = frog.fromX + (frog.toX - frog.fromX) * t;
    drawFrogShape(
      frog.hopping ? x : frog.x,
      frogCenterY(),
      1,
      skin.frog,
      frog.facing,
      frog.hopping,
    );
  }

  /** 34×30 rounded body, four legs (stretched mid-hop) and two eyes toward `facing`. */
  function drawFrogShape(
    cx: number,
    cy: number,
    scale: number,
    color: string,
    facing: Dir,
    stretched: boolean,
  ) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(FACING_ANGLE[facing]);
    ctx.scale(scale, scale);
    // Local coordinates: front is -y.
    const reach = stretched ? 6 : 0;
    ctx.fillStyle = color;
    for (const [lx, ly, dy] of FROG_LEGS) {
      ctx.beginPath();
      ctx.roundRect(lx - 4, ly + dy * reach - 4, 8, 8, 3);
      ctx.fill();
    }
    glow(color);
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    noGlow();
    for (const side of [-1, 1]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(side * 8, -11, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = skin.frogEye;
      ctx.beginPath();
      ctx.arc(side * 8, -12, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDeath() {
    const t = Math.min(1, deathMs / DEATH_MS);
    if (drowned) {
      drawSplash(t);
      return;
    }
    ctx.globalAlpha = 1 - t;
    ctx.strokeStyle = skin.splash;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(deathAt.x, deathAt.y, 10 + t * 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /** Two ripples spreading on the water plus droplets jumping out. */
  function drawSplash(t: number) {
    const { x, y } = deathAt;
    ctx.globalAlpha = 1 - t;
    ctx.strokeStyle = skin.lily;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, 8 + t * 30, 4 + t * 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = skin.wave;
    ctx.beginPath();
    ctx.ellipse(x, y, 4 + t * 18, 2 + t * 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = skin.lily;
    const lift = Math.sin(t * Math.PI) * 18;
    for (const a of SPLASH_DROPS) {
      ctx.beginPath();
      ctx.arc(
        x + Math.cos(a) * (6 + t * 22),
        y + Math.sin(a) * (4 + t * 6) - lift,
        2.5,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawTimer() {
    const left = timeTotal > 0 ? Math.max(0, timeLeft / timeTotal) : 0;
    ctx.fillStyle = timeLeft <= LOW_TIME_S * 1000 ? skin.timerLow : skin.timer;
    ctx.fillRect(0, H - TIMER_BAR_H, W * left, TIMER_BAR_H);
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
        clearPending();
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
  window.addEventListener("blur", clearPending);

  initGame();
  emitStats();
  rafId = requestAnimationFrame(loop);

  return {
    press,
    // Nothing is held in RANARIA (hops are impulses); release is a no-op.
    release() {},
    // Drops the queued hop, like losing focus.
    releaseAll: clearPending,
    setPaused(next: boolean) {
      if (destroyed || next === paused) return;
      paused = next;
      clearPending();
      // Drop the time spent paused so the first frame after resuming has dt = 0.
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
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("blur", clearPending);
    },
    setSkin(id: SkinId) {
      if (destroyed || !isSkinId(id)) return;
      skin = SKINS[id];
      needsDraw = true;
    },
  };
}
