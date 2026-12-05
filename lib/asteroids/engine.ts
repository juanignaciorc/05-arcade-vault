// Asteroids engine: game state, loop and input from references/started-games/02-asteroids/game.js,
// encapsulated so it can be mounted and destroyed by React.
//
// Differences with the original (SPEC 05):
// - No global state: everything lives inside createAsteroidsGame().
// - New "ready" phase: the field is drawn still until Space is pressed.
// - No HUD on the canvas except the triple-shot timer; no GAME OVER overlay; no restart with Space.
//   Score, lives and level are reported through callbacks to the React HUD.
// - Pause is controlled from outside (setPaused); P / Escape only request it (onPauseToggle).

import type { GameAction, GameInput } from "../input";
import { isSkinId, type SkinId } from "../skins";
import {
  H,
  POINTS,
  POWERUP_DROP_CHANCE,
  POWERUP_DURATION,
  W,
} from "./constants";
import {
  Asteroid,
  Bullet,
  Particle,
  PowerUp,
  Ship,
  dist,
  rand,
} from "./entities";
import { DEFAULT_SKIN, SKINS, type AsteroidsSkin } from "./skins";

export type AsteroidsPhase = "ready" | "playing" | "dead" | "gameover";

export interface AsteroidsStats {
  score: number;
  lives: number;
  level: number;
}

export interface AsteroidsCallbacks {
  onStats(stats: AsteroidsStats): void; // only when a value changes
  onStart(): void; // ready → playing (Space)
  onGameOver(finalScore: number): void; // out of lives
  onPauseToggle(): void; // P / Escape
}

export interface AsteroidsOptions extends AsteroidsCallbacks {
  skin?: SkinId; // initial palette; DEFAULT_SKIN when absent
}

export interface AsteroidsGame extends GameInput {
  setPaused(paused: boolean): void; // freezes update(); the last frame stays on screen
  reset(): void; // new match in the "ready" phase
  setSkin(id: SkinId): void; // swaps the palette without touching the match; invalid ids are ignored
  destroy(): void; // cancels rAF and removes every listener; idempotent
}

/** Keys whose default browser action (scrolling) is prevented. */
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
  ArrowUp: "thrust",
  Space: "fire",
};
const INITIAL_LIVES = 3;

function isEditable(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.isContentEditable
  );
}

