// TETRIS engine: game state, loop and input from references/started-games/03-tetris/game.js,
// encapsulated so it can be mounted and destroyed by React.
//
// Differences with the original (SPEC 07):
// - No global state: everything lives inside createTetrisGame().
// - New "ready" phase: empty board and the next piece until Space is pressed (no hard drop then).
// - No DOM HUD, no PAUSE / GAME OVER overlay, no restart button, no theme toggle.
//   Score and level go to the React HUD through callbacks; the canvas only draws the board and the
//   SIGUIENTE / LÍNEAS panel.
// - Pause is controlled from outside (setPaused); P / Escape only request it (onPauseToggle).
// - dt is capped at MAX_DT per frame and the score saturates at MAX_SCORE. No other rule changes.

import {
  BOARD_X,
  BOARD_Y,
  CELL,
  COLS,
  H,
  KICKS,
  LINE_SCORES,
  MAX_DT,
  MAX_SCORE,
  ROWS,
  W,
} from "./constants";
import {
  type Board,
  type Piece,
  clearLines,
  collide,
  createBoard,
  ghostY,
  merge,
  randomPiece,
  rotateCW,
} from "./board";
import type { GameAction, GameInput } from "@/lib/input";
import { isSkinId, type SkinId } from "../skins";
import { DEFAULT_SKIN, SKINS, type TetrisSkin } from "./skins";

export type TetrisPhase = "ready" | "playing" | "gameover";

export interface TetrisStats {
  score: number;
  level: number;
}

export interface TetrisCallbacks {
  onStats(stats: TetrisStats): void; // only when a value changes
  onStart(): void; // ready → playing (Space)
  onGameOver(finalScore: number): void; // once
  onPauseToggle(): void; // P / Escape
  skin?: SkinId; // initial palette; DEFAULT_SKIN when absent
}

export interface TetrisGame extends GameInput {
  setPaused(paused: boolean): void; // freezes falling and input; the last frame stays on screen
  reset(): void; // new match in the "ready" phase
  destroy(): void; // cancels rAF and removes every listener; idempotent
  setSkin(id: SkinId): void; // swaps the palette without touching the match; invalid ids are ignored
}

/** Keys whose default browser action (scrolling) is prevented while playing. */
const PREVENT_DEFAULT = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Space",
]);
const PAUSE_KEYS = new Set(["KeyP", "Escape"]);
/** Keyboard → action (SPEC 11). Touch buttons call press/release with the same actions. */
const KEY_ACTIONS: Record<string, GameAction> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowDown: "down",
  ArrowUp: "rotate",
  KeyX: "rotate",
  Space: "drop",
};

// Right-hand panel (inside the canvas), centered in the space right of the board.
const BOARD_RIGHT = BOARD_X + COLS * CELL; // 540
const PANEL_CX = BOARD_RIGHT + (W - BOARD_RIGHT) / 2; // 670
const PREVIEW_SIZE = 4 * CELL; // 4×4 cells
const PREVIEW_X = PANEL_CX - PREVIEW_SIZE / 2;
const PREVIEW_Y = 76;

function isEditable(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.isContentEditable
  );
}

const dropIntervalFor = (level: number) =>
  Math.max(100, 1000 - (level - 1) * 90);

