// Gameplay constants ported 1:1 from references/started-games/02-asteroids/game.js.

/** Logical world size. The canvas is scaled by CSS; gameplay always runs at 800×600. */
export const W = 800;
export const H = 600;

/** Indexed by asteroid size: 1 (small), 2 (medium), 3 (large). Index 0 is unused. */
export const RADII = [0, 16, 30, 50] as const;
export const SPEEDS = [0, 85, 55, 32] as const;
export const POINTS = [0, 100, 50, 20] as const;

export const POWERUP_DROP_CHANCE = 0.15;
export const POWERUP_DURATION = 5;
export const POWERUP_TTL = 12;
export const TRIPLE_SPREAD = 0.18;

/** Vault neon palette, copied from app/globals.css (the canvas does not read CSS variables). */
export const COLORS = {
  ship: "#00f5ff", // --cyan
  asteroid: "#ff006e", // --magenta
  powerUp: "#f5ff00", // --yellow
  bullet: "#e6e9ff", // --ink
  flame: "#f5ff00",
  particle: "255, 0, 110", // rgb of --magenta, alpha varies
  background: "#000",
} as const;

/** Soft glow radius for ship, asteroids and power-up strokes (not particles). */
export const GLOW_BLUR = 8;
