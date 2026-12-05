// RANARIA palettes (SPEC 12). WCAG 2.x contrast measured 2026-12-05 (worst cases):
// - frog ≥ 7:1 vs background/road/river/bank — classic 10.26, neon 11.95, retro 15.10
// - vehicles vs road ≥ 4.5:1 — classic car 5.11, neon car 5.18, retro car 5.45
// - log/lily vs river ≥ 4.5:1 — classic log 5.17, neon log 4.91, retro log 4.78
// - goals/timer vs bank ≥ 4.5:1 — classic timerLow 4.93, neon timerLow 4.71, retro goal 10.02
// - decoration (laneMark, reeds, splash) 1.5–3:1 — classic 2.39–2.47, neon 1.83–2.55, retro 2.14–2.33
// - wave vs river 1.5–3:1 — classic 2.51, neon 2.72, retro 2.57 (river lighter than the
//   background so the water reads as water, not as empty space)
// - road/river/bank relative luminance ≤ 0.05 in every skin
// Retro is a 4-green phosphor palette: same-hue pairs (car/van/truck, goal/goalFilled)
// are told apart by luminance ratio ≥ 1.5 (lowest: van/truck 1.57).

import { DEFAULT_SKIN, SKIN_NAMES, type SkinBase, type SkinId } from "../skins";

export { DEFAULT_SKIN };

export interface RanariaSkin extends SkinBase {
  /** Road lanes fill. */
  road: string;
  /** River lanes fill. */
  river: string;
  /** Banks: rows 0, 5 and 11. */
  bank: string;
  /** Ripples on the river (decoration). */
  wave: string;
  /** Lane marks (decoration). */
  laneMark: string;
  /** Reeds on the goal bank (decoration). */
  reeds: string;
  frog: string;
  frogEye: string;
  car: string;
  van: string;
  truck: string;
  log: string;
  /** Drifting lily pad (afloat and blinking). */
  lily: string;
  /** Free goal lily pad. */
  goal: string;
  /** Taken goal lily pad. */
  goalFilled: string;
  timer: string;
  timerLow: string;
  /** Death ring (decoration). */
  splash: string;
}

export const SKINS: Record<SkinId, RanariaSkin> = {
  classic: {
    name: SKIN_NAMES.classic,
    background: "#000000",
    road: "#0b0b14",
    river: "#0a2f4d",
    wave: "#2a6f9a",
    bank: "#04140c",
    laneMark: "#4a4f70", // --ink-faint
    reeds: "#1f5c3a",
    frog: "#00ff88", // --green
    frogEye: "#000000",
    car: "#ff006e", // --magenta
    van: "#f5ff00", // --yellow
    truck: "#00f5ff", // --cyan
    log: "#ff7700",
    lily: "#00f5ff", // --cyan
    goal: "#f5ff00", // --yellow
    goalFilled: "#00ff88", // --green
    timer: "#00ff88", // --green
    timerLow: "#ff006e", // --magenta
    splash: "#4a4f70", // --ink-faint
    glow: 6,
  },
  neon: {
    name: SKIN_NAMES.neon,
    background: "#0a0a0f", // --bg
    road: "#0d0618",
    river: "#08344c",
    wave: "#2a7a9e",
    bank: "#061a10",
    laneMark: "#5a2f7a",
    reeds: "#00663b",
    frog: "#f5ff00", // --yellow
    frogEye: "#0a0a0f",
    car: "#ff006e", // --magenta
    van: "#00ff88", // --green
    truck: "#00f5ff", // --cyan
    log: "#ff7700",
    lily: "#00ff88", // --green
    goal: "#00f5ff", // --cyan
    goalFilled: "#f5ff00", // --yellow
    timer: "#00f5ff", // --cyan
    timerLow: "#ff006e", // --magenta
    splash: "#5a2f7a",
    glow: 16,
  },
  retro: {
    name: SKIN_NAMES.retro,
    background: "#050a06",
    road: "#0a140c",
    river: "#072418",
    wave: "#2f6a4a",
    bank: "#0c1f12",
    laneMark: "#1a5c29",
    reeds: "#1a5c29",
    frog: "#d8ffdb",
    frogEye: "#050a06",
    car: "#2e9e45",
    van: "#6fdc80",
    truck: "#d8ffdb",
    log: "#2e9e45",
    lily: "#6fdc80",
    goal: "#6fdc80",
    goalFilled: "#d8ffdb",
    timer: "#6fdc80",
    timerLow: "#d8ffdb",
    splash: "#1a5c29",
    glow: 0,
  },
};
