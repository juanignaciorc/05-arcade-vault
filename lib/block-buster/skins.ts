// BLOCK BUSTER palettes (SPEC 17). WCAG 2.x contrast vs each skin's background, measured 2026-12-05:
// - paddle and ball ≥ 7:1 — neon paddle 14.73, retro paddle/ball 18.29
// - blocks ≥ 4.5:1 — neon worst yellow 5.15, retro worst red/magenta 4.66
// Classic keeps today's COLORS 1:1 and its accepted exceptions: magenta block #aa00ff 4.15,
// and the paddle shares the cyan block color (told apart by shape and position).
// The `blocks` keys are the original color names used by levels.ts, not the painted color.
// Retro is a 5-color phosphor palette; its 4 block tones color the real adjacency graph of the
// 5 levels, so neighbouring blocks never share a tone. Glow: blocks = glow, paddle ×1.75, ball ×1.5.

import { DEFAULT_SKIN, SKIN_NAMES, type SkinBase, type SkinId } from "../skins";
import type { BlockColor } from "./constants";

export { DEFAULT_SKIN };

export interface BlockBusterSkin extends SkinBase {
  paddle: string;
  ball: string;
  ballGlow: string;
  blocks: Record<BlockColor, string>;
  blockHighlight: string;
  blockShade: string;
  paddleHighlight: string;
}

export const SKINS: Record<SkinId, BlockBusterSkin> = {
  classic: {
    name: SKIN_NAMES.classic,
    background: "#000",
    paddle: "#00f5ff", // --cyan
    ball: "#e6e9ff", // --ink
    ballGlow: "#00f5ff", // --cyan
    blocks: {
      red: "#ff006e", // --magenta
      yellow: "#f5ff00", // --yellow
      cyan: "#00f5ff", // --cyan
      magenta: "#aa00ff", // violet, from cover-tetro
      hotpink: "#ffae00", // orange, from cover-bricks
      green: "#00ff88", // --green
      gray: "#8a8fb5", // --ink-dim
    },
    blockHighlight: "rgba(255, 255, 255, 0.45)",
    blockShade: "rgba(0, 0, 0, 0.35)",
    paddleHighlight: "rgba(255, 255, 255, 0.55)",
    glow: 8, // blocks 8, paddle ×1.75 = 14, ball ×1.5 = 12
  },
  neon: {
    name: SKIN_NAMES.neon,
    background: "#0a0a0f", // --bg
    paddle: "#00ff88", // --green
    ball: "#e6e9ff", // --ink
    ballGlow: "#ff006e", // --magenta
    blocks: {
      red: "#00f5ff", // --cyan
      yellow: "#ff006e", // --magenta
      cyan: "#f5ff00", // --yellow
      magenta: "#c77dff", // lilac
      hotpink: "#ff8c1a", // orange
      green: "#ff85d6", // pink
      gray: "#8a8fb5", // --ink-dim
    },
    blockHighlight: "rgba(230, 233, 255, 0.45)", // --ink
    blockShade: "rgba(0, 0, 0, 0.35)",
    paddleHighlight: "rgba(230, 233, 255, 0.55)", // --ink
    glow: 12, // 12 / 21 / 18
  },
  retro: {
    name: SKIN_NAMES.retro,
    background: "#050a06",
    paddle: "#d8ffdb",
    ball: "#d8ffdb",
    ballGlow: "#d8ffdb",
    blocks: {
      red: "#268c3e",
      yellow: "#6fdc80",
      cyan: "#d8ffdb",
      magenta: "#268c3e",
      hotpink: "#42b258",
      green: "#d8ffdb",
      gray: "#42b258",
    },
    blockHighlight: "rgba(0, 0, 0, 0)",
    blockShade: "rgba(0, 0, 0, 0)",
    paddleHighlight: "rgba(0, 0, 0, 0)",
    glow: 0,
  },
};
