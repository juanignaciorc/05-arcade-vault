// TETRIS palettes (SPEC 17). WCAG 2.x contrast vs each skin's background, measured 2026-12-05:
// - every piece (any of them can be the active one) ≥ 7:1 — neon worst S 7.27, retro worst Z/J 7.35
// - canvas text (label, value) ≥ 4.5:1 — neon label 6.28, retro label 7.35
// - decoration (ghost at ghostAlpha, grid, border) 1.5–3:1 — neon 1.60–2.49, retro 1.57–2.48
// Classic keeps today's COLORS 1:1 and its accepted exceptions: T #aa00ff 4.15, Z 5.48 and
// J 4.75 below 7:1; ghost 1.12–1.60, grid 1.11 and border 1.40 below 1.5:1.
// Retro is a 6-color phosphor palette: I/T/L, O/S and Z/J share a tone (told apart by shape);
// mirror pairs S/Z and J/L are always on different tones.

import { DEFAULT_SKIN, SKIN_NAMES, type SkinBase, type SkinId } from "../skins";

export { DEFAULT_SKIN };

/** Colors by piece type (1–7, as PIECES); index 0 is unused. */
export type PieceColors = readonly [
  null,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
];

export interface TetrisSkin extends SkinBase {
  pieces: PieceColors;
  grid: string;
  border: string;
  label: string;
  value: string;
  /** Top highlight stripe of every block. */
  highlight: string;
  /** globalAlpha of the ghost piece (0–1). */
  ghostAlpha: number;
}

export const SKINS: Record<SkinId, TetrisSkin> = {
  classic: {
    name: SKIN_NAMES.classic,
    background: "#000",
    pieces: [
      null,
      "#00f5ff", // I cyan
      "#f5ff00", // O yellow
      "#aa00ff", // T violet
      "#00ff88", // S green
      "#ff006e", // Z magenta
      "#3d6bff", // J blue
      "#ff7700", // L orange
    ],
    grid: "rgba(0, 245, 255, 0.08)",
    border: "rgba(0, 245, 255, 0.18)", // --line
    label: "#8a8fb5", // --ink-dim
    value: "#e6e9ff", // --ink
    highlight: "rgba(255, 255, 255, 0.12)",
    ghostAlpha: 0.2,
    glow: 8,
  },
  neon: {
    name: SKIN_NAMES.neon,
    background: "#0a0a0f", // --bg
    pieces: [
      null,
      "#f5ff00", // I --yellow
      "#00f5ff", // O --cyan
      "#00ff88", // T --green
      "#ff66aa", // S pink
      "#c77dff", // Z lilac
      "#ff8c1a", // J orange
      "#7aa0ff", // L blue
    ],
    grid: "#2c3350",
    border: "#4a4f70", // --ink-faint
    label: "#8a8fb5", // --ink-dim
    value: "#e6e9ff", // --ink
    highlight: "rgba(230, 233, 255, 0.12)", // --ink
    ghostAlpha: 0.3,
    glow: 12,
  },
  retro: {
    name: SKIN_NAMES.retro,
    background: "#050a06",
    pieces: [
      null,
      "#d8ffdb", // I
      "#6fdc80", // O
      "#d8ffdb", // T
      "#6fdc80", // S
      "#42b258", // Z
      "#42b258", // J
      "#d8ffdb", // L
    ],
    grid: "#143a1d",
    border: "#1a5c29",
    label: "#42b258",
    value: "#d8ffdb",
    highlight: "rgba(0, 0, 0, 0)", // flat pixels
    ghostAlpha: 0.3,
    glow: 0,
  },
};
