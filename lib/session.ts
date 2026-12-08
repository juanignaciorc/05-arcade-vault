import "server-only";

import { cache } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

export type CurrentProfile = { alias: string };

/** Fallback alias if a session exists without a profile row (should not happen: a trigger creates it). */
const FALLBACK_ALIAS = "jugador";

/**
 * The signed-in player's profile, or null without a session (SPEC 18).
 * Reads cookies, so it is per request: never call it inside 'use cache'.
 * Any failure (missing env vars, network) counts as "no session" so the Nav
 * never breaks a page. Exported memoized per request (see below).
 */
async function loadCurrentProfile(): Promise<CurrentProfile | null> {
  // getClaims() reads Date.now() to check the token expiry. Cookies alone are
  // still available to prerenders (partialPrefetching runtime prefetch), where
  // Date.now() is rejected; connection() moves this to request time.
  await connection();
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const userId = data?.claims?.sub;
    if (!userId) return null;

    const { data: profile } = await supabase
      .from("profiles")
      .select("alias")
      .eq("id", userId)
      .maybeSingle();

    return { alias: profile?.alias ?? FALLBACK_ALIAS };
  } catch {
    return null;
  }
}

/** React cache(): the Nav and the home CTAs share one lookup per request. */
export const getCurrentProfile = cache(loadCurrentProfile);