export function createAsteroidsGame(
  canvas: HTMLCanvasElement,
  callbacks: AsteroidsOptions,
): AsteroidsGame {
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) throw new Error("Canvas 2D context is not available");
  const ctx: CanvasRenderingContext2D = maybeCtx;

  // ── Input ─────────────────────────────────────────────────────────────────
  // Held state and press edges, indexed by action (keyboard and touch pad share them).
  const keys: Partial<Record<GameAction, boolean>> = {};
  const justPressed: Partial<Record<GameAction, boolean>> = {};

  function pressed(action: GameAction) {
    const val = justPressed[action];
    justPressed[action] = false;
    return val;
  }

  function clearKeys() {
    for (const k of Object.keys(keys) as GameAction[]) keys[k] = false;
    for (const k of Object.keys(justPressed) as GameAction[])
      justPressed[k] = false;
  }

  /** Held actions: left/right/thrust while held; fire/start on the press edge. */
  function press(action: GameAction) {
    if (destroyed || paused || phase === "gameover") return;
    if (!keys[action]) justPressed[action] = true;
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
    // so Space still activates focused buttons (e.g. the game-over modal) and arrows scroll.
    if (paused || phase === "gameover") return;

    if (PREVENT_DEFAULT.has(e.code)) e.preventDefault();

    const action = KEY_ACTIONS[e.code];
    if (action) press(action);
  }

  function onKeyUp(e: KeyboardEvent) {
    const action = KEY_ACTIONS[e.code];
    if (action) release(action);
  }

  // ── State ─────────────────────────────────────────────────────────────────
  let ship = new Ship();
  let bullets: Bullet[] = [];
  let asteroids: Asteroid[] = [];
  let particles: Particle[] = [];
  let powerUps: PowerUp[] = [];
  let score = 0;
  let lives = INITIAL_LIVES;
  let level = 1;
  let phase: AsteroidsPhase = "ready";
  let deadTimer = 0;
  let powerUpSpawned = false;
  let killsSinceSpawn = 0;
  let gameOverSent = false;

  let skin: AsteroidsSkin =
    SKINS[isSkinId(callbacks.skin) ? callbacks.skin : DEFAULT_SKIN];
  let paused = false;
  let destroyed = false;
  let needsDraw = true;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let lastStats: AsteroidsStats | null = null;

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

  function spawnAsteroids(count: number) {
    const SAFE_DIST = 130;
    for (let i = 0; i < count; i++) {
      let x: number, y: number;
      do {
        x = rand(0, W);
        y = rand(0, H);
      } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
      asteroids.push(new Asteroid(x, y, 3));
    }
  }

  function initGame() {
    ship = new Ship();
    bullets = [];
    asteroids = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
    score = 0;
    lives = INITIAL_LIVES;
    level = 1;
    phase = "ready";
    gameOverSent = false;
    spawnAsteroids(4);
  }

  function nextLevel() {
    level++;
    bullets = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
    ship.reset();
    spawnAsteroids(3 + level);
  }

  function explode(x: number, y: number, count = 8) {
    for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
  }

  function killShip() {
    explode(ship.x, ship.y, 14);
    ship.dead = true;
    lives--;
    if (lives <= 0) {
      phase = "gameover";
    } else {
      phase = "dead";
      deadTimer = 2;
    }
  }

  function updateParticles(dt: number) {
    particles.forEach((p) => p.update(dt));
    particles = particles.filter((p) => !p.dead);
  }

  // ── Update ────────────────────────────────────────────────────────────────
  function update(dt: number) {
    if (phase === "ready") {
      // "start" or Space's action ("fire") starts the match; both edges are consumed.
      const start = pressed("start");
      const fire = pressed("fire");
      if (start || fire) {
        phase = "playing";
        callbacks.onStart();
      }
      return;
    }

    if (phase === "gameover") {
      updateParticles(dt);
      return;
    }

    if (phase === "dead") {
      deadTimer -= dt;
      updateParticles(dt);
      asteroids.forEach((a) => a.update(dt));
      if (deadTimer <= 0) {
        phase = "playing";
        ship.reset();
      }
      return;
    }

    // Shoot
    if (pressed("fire")) bullets.push(...ship.tryShoot());

    ship.update(dt, keys);
    bullets.forEach((b) => b.update(dt));
    asteroids.forEach((a) => a.update(dt));
    particles.forEach((p) => p.update(dt));
    powerUps.forEach((p) => p.update(dt));

    bullets = bullets.filter((b) => !b.dead);
    particles = particles.filter((p) => !p.dead);
    powerUps = powerUps.filter((p) => !p.dead);

    for (const p of powerUps) {
      if (!p.dead && dist(ship, p) < ship.radius + p.radius) {
        p.dead = true;
        ship.tripleShot = POWERUP_DURATION;
      }
    }

    // Bullet vs asteroid
    const newAsteroids: Asteroid[] = [];
    for (const b of bullets) {
      for (const a of asteroids) {
        if (!a.dead && !b.dead && dist(b, a) < a.radius) {
          b.dead = true;
          a.dead = true;
          score += POINTS[a.size];
          explode(a.x, a.y, a.size * 5);
          newAsteroids.push(...a.split());
          if (!powerUpSpawned) {
            killsSinceSpawn++;
            const guaranteed = killsSinceSpawn >= 5;
            if (guaranteed || Math.random() < POWERUP_DROP_CHANCE) {
              powerUps.push(new PowerUp(a.x, a.y));
              powerUpSpawned = true;
            }
          }
        }
      }
    }
    asteroids = asteroids.filter((a) => !a.dead).concat(newAsteroids);
    bullets = bullets.filter((b) => !b.dead);

    // Ship vs asteroid
    if (ship.invincible <= 0) {
      for (const a of asteroids) {
        if (dist(ship, a) < ship.radius + a.radius * 0.82) {
          killShip();
          break;
        }
      }
    }

    // Level cleared
    if (asteroids.length === 0) nextLevel();
  }

  // ── Draw ──────────────────────────────────────────────────────────────────
  function drawPowerUpTimer() {
    if (ship.tripleShot <= 0) return;
    ctx.fillStyle = skin.powerUp;
    ctx.font = "15px monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(`3x  ${ship.tripleShot.toFixed(1)}s`, 14, 26);
  }

  function draw() {
    // Logical 800×600 coordinates, whatever the backing-store size is.
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.shadowBlur = 0;
    ctx.fillStyle = skin.background;
    ctx.fillRect(0, 0, W, H);

    particles.forEach((p) => p.draw(ctx, skin));
    asteroids.forEach((a) => a.draw(ctx, skin));
    if (phase === "ready") return; // still field only, before the match starts

    powerUps.forEach((p) => p.draw(ctx, skin));
    bullets.forEach((b) => b.draw(ctx, skin));
    ship.draw(ctx, skin);
    drawPowerUpTimer();
  }

  // ── Loop ──────────────────────────────────────────────────────────────────
  function loop(ts: number) {
    if (destroyed) return;
    if (!paused) {
      const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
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
    },
  };
}
