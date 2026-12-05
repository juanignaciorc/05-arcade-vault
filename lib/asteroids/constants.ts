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

// Colors and glow live in ./skins.ts (SPEC 10).