export function createTetrisGame(
  canvas: HTMLCanvasElement,
  callbacks: TetrisCallbacks,
): TetrisGame {
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) throw new Error("Canvas 2D context is not available");
  const ctx: CanvasRenderingContext2D = maybeCtx;

  // ── State ─────────────────────────────────────────────────────────────────
  let board: Board = createBoard();
  let current: Piece | null = null; // null in "ready": the first piece spawns on start
  let next: Piece = randomPiece();
  let score = 0;
  let lines = 0;
  let level = 1;
  let dropInterval = dropIntervalFor(1);
  let dropAccum = 0;
  let phase: TetrisPhase = "ready";

  let skin: TetrisSkin =
    SKINS[isSkinId(callbacks.skin) ? callbacks.skin : DEFAULT_SKIN];

  let paused = false;
  let destroyed = false;
  let needsDraw = true;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let lastStats: TetrisStats | null = null;

  function emitStats() {
    if (lastStats && lastStats.score === score && lastStats.level === level)
      return;
    lastStats = { score, level };
    callbacks.onStats(lastStats);
  }

  function addScore(n: number) {
    score = Math.min(MAX_SCORE, score + n);
  }

  function initGame() {
    board = createBoard();
    current = null;
    next = randomPiece();
    score = 0;
    lines = 0;
    level = 1;
    dropInterval = dropIntervalFor(1);
    dropAccum = 0;
    phase = "ready";
  }

  // ── Rules (game.js) ───────────────────────────────────────────────────────
  function spawn() {
    current = next;
    next = randomPiece();
    if (collide(board, current.shape, current.x, current.y)) endGame();
  }

  function endGame() {
    phase = "gameover";
    emitStats();
    callbacks.onGameOver(score);
  }

  function lockPiece(piece: Piece) {
    merge(board, piece);
    const cleared = clearLines(board);
    if (cleared) {
      lines += cleared;
      addScore((LINE_SCORES[cleared] ?? 0) * level);
      level = Math.floor(lines / 10) + 1;
      dropInterval = dropIntervalFor(level);
    }
    spawn();
  }

  function tryRotate(piece: Piece) {
    const rotated = rotateCW(piece.shape);
    for (const kick of KICKS) {
      if (!collide(board, rotated, piece.x + kick, piece.y)) {
        piece.shape = rotated;
        piece.x += kick;
        return;
      }
    }
  }

  function softDrop(piece: Piece) {
    if (!collide(board, piece.shape, piece.x, piece.y + 1)) {
      piece.y++;
      addScore(1);
    } else {
      lockPiece(piece);
    }
  }

  function hardDrop(piece: Piece) {
    const gy = ghostY(board, piece);
    addScore((gy - piece.y) * 2);
    piece.y = gy;
    lockPiece(piece);
  }

  function update(dt: number) {
    if (!current) return;
    dropAccum += dt;
    if (dropAccum >= dropInterval) {
      dropAccum = 0;
      if (!collide(board, current.shape, current.x, current.y + 1)) {
        current.y++;
      } else {
        lockPiece(current);
      }
      needsDraw = true;
    }
  }

  // ── Input ─────────────────────────────────────────────────────────────────
  // Every action is an impulse: each press moves/rotates once. Held keys repeat through the system
  // key repeat (like the original); held touch buttons repeat from the pad.
  function press(action: GameAction) {
    if (destroyed || paused || phase === "gameover") return;

    if (phase === "ready") {
      // "start" or Space's action only starts the match; it does not hard-drop.
      if (action === "start" || action === "drop") {
        phase = "playing";
        lastTime = null;
        dropAccum = 0;
        spawn();
        callbacks.onStart();
        needsDraw = true;
      }
      return;
    }

    const piece = current;
    if (!piece) return;
    switch (action) {
      case "left":
        if (!collide(board, piece.shape, piece.x - 1, piece.y)) piece.x--;
        break;
      case "right":
        if (!collide(board, piece.shape, piece.x + 1, piece.y)) piece.x++;
        break;
      case "down":
        softDrop(piece);
        break;
      case "rotate":
        tryRotate(piece);
        break;
      case "drop":
        hardDrop(piece);
        break;
      default:
        return;
    }
    emitStats();
    needsDraw = true;
  }

  function onKeyDown(e: KeyboardEvent) {
    if (isEditable(e.target)) return;
    // Leave browser shortcuts (Ctrl+P, Alt+←, …) alone.
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (PAUSE_KEYS.has(e.code)) {
      if (!e.repeat) callbacks.onPauseToggle();
      return;
    }
    // While paused or after game over, keys do nothing and keep their default action,
    // so Space still activates focused buttons (e.g. the game-over modal).
    if (paused || phase === "gameover") return;

    if (PREVENT_DEFAULT.has(e.code)) e.preventDefault();

    const action = KEY_ACTIONS[e.code];
    if (!action) return;
    // Holding Space must not start the match from the key repeat.
    if (phase === "ready" && e.repeat) return;
    press(action);
  }

  // ── Draw ──────────────────────────────────────────────────────────────────
  function drawBlock(
    px: number,
    py: number,
    size: number,
    type: number,
    ghost = false,
  ) {
    const color = skin.pieces[type];
    if (!color) return;
    ctx.globalAlpha = ghost ? skin.ghostAlpha : 1;
    ctx.fillStyle = color;
    if (!ghost) {
      ctx.shadowColor = color;
      ctx.shadowBlur = skin.glow ?? 0;
    }
    ctx.fillRect(px + 1, py + 1, size - 2, size - 2);
    ctx.shadowBlur = 0;
    // Top highlight, as in the original.
    ctx.fillStyle = skin.highlight;
    ctx.fillRect(px + 1, py + 1, size - 2, 4);
    ctx.globalAlpha = 1;
  }

  function drawCell(col: number, row: number, type: number, ghost = false) {
    drawBlock(BOARD_X + col * CELL, BOARD_Y + row * CELL, CELL, type, ghost);
  }

  function drawPiece(piece: Piece, y: number, ghost = false) {
    for (let r = 0; r < piece.shape.length; r++)
      for (let c = 0; c < piece.shape[r].length; c++)
        if (piece.shape[r][c])
          drawCell(piece.x + c, y + r, piece.shape[r][c], ghost);
  }

  function drawGrid() {
    ctx.strokeStyle = skin.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      ctx.moveTo(BOARD_X + c * CELL + 0.5, BOARD_Y);
      ctx.lineTo(BOARD_X + c * CELL + 0.5, BOARD_Y + ROWS * CELL);
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.moveTo(BOARD_X, BOARD_Y + r * CELL + 0.5);
      ctx.lineTo(BOARD_X + COLS * CELL, BOARD_Y + r * CELL + 0.5);
    }
    ctx.stroke();

    ctx.strokeStyle = skin.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(BOARD_X - 1, BOARD_Y - 1, COLS * CELL + 2, ROWS * CELL + 2);
  }

  function drawPanel() {
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";

    ctx.fillStyle = skin.label;
    ctx.font = "14px monospace";
    ctx.fillText("SIGUIENTE", PANEL_CX, PREVIEW_Y - 16);

    ctx.strokeStyle = skin.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(
      PREVIEW_X - 0.5,
      PREVIEW_Y - 0.5,
      PREVIEW_SIZE + 1,
      PREVIEW_SIZE + 1,
    );

    // Centered in the 4×4 preview, as drawNext() in the original.
    const shape = next.shape;
    const offX = Math.floor((4 - shape[0].length) / 2);
    const offY = Math.floor((4 - shape.length) / 2);
    for (let r = 0; r < shape.length; r++)
      for (let c = 0; c < shape[r].length; c++)
        if (shape[r][c])
          drawBlock(
            PREVIEW_X + (offX + c) * CELL,
            PREVIEW_Y + (offY + r) * CELL,
            CELL,
            shape[r][c],
          );

    const linesY = PREVIEW_Y + PREVIEW_SIZE + 56;
    ctx.fillStyle = skin.label;
    ctx.font = "14px monospace";
    ctx.fillText("LÍNEAS", PANEL_CX, linesY);
    ctx.fillStyle = skin.value;
    ctx.font = "28px monospace";
    ctx.fillText(String(lines), PANEL_CX, linesY + 38);
  }

  function draw() {
    // Logical 800×600 coordinates, whatever the backing-store size is.
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.fillStyle = skin.background;
    ctx.fillRect(0, 0, W, H);

    drawGrid();
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++)
        if (board[r][c]) drawCell(c, r, board[r][c]);

    if (current) {
      // No ghost on the final frame: the piece that did not fit is drawn where it spawned.
      if (phase === "playing") drawPiece(current, ghostY(board, current), true);
      drawPiece(current, current.y);
    }

    drawPanel();
  }

  // ── Loop ──────────────────────────────────────────────────────────────────
  function loop(ts: number) {
    if (destroyed) return;
    if (!paused && phase === "playing") {
      const dt = lastTime === null ? 0 : Math.min(ts - lastTime, MAX_DT);
      lastTime = ts;
      update(dt);
      emitStats();
    } else {
      lastTime = null;
    }
    if (needsDraw) {
      draw();
      needsDraw = false;
    }
    rafId = requestAnimationFrame(loop);
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────
  window.addEventListener("keydown", onKeyDown);

  initGame();
  emitStats();
  rafId = requestAnimationFrame(loop);

  return {
    press,
    // Nothing is held in TETRIS (actions are impulses): release and releaseAll are no-ops.
    release() {},
    releaseAll() {},
    setPaused(nextPaused: boolean) {
      if (destroyed || nextPaused === paused) return;
      paused = nextPaused;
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
    },
  };
}
