import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { Tables } from "@/lib/supabase/database.types";
import type { ScoreRow } from "@/lib/games";

type LeaderboardRow = Tables<"leaderboard">;

const COLUMNS = "game_id, initials, score, created_at, rank";

/** "DD/MM/YYYY" in UTC, so the result does not depend on the server's zone. */
function formatDate(iso: string): string {
  const d = new Date(iso);
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${d.getUTCFullYear()}`;
}

// View columns are typed as nullable; rows missing data are skipped.
function toScoreRow(
  row: Pick<LeaderboardRow, "initials" | "score" | "created_at" | "rank">,
): ScoreRow | null {
  if (
    row.rank === null ||
    row.score === null ||
    !row.initials ||
    !row.created_at
  ) {
    return null;
  }
  return {
    rank: row.rank,
    name: row.initials,
    score: row.score,
    date: formatDate(row.created_at),
  };
}

/** Top `limit` scores for one game, ordered by rank. */
export async function getTopScores(
  gameId: string,
  limit: number,
): Promise<ScoreRow[]> {
  "use cache";
  cacheTag("scores", `scores:${gameId}`);
  cacheLife("minutes");

  const { data, error } = await createPublicClient()
    .from("leaderboard")
    .select(COLUMNS)
    .eq("game_id", gameId)
    .lte("rank", limit)
    .order("rank", { ascending: true });

  if (error) throw new Error(`Could not load scores (${error.code})`);
  return data.map(toScoreRow).filter((r): r is ScoreRow => r !== null);
}

/** Top `limit` scores of every game, keyed by game id, in a single query. */
export async function getHallOfFameScores(
  limit: number,
): Promise<Record<string, ScoreRow[]>> {
  "use cache";
  cacheTag("scores");
  cacheLife("minutes");

  const { data, error } = await createPublicClient()
    .from("leaderboard")
    .select(COLUMNS)
    .lte("rank", limit)
    .order("game_id", { ascending: true })
    .order("rank", { ascending: true });

  if (error) throw new Error(`Could not load the hall of fame (${error.code})`);

  const byGame: Record<string, ScoreRow[]> = {};
  for (const row of data) {
    const score = toScoreRow(row);
    if (!row.game_id || !score) continue;
    (byGame[row.game_id] ??= []).push(score);
  }
  return byGame;
}
