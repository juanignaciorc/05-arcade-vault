"use server";

import { updateTag } from "next/cache";
import { getGame } from "@/lib/catalog";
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
  session: "INICIA SESIÓN PARA GUARDAR TU PUNTUACIÓN",
} as const;

/**
 * Saves a score for a game that accepts scores, linked to the player's account
 * (scores.user_id). Requires a session: anonymous requests are rejected, matching
 * the proxy rule that only signed-in players can open /games/[id]/play.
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
    // Session first: anonymous requests never reach the catalog or the DB.
    // getClaims() validates the JWT; user_id never comes from the browser.
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getClaims();
    const userId = auth?.claims?.sub;
    if (!userId) return { ok: false, error: ERRORS.session };

    const game = await getGame(gameId);
    if (!game?.acceptsScores) return { ok: false, error: ERRORS.game };

    // Cookie-bound client so RLS checks user_id = auth.uid().
    const { error } = await supabase
      .from("scores")
      .insert({ game_id: gameId, initials, score, user_id: userId });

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
