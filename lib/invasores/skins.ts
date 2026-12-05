// INVASORES palettes (SPEC 14). WCAG 2.x contrast vs each skin's background, measured 2026-12-05:
// - cannon ≥ 7:1 — classic 15.50, neon 18.05, retro 18.29
// - enemies, shots, danger, cannonHit, emitterCore, active zone label ≥ 4.5:1 — worst cases:
//   classic emitter 4.57, neon danger/shield/cannonHit/emitterCore 5.15, retro emitter 5.79
// - decoration (star, line, zone label, push mark) 1.5–3:1 — classic 2.21–2.64,
//   neon 1.62–2.00, retro 1.68–2.48
// Classic emitter is #b026ff: the --violet #aa00ff measures 4.15:1 on black.
// Retro is a 4-green phosphor palette (6 colors in total): drone #6fdc80 vs shield #d8ffdb ratio 1.57
// (shield shares the cannon tone; told apart by shape and position); own vs enemy shot 1.57.

import { DEFAULT_SKIN, SKIN_NAMES, type SkinBase, type SkinId } from "../skins";

export { DEFAULT_SKIN };

export interface InvasoresSkin extends SkinBase {
  /** Background stars (decoration). */
  star: string;
  /** Zone lines and surface (decoration). */
  line: string;
  /** Inactive zone label (decoration). */
  zoneLabel: string;
  /** Label of the zone the front is in. */
  zoneLabelActive: string;
  /** Surface pulse while the front is low. */
  danger: string;
  cannon: string;
  /** Cannon flash when it is hit. */
  cannonHit: string;
  shot: string;
  shotGlow: string;
  drone: string;
  droneVisor: string;
  shield: string;
  emitter: string;
  emitterCore: string;
  enemyShot: string;
  /** Push arrow (decoration). */
  pushMark: string;
}

export const SKINS: Record<SkinId, InvasoresSkin> = {
  classic: {
    name: SKIN_NAMES.classic,
    background: "#000000",
    star: "#4a4f70", // --ink-faint
    line: "#0e4d55",
    zoneLabel: "#4a4f70", // --ink-faint
    zoneLabelActive: "#e6e9ff", // --ink
    danger: "#ff006e", // --magenta
    cannon: "#00f5ff", // --cyan
    cannonHit: "#ff006e", // --magenta
    shot: "#e6e9ff", // --ink
    shotGlow: "#00f5ff", // --cyan
    drone: "#00ff88", // --green
    droneVisor: "#000000",
    shield: "#00f5ff", // --cyan
    emitter: "#b026ff",
    emitterCore: "#f5ff00", // --yellow
    enemyShot: "#ff7700",
    pushMark: "#4a4f70", // --ink-faint
    glow: 8,
  },
  neon: {
    name: SKIN_NAMES.neon,
    background: "#0a0a0f", // --bg
    star: "#5a2f7a",
    line: "#5c1a50",
    zoneLabel: "#5a2f7a",
    zoneLabelActive: "#f5ff00", // --yellow
    danger: "#ff006e", // --magenta
    cannon: "#f5ff00", // --yellow
    cannonHit: "#ff006e", // --magenta
    shot: "#00f5ff", // --cyan
    shotGlow: "#00f5ff", // --cyan
    drone: "#00f5ff", // --cyan
    droneVisor: "#0a0a0f",
    shield: "#ff006e", // --magenta
    emitter: "#00ff88", // --green
    emitterCore: "#ff006e", // --magenta
    enemyShot: "#ff7700",
    pushMark: "#5a2f7a",
    glow: 16,
  },
  retro: {
    name: SKIN_NAMES.retro,
    background: "#050a06",
    star: "#1a5c29",
    line: "#163f20",
    zoneLabel: "#1a5c29",
    zoneLabelActive: "#d8ffdb",
    danger: "#6fdc80",
    cannon: "#d8ffdb",
    cannonHit: "#6fdc80",
    shot: "#d8ffdb",
    shotGlow: "#6fdc80",
    drone: "#6fdc80",
    droneVisor: "#050a06",
    shield: "#d8ffdb", // skin-designer 2026-12-05: was #9ff0a8 (1.27:1 vs drone, indistinguishable)
    emitter: "#2e9e45",
    emitterCore: "#d8ffdb",
    enemyShot: "#6fdc80",
    pushMark: "#1a5c29",
    glow: 0,
  },
};
