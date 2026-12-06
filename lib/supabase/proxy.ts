import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Runs in `proxy.ts` on every page request (SPEC 18):
 *
 * 1. Refreshes the Supabase session. `getClaims()` validates the access token and,
 *    when it has expired, uses the refresh token; the new cookies are written to
 *    both the forwarded request (so Server Components see them) and the response
 *    (so the browser stores them). Server Components cannot write cookies, so
 *    this is the only place where an expired session gets renewed.
 * 2. Optimistic redirect: `/auth` with a session goes to `?next=` (validated) or
 *    `/games`. Data is still protected by RLS; this is only UX.
 *
 * Env vars are read inside the function. Without them the request passes through
 * untouched, so a missing `.env.local` never takes the whole site down.
 */
export async function updateSession(
  request: NextRequest,
): Promise<NextResponse> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.next({ request });

  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  // Do not put code between createServerClient and getClaims(): the refresh must
  // happen before anything else reads the session.
  const { data } = await supabase.auth.getClaims();
  const hasSession = Boolean(data?.claims?.sub);

  if (hasSession && request.nextUrl.pathname === "/auth") {
    const target = request.nextUrl.clone();
    const next = new URL(
      safeNext(request.nextUrl.searchParams.get("next")),
      request.nextUrl.origin,
    );
    target.pathname = next.pathname;
    target.search = next.search;
    target.hash = "";
    const redirect = NextResponse.redirect(target);
    // Keep any refreshed session cookies on the redirect.
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  return response;
}
