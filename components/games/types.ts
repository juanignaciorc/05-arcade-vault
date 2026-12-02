// Common contract for any real (playable) game mounted by GamePlayer.

export interface PlayableStats {
  score: number;
  lives: number;
  level: number;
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
}
