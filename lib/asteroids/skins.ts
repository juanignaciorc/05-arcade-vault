// ROCAS palettes (SPEC 10). Contrast measured against each skin's background:
// ship ≥ 7:1; asteroids, power-up, bullets, flame and text ≥ 4.5:1; particles 1.5–3:1
// (classic keeps today's magenta particles as an accepted exception).

import { DEFAULT_SKIN, SKIN_NAMES, type SkinBase, type SkinId } from "../skins";

export { DEFAULT_SKIN };

export interface AsteroidsSkin extends SkinBase {
  ship: string;
  asteroid: string;
  powerUp: string;
  bullet: string;
  flame: string;
  particle: string;
}

export const SKINS: Record<SkinId, AsteroidsSkin> = {
  classic: {
    name: SKIN_NAMES.classic,
    background: "#000000",
    ship: "#00f5ff", // --cyan
    asteroid: "#ff006e", // --magenta
    powerUp: "#f5ff00", // --yellow
    bullet: "#e6e9ff", // --ink
    flame: "#f5ff00", // --yellow
    particle: "#ff006e", // --magenta, alpha fades in the engine
    glow: 8,
  },
  neon: {
    name: SKIN_NAMES.neon,
    background: "#0a0a0f", // --bg
    ship: "#00f5ff", // --cyan
    asteroid: "#00ff88", // --green
    powerUp: "#ff006e", // --magenta
    bullet: "#f5ff00", // --yellow
    flame: "#ff006e", // --magenta
    particle: "#00663b",
    glow: 16,
  },
  retro: {
    name: SKIN_NAMES.retro,
    background: "#050a06",
    ship: "#c4ffc9",
    asteroid: "#2e9e45",
    powerUp: "#6fdc80",
    bullet: "#c4ffc9",
    flame: "#6fdc80",
    particle: "#1a5c29",
    glow: 0,
  },
};
