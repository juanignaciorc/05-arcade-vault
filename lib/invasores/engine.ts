// INVASORES engine (SPEC 14): a fixed shooter whose formation descends continuously.
// Every hit pushes the formation up, and the height of its front multiplies the score (×4…×1).
//
// - No global state: everything lives inside createInvasoresGame().
// - "ready" phase: the field and wave 1 are drawn still until Space / "start".
// - The canvas draws no score, lives, level, PAUSE or GAME OVER: the React HUD does.
// - Pause is controlled from outside (setPaused); P / Escape only request it (onPauseToggle).
// - Every color comes from the active skin (lib/invasores/skins.ts).

import type { GameAction, GameInput } from "../input";
import { isSkinId, type SkinId } from "../skins";
import {
  BLINK_MS,
  CANNON,
  CANNON_HITBOX,
  DANGER_PULSE_MS,
  DANGER_Y,
  EMITTER_BLINK_MS,
  EMITTER_WARN_MS,
  ENEMY_KINDS,
  ENEMY_SHOT,
  EXPLOSION_MS,
  EXPLOSION_PARTICLES,
  EXTRA_LIFE_EVERY,
  FORMATION,
  H,
  HIT_FLASH_MS,
  INVASION_Y,
  INVULN_MS,
  MAX_DT_MS,
  MAX_LIVES,
  MAX_SCORE,
  PARTICLE_SIZE,
  PARTICLE_SPEED,
  PHYSICS_STEP_MS,
  PUSH_HIT,
  PUSH_KILL,
  PUSH_MARK_MS,
  SHOT,
  SPAWN_FADE_MS,
  STAR_COUNT,
  START_LIVES,
  SURFACE_Y,
  W,
  WAVE_GAP_MS,
  ZONES,
} from "./constants";
import {
  buildFormation,
  containmentBonus,
  descentSpeed,
  enemyRect,
  enemyShotSpeed,
  fireIntervalMs,
  frontY,
  overlaps,
  pickShooter,
  swayOffset,
  zoneMult,
  type Enemy,
  type Formation,
  type Particle,
  type Rect,
  type Shot,
} from "./entities";
import { DEFAULT_SKIN, SKINS, type InvasoresSkin } from "./skins";

export type InvasoresPhase = "ready" | "playing" | "gameover";

export interface InvasoresStats {
  score: number;
  lives: number;
  level: number;
}

export interface InvasoresCallbacks {
  onStats(stats: InvasoresStats): void; // only when a value changes
  onStart(): void; // ready → playing (Space or "start")
  onGameOver(finalScore: number): void; // once
  onPauseToggle(): void; // P / Escape
  skin?: SkinId; // initial palette; DEFAULT_SKIN when absent or invalid
}

export interface InvasoresGame extends GameInput {
  setPaused(paused: boolean): void; // freezes update() and input; the last frame stays drawn
  reset(): void; // new match in the "ready" phase
  setSkin(id: SkinId): void; // swaps the palette without touching the match; invalid ids are ignored
  destroy(): void; // cancels rAF and removes every listener; idempotent
}

/** Keys whose default browser action (scrolling) is prevented. */
const PREVENT_DEFAULT = new Set(["ArrowLeft", "ArrowRight", "Space"]);
const PAUSE_KEYS = new Set(["KeyP", "Escape"]);
/** Keyboard → action (SPEC 11). Touch buttons call press/release with the same actions. */
const KEY_ACTIONS: Record<string, GameAction> = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  Space: "fire",
};

const CANNON_TOP = CANNON.bottom - CANNON.h;
const CANNON_BASE_H = 14;
const BARREL = { w: 8, h: 10 } as const;
const ZONE_LINES = [240, 340, 440] as const;
const ZONE_LABEL_X = 790;

interface Star {
  x: number;
  y: number;
  size: number;
}

interface PushMark {
  x: number;
  y: number;
  elapsed: number;
}

function isEditable(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.isContentEditable
  );
}

function makeStars(): Star[] {
  const stars: Star[] = [];
  for (let i = 0; i < STAR_COUNT; i++) {
    stars.push({
      x: Math.random() * W,
      y: Math.random() * SURFACE_Y,
      size: Math.random() < 0.5 ? 1 : 2,
    });
  }
  return stars;
}

