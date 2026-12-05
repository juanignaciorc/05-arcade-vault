// Common contract for any real (playable) game mounted by GamePlayer.

import type { ComponentType } from "react";
import type { SkinId } from "@/lib/skins";

export interface PlayableStats {
  score: number;
  /** Absent → the HUD shows "—". */
  lives?: number;
  /** Absent → the HUD shows "—". */
  level?: number;
}

export interface PlayableGameProps {
  /** Player PAUSE, or the game-over modal is open. */
  paused: boolean;
  /** When it changes, the game starts a new match (reset). */
  runId: number;
  onStats(stats: PlayableStats): void;
  onStart(): void;
  onGameOver(finalScore: number): void;
  onPauseToggle(): void;
  /** Active palette; games without skins ignore it. */
  skin?: SkinId;
}

/** One option of the skin picker. */
export interface PlayableSkinOption {
  id: SkinId;
  name: string;
  /** Sample colors: background, player, enemy. */
  swatch: string[];
}

/** A real game in the registry: its component plus what GamePlayer needs to frame it. */
export interface PlayableGameEntry {
  component: ComponentType<PlayableGameProps>;
  /** Controls line on the start screen. */
  controls: string;
  /** Key name shown in "PULSA {startKey} PARA EMPEZAR". */
  startKey: string;
  /** What the HUD shows before the engine emits its first stats. */
  initialStats: PlayableStats;
  /** Skins offered by the picker. Absent → no picker. */
  skins?: PlayableSkinOption[];
}
