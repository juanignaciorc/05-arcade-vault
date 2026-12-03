import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { Tables } from "@/lib/supabase/database.types";
import type { Game, GameCategory, GameColor } from "@/lib/games";

type GameRow = Tables<"games">;

interface GameStats {
  best: number | null;
  scoreCount: number;
}

/** Catalog rows, ordered by `sort_order`. Changes only through migrations. */
async function fetchCatalogRows(): Promise<GameRow[]> {
  "use cache";
  cacheTag("games");
  cacheLife("days");

  const { data, error } = await createPublicClient()
    .from("games")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) throw new Error(`Could not load the game catalog (${error.code})`);
  return data;
}

/** Best score and score count per game id, from the `game_stats` view. */
async function fetchStats(): Promise<Record<string, GameStats>> {
  "use cache";
  cacheTag("scores");
  cacheLife("minutes");

  const { data, error } = await createPublicClient()
    .from("game_stats")
    .select("game_id, best, score_count");

  if (error) throw new Error(`Could not load game stats (${error.code})`);

  const stats: Record<string, GameStats> = {};
  for (const row of data) {
    if (!row.game_id) continue;
    stats[row.game_id] = { best: row.best, scoreCount: row.score_count ?? 0 };
  }
  return stats;
}

function toGame(row: GameRow, stats: GameStats | undefined): Game {
  return {
    id: row.id,
    title: row.title,
    short: row.short,
    long: row.long,
    // `cat` and `color` are constrained by CHECKs in the migration.
    cat: row.cat as GameCategory,
    cover: row.cover,
    color: row.color as GameColor,
    acceptsScores: row.accepts_scores,
    best: stats?.best ?? null,
    scoreCount: stats?.scoreCount ?? 0,
  };
}

/** Full catalog with real stats, in display order. */
export async function getGames(): Promise<Game[]> {
  "use cache";
  cacheTag("games", "scores");
  cacheLife("minutes");

  const [rows, stats] = await Promise.all([fetchCatalogRows(), fetchStats()]);
  return rows.map((row) => toGame(row, stats[row.id]));
}

/** One game with real stats, or `null` if the id does not exist. */
export async function getGame(id: string): Promise<Game | null> {
  "use cache";
  cacheTag("games", "scores", `scores:${id}`);
  cacheLife("minutes");

  const [rows, stats] = await Promise.all([fetchCatalogRows(), fetchStats()]);
  const row = rows.find((r) => r.id === id);
  return row ? toGame(row, stats[id]) : null;
}
