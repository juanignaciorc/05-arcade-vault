import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { routeAccessRedirect } from "@/lib/route-access";
import { siteHref } from "@/lib/site-url";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Runs in `proxy.ts` on every page request (SPEC 18):
 *
 * 1. Refreshes the Supabase session. `getClaims()` validates the access token and,
 *    when it has expired, uses the refresh token; the new cookies are written to
 *    both the forwarded request (so Server Components see them) and the response
 *    (so the browser stores them). Server Components cannot write cookies, so
 *    this is the only place where an expired session gets renewed.
 * 2. Optimistic redirects from the route table in `lib/route-access.ts`: guest-only
 *    pages (`/auth`) with a session go to `?next=` (validated) or `/games`;
 *    protected pages without one go to `/auth?next=…`. Data is still protected
 *    by RLS; this is only UX.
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

  const redirectTo = routeAccessRedirect(
    request.nextUrl.pathname,
    request.nextUrl.search,
    hasSession,
  );

  if (redirectTo) {
    // SITE_URL, not the Host header (lib/site-url.ts). redirectTo is always an
    // internal path with its query (validated by safeNext in route-access).
    const target = siteHref(redirectTo, request.nextUrl.origin, "proxy");
    const redirect = NextResponse.redirect(target);
    // Keep any refreshed session cookies on the redirect.
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  return response;
}
