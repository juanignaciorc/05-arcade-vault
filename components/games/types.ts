// Common contract for any real (playable) game mounted by GamePlayer.

import type { ComponentType, RefObject } from "react";
import type { GameAction, GameInput } from "@/lib/input";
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
  /** Filled by the bridge with the engine's input API while mounted (SPEC 11). */
  inputRef?: RefObject<GameInput | null>;
}

/** One on-screen button of the touch pad. */
export interface TouchButton {
  action: GameAction;
  /** Visible label: "◀", "FUEGO". */
  label: string;
  /** Spanish accessible name: "Rotar a la izquierda". */
  ariaLabel: string;
  /** Auto-repeat press while held: 170 ms delay, then every 50 ms. */
  repeat?: boolean;
}

/** On-screen controls of a game. */
export interface TouchLayout {
  /** Direction cluster. */
  left: TouchButton[];
  /** Action cluster (may be empty). */
  right: TouchButton[];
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
  /** On-screen controls. Absent → no pad. */
  touch?: TouchLayout;
}
