"use client";

// Registry of real games, by catalog id. GamePlayer mounts the game if its id is here
// and falls back to the simulated match otherwise.
// `ssr: false` is only allowed from Client Components, hence "use client".

import dynamic from "next/dynamic";
import { SKINS as ASTEROIDS_SKINS } from "@/lib/asteroids/skins";
import { SKIN_IDS } from "@/lib/skins";
import type { PlayableGameEntry } from "./types";

export const PLAYABLE_GAMES: Partial<Record<string, PlayableGameEntry>> = {
  rocas: {
    component: dynamic(() => import("./AsteroidsGame"), { ssr: false }),
    controls: "← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · P PAUSA",
    startKey: "ESPACIO",
    initialStats: { score: 0, lives: 3, level: 1 },
    skins: SKIN_IDS.map((id) => {
      const skin = ASTEROIDS_SKINS[id];
      return {
        id,
        name: skin.name,
        swatch: [skin.background, skin.ship, skin.asteroid],
      };
    }),
  },
  tetris: {
    component: dynamic(() => import("./TetrisGame"), { ssr: false }),
    controls: "← → MOVER · ↑ / X ROTAR · ↓ BAJAR · ESPACIO CAÍDA · P PAUSA",
    startKey: "ESPACIO",
    initialStats: { score: 0, level: 1 },
  },
  "block-buster": {
    component: dynamic(() => import("./BlockBusterGame"), { ssr: false }),
    controls: "← → / RATÓN MOVER · P PAUSA",
    startKey: "ESPACIO",
    initialStats: { score: 0, lives: 3, level: 1 },
  },
  snake: {
    component: dynamic(() => import("./SnakeGame"), { ssr: false }),
    controls: "← ↑ → ↓ / WASD MOVER · P PAUSA",
    startKey: "ESPACIO",
    initialStats: { score: 0, level: 1 },
  },
};
