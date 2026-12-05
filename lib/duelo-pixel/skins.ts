// DUELO PIXEL palettes (SPEC 15). WCAG 2.x contrast vs each skin's background, measured 2026-12-05:
// - player paddle ≥ 7:1 — classic 15.50, neon 18.05, retro 18.29
// - cpu paddle, ball, pip, flash, edge ≥ 4.5:1 — worst cases: classic cpu 5.48,
//   neon cpu 5.15, retro flash 5.79
// - decoration (line, net, pipEmpty) 1.5–3:1 — classic 2.21–2.64, neon 1.62–2.00, retro 1.57–2.48
// - trail uses the ball tone (classic 19.19, neon 14.58, retro 11.62)
// Neon cpu is magenta: green #00ff88 measured 1.01:1 against the cyan ball.
// Retro is a 6-color phosphor palette: the ball shares the player tone (told apart by shape).
// Retro flash dims the paddle (#2e9e45): a lighter flash cannot be ≥ 1.5:1 from both
// paddles (2.01 vs cpu, 3.16 vs player). Retro line vs net = 1.58:1 (walls vs center line).

import { DEFAULT_SKIN, SKIN_NAMES, type SkinBase, type SkinId } from "../skins";

export { DEFAULT_SKIN };

export interface DueloPixelSkin extends SkinBase {
  /** Top and bottom walls (decoration). */
  line: string;
  /** Center line and rhombus (decoration). */
  net: string;
  player: string;
  cpu: string;
  /** Paddle flash on a hit. */
  flash: string;
  ball: string;
  /** Ball trail. */
  trail: string;
  /** Edge-hit ring. */
  edge: string;
  /** Goal scored in the current duel. */
  pip: string;
  /** Goal still to score (decoration). */
  pipEmpty: string;
}

export const SKINS: Record<SkinId, DueloPixelSkin> = {
  classic: {
    name: SKIN_NAMES.classic,
    background: "#000000",
    line: "#0e4d55",
    net: "#4a4f70", // --ink-faint
    player: "#00f5ff", // --cyan
    cpu: "#ff006e", // --magenta
    flash: "#e6e9ff", // --ink
    ball: "#f5ff00", // --yellow
    trail: "#f5ff00", // --yellow
    edge: "#e6e9ff", // --ink
    pip: "#e6e9ff", // --ink
    pipEmpty: "#4a4f70", // --ink-faint
    glow: 10,
  },
  neon: {
    name: SKIN_NAMES.neon,
    background: "#0a0a0f", // --bg
    line: "#5c1a50",
    net: "#5a2f7a",
    player: "#f5ff00", // --yellow
    cpu: "#ff006e", // --magenta
    flash: "#e6e9ff", // --ink
    ball: "#00f5ff", // --cyan
    trail: "#00f5ff", // --cyan
    edge: "#e6e9ff", // --ink
    pip: "#00ff88", // --green
    pipEmpty: "#5a2f7a",
    glow: 16,
  },
  retro: {
    name: SKIN_NAMES.retro,
    background: "#050a06",
    line: "#143a1d",
    net: "#1a5c29",
    player: "#d8ffdb",
    cpu: "#6fdc80",
    flash: "#2e9e45",
    ball: "#d8ffdb",
    trail: "#6fdc80",
    edge: "#d8ffdb",
    pip: "#d8ffdb",
    pipEmpty: "#1a5c29",
    glow: 0,
  },
};
