// GLOTÓN palettes (SPEC 16). WCAG 2.x contrast vs each skin's background, measured 2026-12-05:
// - player ≥ 7:1 — classic 19.19, neon 18.05, retro 18.29
// - chasers, fear, fearBlink, dot, core, wall, flash ≥ 4.5:1 — worst cases:
//   classic wall 4.57, neon fear 5.54, retro wall/fear 5.79
// - decoration (wallFill, door, eye) not required as content
// Retro is a green phosphor palette: the 4 chasers are 4 greens (told apart by behavior and position).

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
    dot: "#e6e9ff", // --ink
    core: "#00ff88", // --green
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
    hunter: "#9cffa8",
    ambusher: "#6fdc80",
    mirror: "#58c86a",
    wanderer: "#b8f5c0",
    fear: "#2e9e45",
    fearBlink: "#d8ffdb",
    eye: "#050a06",
    glow: 0,
  },
};