export function createInvasoresGame(
  canvas: HTMLCanvasElement,
  callbacks: InvasoresCallbacks,
): InvasoresGame {
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) throw new Error("Canvas 2D context is not available");
  const ctx: CanvasRenderingContext2D = maybeCtx;

  // ── State ─────────────────────────────────────────────────────────────────
  let phase: InvasoresPhase = "ready";
  let formation: Formation = buildFormation(1);
  let cannonX: number = CANNON.startX;
  let shots: Shot[] = [];
  let enemyShots: Shot[] = [];
  let particles: Particle[] = [];
  let pushMarks: PushMark[] = [];
  let stars: Star[] = makeStars();
  let score = 0;
  let lives = START_LIVES;
  let nextExtraLife = EXTRA_LIFE_EVERY;
  let cooldownMs = 0;
  let fireTimerMs = fireIntervalMs(1);
  /** ms since the wave was cleared; null while enemies are alive. */
  let waveGapMs: number | null = null;
  let invulnMs = 0;
  let hitFlashMs = 0;
  /** Game-time clock for blinking and pulses (frozen by pause). */
  let clockMs = 0;
  let gameOverSent = false;

  let skin: InvasoresSkin =
    SKINS[isSkinId(callbacks.skin) ? callbacks.skin : DEFAULT_SKIN];
  let paused = false;
  let destroyed = false;
  let needsDraw = true;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let lastStats: InvasoresStats | null = null;

  // ── Input ─────────────────────────────────────────────────────────────────
  // Held actions (keyboard and touch pad share them).
  const keys: Partial<Record<GameAction, boolean>> = {};
  let startRequested = false;
  /** The press that starts the match must not fire: fire needs a fresh press. */
  let fireArmed = false;

  function clearKeys() {
    for (const k of Object.keys(keys) as GameAction[]) keys[k] = false;
    startRequested = false;
    // Nothing is held any more, so the next press of fire is a fresh one.
    fireArmed = phase === "playing";
  }

  function press(action: GameAction) {
    if (destroyed || paused || phase === "gameover") return;
    if (phase === "ready" && (action === "fire" || action === "start"))
      startRequested = true;
    keys[action] = true;
  }

  function release(action: GameAction) {
    keys[action] = false;
    if (action === "fire" && phase === "playing") fireArmed = true;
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
    const level = formation.wave;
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
    while (score >= nextExtraLife) {
      if (lives < MAX_LIVES) lives++;
      nextExtraLife += EXTRA_LIFE_EVERY;
    }
  }

  function initGame() {
    phase = "ready";
    formation = buildFormation(1);
    cannonX = CANNON.startX;
    shots = [];
    enemyShots = [];
    particles = [];
    pushMarks = [];
    stars = makeStars();
    score = 0;
    lives = START_LIVES;
    nextExtraLife = EXTRA_LIFE_EVERY;
    cooldownMs = 0;
    fireTimerMs = fireIntervalMs(1);
    waveGapMs = null;
    invulnMs = 0;
    hitFlashMs = 0;
    clockMs = 0;
    gameOverSent = false;
    fireArmed = false;
    startRequested = false;
  }

  function startMatch() {
    phase = "playing";
    // Started from the pad's "start" with fire not held → the next fire press is fresh.
    fireArmed = !keys.fire;
    callbacks.onStart();
  }

  function cannonHitbox(): Rect {
    return {
      x: cannonX - CANNON_HITBOX.w / 2,
      y: CANNON.bottom - CANNON_HITBOX.h,
      w: CANNON_HITBOX.w,
      h: CANNON_HITBOX.h,
    };
  }

  function explode(rect: Rect, color: Enemy["kind"]) {
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    for (let i = 0; i < EXPLOSION_PARTICLES; i++) {
      const a = (i / EXPLOSION_PARTICLES) * Math.PI * 2 + Math.random() * 0.6;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * PARTICLE_SPEED,
        vy: Math.sin(a) * PARTICLE_SPEED,
        color,
        elapsed: 0,
      });
    }
  }

  function hitEnemy(e: Enemy, rect: Rect) {
    // The zone is evaluated with the current front, before the push.
    const front = frontY(formation) ?? rect.y + rect.h;
    const mult = zoneMult(front);
    e.hp--;
    if (e.hp > 0) {
      formation.originY = Math.max(
        FORMATION.minY,
        formation.originY - PUSH_HIT,
      );
      return;
    }
    e.alive = false;
    e.warnMs = 0;
    const wave = formation.wave;
    addScore(ENEMY_KINDS[e.kind].points * mult * wave);
    formation.originY = Math.max(FORMATION.minY, formation.originY - PUSH_KILL);
    explode(rect, e.kind);
    pushMarks.push({
      x: FORMATION.centerX + swayOffset(formation),
      y: formation.originY - 14,
      elapsed: 0,
    });
    if (frontY(formation) === null) {
      // Last enemy of the wave: containment bonus from its bottom edge.
      addScore(containmentBonus(rect.y + rect.h, wave));
      waveGapMs = 0;
    }
  }

  function hitCannon() {
    lives--;
    hitFlashMs = HIT_FLASH_MS;
    if (lives <= 0) {
      lives = 0;
      phase = "gameover";
      return;
    }
    enemyShots = [];
    invulnMs = INVULN_MS;
  }

  function fireFrom(e: Enemy) {
    const r = enemyRect(formation, e);
    enemyShots.push({
      x: r.x + r.w / 2,
      y: r.y + r.h,
      vy: enemyShotSpeed(formation.wave),
    });
  }

  // ── Update ────────────────────────────────────────────────────────────────
  function physicsStep(stepMs: number) {
    const s = stepMs / 1000;
    const canHit = formation.fadeMs <= 0;
    const sway = swayOffset(formation);

    // Own shots: move, leave at the top, hit the lowest-row enemy they touch.
    for (const shot of shots) shot.y += shot.vy * s;
    shots = shots.filter((shot) => shot.y + SHOT.h > 0);
    if (canHit) {
      shots = shots.filter((shot) => {
        const box: Rect = {
          x: shot.x - SHOT.w / 2,
          y: shot.y,
          w: SHOT.w,
          h: SHOT.h,
        };
        let target: Enemy | null = null;
        let targetRect: Rect | null = null;
        for (const e of formation.enemies) {
          if (!e.alive) continue;
          const r = enemyRect(formation, e, sway);
          if (overlaps(box, r) && (!target || e.row > target.row)) {
            target = e;
            targetRect = r;
          }
        }
        if (target && targetRect) {
          hitEnemy(target, targetRect);
          return false;
        }
        return true;
      });
    }

    // Enemy shots: move down, leave at the bottom, hit the cannon unless invulnerable.
    for (const shot of enemyShots) shot.y += shot.vy * s;
    enemyShots = enemyShots.filter((shot) => shot.y < H);
    if (invulnMs <= 0) {
      const hitbox = cannonHitbox();
      for (const shot of enemyShots) {
        const box: Rect = {
          x: shot.x - ENEMY_SHOT.w / 2,
          y: shot.y,
          w: ENEMY_SHOT.w,
          h: ENEMY_SHOT.h,
        };
        if (overlaps(box, hitbox)) {
          hitCannon();
          break;
        }
      }
    }
  }

  function update(dt: number) {
    if (phase === "ready") {
      if (startRequested) {
        startRequested = false;
        startMatch();
      }
      return;
    }
    if (phase === "gameover") return;

    clockMs += dt;

    // 1. Cannon.
    const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    cannonX = Math.min(
      CANNON.maxX,
      Math.max(CANNON.minX, cannonX + (dir * CANNON.speed * dt) / 1000),
    );

    // 2. Own fire: held, armed, cooled down, at most 2 on screen.
    cooldownMs = Math.max(0, cooldownMs - dt);
    if (keys.fire && fireArmed && cooldownMs === 0 && shots.length < SHOT.max) {
      shots.push({ x: cannonX, y: CANNON_TOP - SHOT.h, vy: -SHOT.speed });
      cooldownMs = SHOT.cooldownMs;
    }

    // 3. Formation: materialize, then descend and sway.
    const alive = waveGapMs === null;
    if (alive) {
      if (formation.fadeMs > 0) {
        formation.fadeMs = Math.max(0, formation.fadeMs - dt);
      } else {
        formation.swayT += dt;
        formation.originY += (descentSpeed(formation.wave) * dt) / 1000;
      }
    }

    // 4. Shots in sub-steps of at most 4 ms, so they never tunnel through an enemy.
    const steps = Math.max(1, Math.ceil(dt / PHYSICS_STEP_MS));
    for (let i = 0; i < steps; i++) {
      physicsStep(dt / steps);
      if (phase !== "playing") return;
    }

    // 5. Enemy fire (not while materializing) and emitter warnings.
    if (waveGapMs === null && formation.fadeMs <= 0) {
      for (const e of formation.enemies) {
        if (!e.alive || e.warnMs <= 0) continue;
        e.warnMs -= dt;
        if (e.warnMs <= 0) {
          e.warnMs = 0;
          fireFrom(e);
        }
      }
      fireTimerMs -= dt;
      if (fireTimerMs <= 0) {
        fireTimerMs += fireIntervalMs(formation.wave);
        const shooter = pickShooter(formation.enemies, Math.random);
        if (shooter) {
          if (shooter.kind === "emitter") {
            if (shooter.warnMs <= 0) shooter.warnMs = EMITTER_WARN_MS;
          } else {
            fireFrom(shooter);
          }
        }
      }
    }

    // 6. Invasion.
    const front = frontY(formation);
    if (front !== null && front >= INVASION_Y) {
      phase = "gameover";
      return;
    }

    // 7. Wave cleared → pause, then the next wave.
    if (waveGapMs !== null) {
      waveGapMs += dt;
      if (waveGapMs >= WAVE_GAP_MS) {
        formation = buildFormation(formation.wave + 1);
        fireTimerMs = fireIntervalMs(formation.wave);
        waveGapMs = null;
      }
    }

    // 8. Timers and effects.
    invulnMs = Math.max(0, invulnMs - dt);
    hitFlashMs = Math.max(0, hitFlashMs - dt);
    for (const m of pushMarks) m.elapsed += dt;
    pushMarks = pushMarks.filter((m) => m.elapsed < PUSH_MARK_MS);
    for (const p of particles) {
      p.elapsed += dt;
      p.x += (p.vx * dt) / 1000;
      p.y += (p.vy * dt) / 1000;
    }
    particles = particles.filter((p) => p.elapsed < EXPLOSION_MS);
  }

  // ── Draw ──────────────────────────────────────────────────────────────────
  function glow(color: string, blur: number) {
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
  }

  function noGlow() {
    ctx.shadowBlur = 0;
  }

  function drawField(front: number | null) {
    ctx.fillStyle = skin.star;
    for (const s of stars) ctx.fillRect(s.x, s.y, s.size, s.size);

    // Zone lines.
    ctx.strokeStyle = skin.line;
    ctx.lineWidth = 1;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    for (const y of ZONE_LINES) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(W, y + 0.5);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Zone labels, centered in their band; the front's band is highlighted.
    const active = front === null ? 0 : zoneMult(front);
    ctx.font = "14px monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    let top = 0;
    for (const z of ZONES) {
      const bottom = Number.isFinite(z.maxY) ? z.maxY : SURFACE_Y;
      ctx.fillStyle = z.mult === active ? skin.zoneLabelActive : skin.zoneLabel;
      ctx.fillText(`×${z.mult}`, ZONE_LABEL_X, (top + bottom) / 2);
      top = bottom;
    }

    // Surface: pulses between line and danger once the front is low.
    const danger =
      front !== null &&
      front >= DANGER_Y &&
      clockMs % DANGER_PULSE_MS < DANGER_PULSE_MS / 2;
    ctx.fillStyle = danger ? skin.danger : skin.line;
    ctx.fillRect(0, SURFACE_Y - 1, W, 2);
  }

  function drawDrone(r: Rect) {
    const { x, y, w, h } = r;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.25, y);
    ctx.lineTo(x + w * 0.75, y);
    ctx.lineTo(x + w, y + h / 2);
    ctx.lineTo(x + w * 0.75, y + h);
    ctx.lineTo(x + w * 0.25, y + h);
    ctx.lineTo(x, y + h / 2);
    ctx.closePath();
    fillAndStroke(skin.drone);
    ctx.fillStyle = skin.droneVisor;
    ctx.fillRect(x + w / 2 - 6, y + h / 2 - 1.5, 12, 3);
  }

  function rhombus(cx: number, cy: number, w: number, h: number) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - h / 2);
    ctx.lineTo(cx + w / 2, cy);
    ctx.lineTo(cx, cy + h / 2);
    ctx.lineTo(cx - w / 2, cy);
    ctx.closePath();
  }

  function drawShield(r: Rect, e: Enemy) {
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const damaged = e.hp < ENEMY_KINDS.shield.hp;
    rhombus(cx, cy, r.w, r.h);
    if (damaged) ctx.setLineDash([4, 3]);
    fillAndStroke(skin.shield);
    ctx.setLineDash([]);
    if (!damaged) {
      rhombus(cx, cy, 16, 14);
      ctx.fillStyle = skin.shield;
      ctx.fill();
    }
  }

  function drawEmitter(r: Rect, e: Enemy) {
    const cx = r.x + r.w / 2;
    ctx.beginPath();
    ctx.moveTo(r.x, r.y);
    ctx.lineTo(r.x + r.w, r.y);
    ctx.lineTo(cx, r.y + r.h);
    ctx.closePath();
    fillAndStroke(skin.emitter);
    const warning = e.warnMs > 0;
    const visible =
      !warning || Math.floor(e.warnMs / EMITTER_BLINK_MS) % 2 === 0;
    if (!visible) return;
    ctx.fillStyle = skin.emitterCore;
    ctx.beginPath();
    ctx.arc(cx, r.y + r.h * 0.38, warning ? 6 : 3, 0, Math.PI * 2);
    ctx.fill();
  }

  /** 25 % fill without glow, 2 px contour with glow. */
  function fillAndStroke(color: string) {
    const alpha = ctx.globalAlpha;
    noGlow();
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha * 0.25;
    ctx.fill();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    glow(color, skin.glow ?? 0);
    ctx.stroke();
    noGlow();
  }

  function drawFormation() {
    if (waveGapMs !== null) return;
    // Materialization: alpha 0 → 1 over 600 ms (wave 1 is fully drawn on the start screen).
    const fade = phase === "ready" ? 1 : 1 - formation.fadeMs / SPAWN_FADE_MS;
    ctx.globalAlpha = Math.max(0, Math.min(1, fade));
    const sway = swayOffset(formation);
    for (const e of formation.enemies) {
      if (!e.alive) continue;
      const r = enemyRect(formation, e, sway);
      if (e.kind === "drone") drawDrone(r);
      else if (e.kind === "shield") drawShield(r, e);
      else drawEmitter(r, e);
    }
    ctx.globalAlpha = 1;
  }

  function drawPushMarks() {
    ctx.strokeStyle = skin.pushMark;
    ctx.lineWidth = 2;
    for (const m of pushMarks) {
      ctx.beginPath();
      ctx.moveTo(m.x - 5, m.y + 5);
      ctx.lineTo(m.x, m.y - 5);
      ctx.lineTo(m.x + 5, m.y + 5);
      ctx.stroke();
    }
  }

  function drawShots() {
    ctx.fillStyle = skin.shot;
    glow(skin.shotGlow, skin.glow ?? 0);
    for (const s of shots) ctx.fillRect(s.x - SHOT.w / 2, s.y, SHOT.w, SHOT.h);
    noGlow();
    ctx.fillStyle = skin.enemyShot;
    for (const s of enemyShots)
      ctx.fillRect(s.x - ENEMY_SHOT.w / 2, s.y, ENEMY_SHOT.w, ENEMY_SHOT.h);
  }

  function drawCannon() {
    const color = hitFlashMs > 0 ? skin.cannonHit : skin.cannon;
    const blinking = invulnMs > 0 && Math.floor(invulnMs / BLINK_MS) % 2 === 1;
    ctx.globalAlpha = blinking ? 0.35 : 1;
    const x = cannonX;
    const baseTop = CANNON.bottom - CANNON_BASE_H;
    ctx.fillStyle = color;
    glow(color, (skin.glow ?? 0) * 1.5);
    ctx.beginPath();
    ctx.moveTo(x - CANNON.w / 2, CANNON.bottom);
    ctx.lineTo(x + CANNON.w / 2, CANNON.bottom);
    ctx.lineTo(x + CANNON.w / 2 - 6, baseTop);
    ctx.lineTo(x - CANNON.w / 2 + 6, baseTop);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(x - BARREL.w / 2, baseTop - BARREL.h, BARREL.w, BARREL.h);
    noGlow();
    ctx.globalAlpha = 1;
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.elapsed / EXPLOSION_MS);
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

    drawField(waveGapMs === null ? frontY(formation) : null);
    drawFormation();
    drawPushMarks();
    drawShots();
    drawCannon();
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
        keysOff();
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

  function keysOff() {
    for (const k of Object.keys(keys) as GameAction[]) keys[k] = false;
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
