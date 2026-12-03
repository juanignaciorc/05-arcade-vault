import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Supabase client for public, session-less access from the server.
 *
 * It does not read cookies, so it is safe inside `'use cache'` scopes, where
 * `cookies()` is not allowed. Use it for public reads (catalog, scores) and for
 * anonymous writes from Server Actions. Anything tied to a user session must
 * use `createClient()` from `lib/supabase/server.ts` instead.
 *
 * Env vars are read inside the function (never at module level), following the
 * SPEC 04 convention.
 */
export function createPublicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url) throw new Error("Missing env var NEXT_PUBLIC_SUPABASE_URL");
  if (!key)
    throw new Error("Missing env var NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");

  return createClient<Database>(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
