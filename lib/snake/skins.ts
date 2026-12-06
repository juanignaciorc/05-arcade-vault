// SNAKE palettes (SPEC 17). WCAG 2.x contrast vs each skin's background, measured 2026-12-05:
// - head (alive and crashed) ≥ 7:1 — neon worst crash 8.48, retro worst crash 7.35
// - body including the tail end at tailAlpha, core, bonus ≥ 4.5:1 — neon worst core 5.15,
//   retro worst bonus 4.66 (tail: neon 5.58, retro 5.32)
// - grid dots at gridAlpha 1.5–3:1 — neon 1.78, retro 1.76
// Classic keeps today's COLORS 1:1 and its accepted exceptions: tail at 45 % 3.52, crashed head
// #ff006e 5.48, grid 1.24. Glow: head = glow, core and bonus = glow × 6/7 (classic 14 / 12).
// Retro is a 6-color phosphor palette, every meaningful pair split by luminance ≥ 1.5:1.

import { DEFAULT_SKIN, SKIN_NAMES, type SkinBase, type SkinId } from "../skins";

export { DEFAULT_SKIN };

export interface SnakeSkin extends SkinBase {
  grid: string;
  snake: string;
  head: string;
  /** shadowColor of the head while alive. */
  headGlow: string;
  crash: string;
  core: string;
  bonus: string;
  /** Body alpha at the tail end (the head side is 1). */
  tailAlpha: number;
  /** globalAlpha of the grid dots. */
  gridAlpha: number;
}

export const SKINS: Record<SkinId, SnakeSkin> = {
  classic: {
    name: SKIN_NAMES.classic,
    background: "#000",
    grid: "#4a4f70", // --ink-faint
    snake: "#00ff88", // --green
    head: "#e6e9ff", // --ink
    headGlow: "#00ff88", // --green (= snake)
    crash: "#ff006e", // --magenta
    core: "#ff006e", // --magenta
    bonus: "#f5ff00", // --yellow
    tailAlpha: 0.45,
    gridAlpha: 0.35,
    glow: 14, // head 14, core/bonus ×6/7 = 12
  },
  neon: {
    name: SKIN_NAMES.neon,
    background: "#0a0a0f", // --bg
    grid: "#4a4f70", // --ink-faint
    snake: "#00f5ff", // --cyan
    head: "#f5ff00", // --yellow
    headGlow: "#f5ff00", // --yellow
    crash: "#ff8c1a", // orange
    core: "#ff006e", // --magenta
    bonus: "#c77dff", // lilac
    tailAlpha: 0.6,
    gridAlpha: 0.7,
    glow: 21, // 21 / 18
  },
  retro: {
    name: SKIN_NAMES.retro,
    background: "#050a06",
    grid: "#1a5c29",
    snake: "#6fdc80",
    head: "#d8ffdb",
    headGlow: "#6fdc80",
    crash: "#42b258",
    core: "#42b258",
    bonus: "#268c3e",
    tailAlpha: 0.65,
    gridAlpha: 0.7,
    glow: 0,
  },
};
