"use server";

import { updateTag } from "next/cache";
import { getGame } from "@/lib/catalog";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";

export type SaveScoreResult = { ok: true } | { ok: false; error: string };

const INITIALS_RE = /^[A-Z0-9]{3}$/;
const MAX_SCORE = 9_999_999;

// Fixed, player-facing messages. Raw Supabase/Postgres errors are never returned.
const ERRORS = {
  initials: "INICIALES INVÁLIDAS",
  score: "PUNTUACIÓN INVÁLIDA",
  game: "ESTE JUEGO NO GUARDA PUNTUACIONES",
  failed: "NO SE PUDO GUARDAR. INTÉNTALO DE NUEVO",
} as const;

/**
 * Saves a score for a game that accepts scores: anonymous, or linked to the
 * player's account (scores.user_id) when there is a session (SPEC 18).
 * The same rules are enforced again by CHECKs and RLS in the database, since the
 * publishable key can also insert directly.
 */
export async function saveScore(input: {
  gameId: string;
  initials: string;
  score: number;
}): Promise<SaveScoreResult> {
  const { gameId, initials, score } = input ?? {};

  if (typeof initials !== "string" || !INITIALS_RE.test(initials)) {
    return { ok: false, error: ERRORS.initials };
  }
  if (
    typeof score !== "number" ||
    !Number.isInteger(score) ||
    score < 0 ||
    score > MAX_SCORE
  ) {
    return { ok: false, error: ERRORS.score };
  }
  if (typeof gameId !== "string") {
    return { ok: false, error: ERRORS.game };
  }

  try {
    const game = await getGame(gameId);
    if (!game?.acceptsScores) return { ok: false, error: ERRORS.game };

    // SPEC 18: with a session, insert with the cookie-bound client so RLS can
    // check user_id = auth.uid(). user_id never comes from the browser.
    // Without a session, the anonymous insert stays as it was.
    const sessionClient = await createClient();
    const { data: auth } = await sessionClient.auth.getClaims();
    const userId = auth?.claims?.sub;

    const { error } = userId
      ? await sessionClient
          .from("scores")
          .insert({ game_id: gameId, initials, score, user_id: userId })
      : await createPublicClient()
          .from("scores")
          .insert({ game_id: gameId, initials, score });

    if (error) {
      console.error(`saveScore: insert failed (${error.code})`);
      return { ok: false, error: ERRORS.failed };
    }
  } catch (e) {
    console.error(
      "saveScore: unexpected error",
      e instanceof Error ? e.message : e,
    );
    return { ok: false, error: ERRORS.failed };
  }

  // Read-your-own-writes: the next render of the ranking, stats and hall of fame waits for fresh data.
  updateTag(`scores:${gameId}`);
  updateTag("scores");
  return { ok: true };
}
