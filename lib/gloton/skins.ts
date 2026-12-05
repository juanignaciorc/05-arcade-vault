// GLOTÓN palettes (SPEC 16). WCAG 2.x contrast vs each skin's background, measured 2026-12-05:
// - player ≥ 7:1 — classic 19.19, neon 18.05, retro 18.29
// - chasers, fear, fearBlink, dot, core, wall, flash ≥ 4.5:1 — worst cases:
//   classic wall 4.57 (4.37 vs wallFill), neon hunter 5.15, retro wall/fear 5.79
// - decoration: door 2.64 / 2.00 / 2.48; wallFill is a dark surface (≤ 1.11, luminance ≤ 0.05)
// - eye over each chaser fill ≥ 5.15 (classic 5.48, neon 5.15, retro 11.62)
// - distinguishable (luminance ≥ 1.5:1 or hue ≥ 25°): classic/neon chasers, fear and player
//   pairwise; dot vs core (classic 2.62, neon 1.62). Tight pairs (hue only): classic
//   ambusher/mirror 30°, neon mirror/fear 36°.
// Retro is a 6-color green phosphor palette: the 4 chasers share #6fdc80 (told apart by
// behavior and position, like SPEC 14/15); player 1.57 and fear 2.01 vs chasers.

import { DEFAULT_SKIN, SKIN_NAMES, type SkinBase, type SkinId } from "../skins";

export { DEFAULT_SKIN };

export interface GlotonSkin extends SkinBase {
  /** Wall outline and den outline. */
  wall: string;
  /** Wall fill (decoration). */
  wallFill: string;
  /** Den door (decoration). */
  door: string;
  /** Walls while the cleared maze blinks. */
  flash: string;
  dot: string;
  core: string;
  player: string;
  hunter: string;
  ambusher: string;
  mirror: string;
  wanderer: string;
  /** Vulnerable chaser. */
  fear: string;
  /** Blink at the end of the vulnerability. */
  fearBlink: string;
  /** Chaser eyes (decoration). */
  eye: string;
}

export const SKINS: Record<SkinId, GlotonSkin> = {
  classic: {
    name: SKIN_NAMES.classic,
    background: "#000000",
    wall: "#b026ff",
    wallFill: "#12001f",
    door: "#4a4f70", // --ink-faint
    flash: "#e6e9ff", // --ink
    dot: "#8a8fb5", // --ink-dim
    core: "#e6e9ff", // --ink
    player: "#f5ff00", // --yellow
    hunter: "#ff006e", // --magenta
    ambusher: "#00f5ff", // --cyan
    mirror: "#00ff88", // --green
    wanderer: "#ff8c42",
    fear: "#5c6bff",
    fearBlink: "#e6e9ff", // --ink
    eye: "#000000",
    glow: 10,
  },
  neon: {
    name: SKIN_NAMES.neon,
    background: "#0a0a0f", // --bg
    wall: "#00f5ff", // --cyan
    wallFill: "#04181c",
    door: "#5a2f7a",
    flash: "#e6e9ff", // --ink
    dot: "#b4b8d8", // between --ink-dim and --ink
    core: "#e6e9ff", // --ink
    player: "#f5ff00", // --yellow
    hunter: "#ff006e", // --magenta
    ambusher: "#ff8c42",
    mirror: "#c48cff",
    wanderer: "#00ff88", // --green
    fear: "#6a7bff",
    fearBlink: "#e6e9ff", // --ink
    eye: "#0a0a0f",
    glow: 16,
  },
  retro: {
    name: SKIN_NAMES.retro,
    background: "#050a06",
    wall: "#2e9e45",
    wallFill: "#0b1a0e",
    door: "#1a5c29",
    flash: "#d8ffdb",
    dot: "#6fdc80",
    core: "#d8ffdb",
    player: "#d8ffdb",
    hunter: "#6fdc80",
    ambusher: "#6fdc80",
    mirror: "#6fdc80",
    wanderer: "#6fdc80",
    fear: "#2e9e45",
    fearBlink: "#d8ffdb",
    eye: "#050a06",
    glow: 0,
  },
};
