"use client";

// Registry of real games, by catalog id. GamePlayer mounts the game if its id is here
// and falls back to the simulated match otherwise.
// `ssr: false` is only allowed from Client Components, hence "use client".

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { PlayableGameProps } from "./types";

export const PLAYABLE_GAMES: Partial<
  Record<string, ComponentType<PlayableGameProps>>
> = {
  rocas: dynamic(() => import("./AsteroidsGame"), { ssr: false }),
};
